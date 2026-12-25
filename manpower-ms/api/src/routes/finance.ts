import { applicationSearch } from '../lib/applicationSearch';
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import writeExcelFile from 'write-excel-file/node';
import { z } from 'zod';
import { prisma } from '../db';
import { requireCeo, requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { A, actorId, h, idOf, parse, serialize } from '../lib/routeKit';
import { addDays,todayKathmandu,isRealDate, toDateOnly } from '../lib/dates';
import { passportHmac, normalizePassport, looksLikePassport, decryptPassport, maskPassport } from '../lib/passport';
import { candidateSearchWhere } from '../lib/candidateSearch';

export const financeRouter = Router();
const int = z.coerce.number().int().positive();
const money = z.coerce.number().nonnegative();
const positiveMoney = z.coerce.number().positive();
// New payouts and expenses must be real amounts that fit the DECIMAL(14,2) columns exactly.
const positiveCents = positiveMoney.refine((value) => {
  const amount = new Prisma.Decimal(String(value));
  return amount.decimalPlaces() <= 2 && amount.lte('999999999999.99');
}, 'Enter a positive amount with at most two decimal places.');
// Retained deduction lines may be zero but must still fit the column exactly.
const cents = money.refine((value) => new Prisma.Decimal(String(value)).decimalPlaces() <= 2, 'Enter an amount with at most two decimal places.');
const expenseStatus = z.string().trim().transform((value) => value.toUpperCase()).pipe(z.enum(['UNPAID', 'PAID']));
const optionalId = z.preprocess((value) => value === '' || value === undefined ? null : value, int.nullable());
const settlementLine = z.object({
  companyExpenseId: optionalId.optional(),
  deductionType: z.string().trim().min(2).max(50),
  description: z.string().trim().min(3).max(500),
  retainedAmount: cents,
});

// A deduction line may point at the company expense it recovers. The expense must belong to the
// same application and use the settlement currency. Runs before any line is written or deleted.
async function checkSettlementExpenses(tx: Prisma.TransactionClient, applicationId: number, currency: string, lines: { companyExpenseId?: number | null; retainedAmount: number }[]) {
  const ids = [...new Set(lines.map((line) => line.companyExpenseId).filter((id): id is number => id != null))];
  if (!ids.length) return;
  if (ids.length !== lines.filter((line) => line.companyExpenseId != null).length) throw new HttpError(400, 'The same expense is deducted twice. Keep one deduction for it.', { companyExpenseId: 'Used twice.' });
  const expenses = await tx.companyExpense.findMany({ where: { id: { in: ids } }, select: { id: true, applicationId: true, currency: true, amount: true } });
  for (const id of ids) {
    const expense = expenses.find((item) => item.id === id);
    if (!expense) throw new HttpError(400, 'A linked company expense was not found.', { companyExpenseId: 'Not found.' });
    if (expense.applicationId !== applicationId) throw new HttpError(400, 'A linked company expense belongs to a different application.', { companyExpenseId: 'Different application.' });
    if (expense.currency !== currency) throw new HttpError(400, 'A linked company expense uses a different currency.', { companyExpenseId: 'Different currency.' });
    if (dec(lines.find((line) => line.companyExpenseId === id)!.retainedAmount).gt(expense.amount)) throw new HttpError(400, 'A deduction is more than the expense it recovers.', { retainedAmount: 'More than the expense.' });
  }
}
const currency = z.string().trim().length(3).transform((value) => value.toUpperCase());
const date = z.string().refine(isRealDate, 'Enter a valid date.');
const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date and time.');
const dec = (value: unknown) => new Prisma.Decimal(String(value));
const sum = (values: Prisma.Decimal[]) => values.reduce((total, value) => total.plus(value), new Prisma.Decimal(0));

financeRouter.use(requireRole('CEO', 'STAFF'));

financeRouter.post('/payment-plan-templates/:id/activate', requireCeo, h(async (req, res) => {
  const templateId = idOf(req.params.id);
  const template = await prisma.paymentPlanTemplate.findUnique({ where: { id: templateId }, include: { stages: true } });
  if (!template) throw new HttpError(404, 'Payment plan template not found.');
  const total = sum(template.stages.map((stage) => stage.percentage));
  if (!total.eq(100)) throw new HttpError(400, 'Active plan stages must total 100 percent.');
  const row = await prisma.paymentPlanTemplate.update({ where: { id: templateId }, data: { status: 'ACTIVE' } });
  await A(req, 'PAYMENT_PLAN_TEMPLATE_ACTIVATED', 'payment_plan_template', templateId);
  res.json({ data: serialize(row) });
}));

async function createPaymentPlan(tx: Prisma.TransactionClient, applicationId: number) {
  const application = await tx.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new HttpError(404, 'Application not found.');
  if (!application.agreedTotalSnapshot) throw new HttpError(400, 'Agree a price before creating a payment plan.');
  if (await tx.applicationPaymentPlan.findUnique({ where: { applicationId }, select: { id: true } }))
    throw new HttpError(409, 'This application already has a payment plan.');

  const agreed = application.agreedTotalSnapshot;
  const templates = await tx.paymentPlanTemplate.findMany({
    where: {
      status: 'ACTIVE',
      currency: application.currency,
      AND: [
        { OR: [{ minTotalAmount: null }, { minTotalAmount: { lte: agreed } }] },
        { OR: [{ maxTotalAmount: null }, { maxTotalAmount: { gte: agreed } }] },
      ],
    },
    include: { stages: { orderBy: { sequenceNumber: 'asc' } } },
  });
  if (templates.length !== 1) throw new HttpError(409, templates.length ? 'More than one active payment plan matches this price. Ask the CEO to review the payment plan ranges.' : 'No payment plan fits this price. Ask the CEO to set one up.');
  const stages = templates[0]!.stages;
  if (!stages.length || !sum(stages.map((stage) => stage.percentage)).eq(100))
    throw new HttpError(409, 'The matching payment plan does not total 100 percent.');

  let allocated = new Prisma.Decimal(0);
  const installments = stages.map((stage, index) => {
    const amount = index === stages.length - 1
      ? agreed.minus(allocated)
      : dec(agreed.times(stage.percentage).div(100).toFixed(2));
    allocated = allocated.plus(amount);
    return {
      sequenceNumber: stage.sequenceNumber,
      milestoneNameSnapshot: stage.milestoneName,
      triggerEventSnapshot: stage.triggerEvent,
      percentageSnapshot: stage.percentage,
      amountDue: amount,
      status: 'PENDING',
    };
  });

  return tx.applicationPaymentPlan.create({ data: {
    applicationId,
    paymentPlanTemplateId: templates[0]!.id,
    agreedAmountSnapshot: agreed,
    currency: application.currency,
    installments: { create: installments },
  } });
}

// What the applicant still owes, in the order a payment fills it: plan stages first, then approved charges.
// Before a plan exists the agreed price is one line; recording the first payment creates the plan.
type AmountDue = { key: string; label: string; remaining: Prisma.Decimal; installmentId?: number; additionalChargeId?: number };
async function amountsDue(tx: Prisma.TransactionClient, applicationId: number): Promise<AmountDue[]> {
  const application = await tx.application.findUniqueOrThrow({ where: { id: applicationId }, select: {
    currency: true, agreedTotalSnapshot: true,
    paymentPlan: { include: { installments: { orderBy: { sequenceNumber: 'asc' }, include: { allocations: true } } } },
    additionalCharges: { where: { status: { in: ['APPROVED', 'PAID'] } }, orderBy: { id: 'asc' }, include: { allocations: true } },
  } });
  const unpaid = (amount: Prisma.Decimal, allocations: { amount: Prisma.Decimal }[]) => amount.minus(sum(allocations.map((item) => item.amount)));
  const plan = application.paymentPlan;
  const price: AmountDue[] = plan
    ? plan.currency !== application.currency ? [] : plan.installments.map((item) => ({ key: `part:${item.id}`, label: item.milestoneNameSnapshot, remaining: unpaid(item.amountDue, item.allocations), installmentId: item.id }))
    : application.agreedTotalSnapshot ? [{ key: 'price', label: 'Recruitment price', remaining: application.agreedTotalSnapshot }] : [];
  return [
    ...price,
    ...application.additionalCharges.filter((item) => item.currency === application.currency)
      .map((item) => ({ key: `charge:${item.id}`, label: item.description, remaining: unpaid(item.amount, item.allocations), additionalChargeId: item.id })),
  ].filter((item) => item.remaining.gt(0));
}

financeRouter.post('/applications/:id/payment-plan', h(async (req, res) => {
  const applicationId = idOf(req.params.id);
  const plan = await prisma.$transaction((tx) => createPaymentPlan(tx, applicationId));
  await A(req, 'PAYMENT_PLAN_CREATED', 'application', applicationId);
  res.status(201).json({ data: serialize(plan) });
}));

financeRouter.post('/installments/:id/trigger', h(async (req, res) => {
  const body = parse(z.object({
    dueDate: z.preprocess((value) => value || null, date.nullable()),
    note: z.string().trim().max(1000).nullish(),
  }), req.body ?? {});
  const installmentId = idOf(req.params.id);
  const installment = await prisma.applicationInstallment.findUnique({ where: { id: installmentId }, include: { paymentPlan: true } });
  if (!installment) throw new HttpError(404, 'Installment not found.');
  if (installment.triggeredAt) return res.json({ data: serialize(installment) });

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.applicationInstallment.update({ where: { id: installmentId }, data: {
      triggeredAt: new Date(), dueDate: body.dueDate ? toDateOnly(body.dueDate) : null, status: 'TRIGGERED',
    } });
    await tx.applicationTimelineEvent.create({ data: {
      applicationId: installment.paymentPlan.applicationId,
      performedById: actorId(req),
      eventType: 'INSTALLMENT_TRIGGERED',
      title: installment.milestoneNameSnapshot,
      description: body.note ?? null,
    } });
    return updated;
  });
  await A(req, 'INSTALLMENT_TRIGGERED', 'application_installment', installmentId);
  res.json({ data: serialize(row) });
}));

const allocationBody = z.object({
  installmentId: int.optional(),
  additionalChargeId: int.optional(),
  amount: positiveCents,
}).refine((value) => Boolean(value.installmentId) !== Boolean(value.additionalChargeId), {
  message: 'Choose exactly one installment or additional charge.',
});

financeRouter.post('/payments', h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    amountReceived: positiveCents,
    currency,
    paymentMethod: z.string().trim().max(50).nullish(),
    transactionReference: z.string().trim().max(100).nullish(),
    receivedAt: z.preprocess((value) => value || undefined, timestamp.optional()),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
    // Left out: the payment fills the oldest amounts due first.
    allocations: z.array(allocationBody).min(1).max(50).optional(),
  }), req.body);
  if (dec(body.amountReceived).lte(0)) throw new HttpError(400, 'Amount received must be greater than zero.');
  if (body.allocations && !sum(body.allocations.map((item) => dec(item.amount))).eq(dec(body.amountReceived)))
    throw new HttpError(400, 'Allocations must add up to the amount received.');

  let planCreated = false;
  const payment = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({ where: { id: body.applicationId }, select: { currency: true, closedAt: true } });
    if (!application) throw new HttpError(404, 'Application not found.');
    if (application.closedAt) throw new HttpError(409, 'This application is closed, so new payments cannot be recorded.');
    if (application.currency !== body.currency) throw new HttpError(400, 'Payment currency must match the application.');
    if ((await tx.applicationSettlement.findUnique({ where: { applicationId: body.applicationId }, select: { status: true } }))?.status === 'APPROVED')
      throw new HttpError(409, 'A refund calculation is already approved for this application, so new payments cannot be recorded.');
    let allocations = body.allocations;
    if (!allocations) {
      if ((await amountsDue(tx, body.applicationId)).some((item) => item.key === 'price')) {
        await createPaymentPlan(tx, body.applicationId);
        planCreated = true;
      }
      let left = dec(body.amountReceived);
      allocations = [];
      for (const item of await amountsDue(tx, body.applicationId)) {
        const amount = Prisma.Decimal.min(left, item.remaining);
        if (amount.lte(0)) break;
        allocations.push({ installmentId: item.installmentId, additionalChargeId: item.additionalChargeId, amount: amount.toNumber() });
        left = left.minus(amount);
      }
      if (left.gt(0)) throw new HttpError(409, `This is ${body.currency} ${left.toFixed(2)} more than the applicant owes. Reduce the amount, or add an expense the applicant pays back first.`);
    }
    const requested = new Map<string, Prisma.Decimal>();
    for (const item of allocations) {
      const key = item.installmentId ? `i:${item.installmentId}` : `c:${item.additionalChargeId}`;
      requested.set(key, (requested.get(key) ?? new Prisma.Decimal(0)).plus(dec(item.amount)));
      if (item.installmentId) {
        const installment = await tx.applicationInstallment.findUnique({ where: { id: item.installmentId }, include: { paymentPlan: true } });
        if (installment?.paymentPlan.applicationId !== body.applicationId)
          throw new HttpError(400, 'An allocation does not belong to this application.');
        if (installment.paymentPlan.currency !== body.currency) throw new HttpError(400, 'Installment currency must match the payment.');
      } else {
        const charge = await tx.applicationAdditionalCharge.findUnique({ where: { id: item.additionalChargeId! } });
        if (charge?.applicationId !== body.applicationId)
          throw new HttpError(400, 'An allocation does not belong to this application.');
        if (!['APPROVED', 'PAID'].includes(charge.status)) throw new HttpError(400, 'Only approved charges can receive payments.');
        if (charge.currency !== body.currency) throw new HttpError(400, 'Charge currency must match the payment.');
      }
    }
    for (const [key, requestedAmount] of requested) {
      const [kind, rawId] = key.split(':');
      const existing = await tx.paymentAllocation.aggregate({ where: kind === 'i' ? { installmentId: Number(rawId) } : { additionalChargeId: Number(rawId) }, _sum: { amount: true } });
      const due = kind === 'i'
        ? (await tx.applicationInstallment.findUnique({ where: { id: Number(rawId) }, select: { amountDue: true } }))!.amountDue
        : (await tx.applicationAdditionalCharge.findUnique({ where: { id: Number(rawId) }, select: { amount: true } }))!.amount;
      if (new Prisma.Decimal(existing._sum.amount ?? 0).plus(requestedAmount).gt(due))
        throw new HttpError(409, 'Payment allocation exceeds the remaining amount due for an obligation.');
    }
    const row = await tx.candidatePayment.create({ data: {
      applicationId: body.applicationId,
      amountReceived: body.amountReceived,
      currency: body.currency,
      paymentMethod: body.paymentMethod ?? null,
      transactionReference: body.transactionReference ?? null,
      receivedAt: body.receivedAt ? new Date(body.receivedAt) : undefined,
      receiptFileId: body.receiptFileId,
      receivedById: actorId(req),
    } });
    await tx.paymentAllocation.createMany({ data: allocations.map((item) => ({
      candidatePaymentId: row.id,
      installmentId: item.installmentId ?? null,
      additionalChargeId: item.additionalChargeId ?? null,
      amount: item.amount,
    })) });
    for (const [key, requestedAmount] of requested) {
      if (!key.startsWith('c:')) continue;
      const chargeId = Number(key.slice(2));
      const charge = await tx.applicationAdditionalCharge.findUnique({ where: { id: chargeId }, select: { amount: true, status: true } });
      if (!charge || charge.status !== 'APPROVED') continue;
      const previous = await tx.paymentAllocation.aggregate({ where: { additionalChargeId: chargeId }, _sum: { amount: true } });
      if (new Prisma.Decimal(previous._sum.amount ?? 0).eq(charge.amount))
        await tx.applicationAdditionalCharge.update({ where: { id: chargeId }, data: { status: 'PAID' } });
    }
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (planCreated) await A(req, 'PAYMENT_PLAN_CREATED', 'application', body.applicationId);
  await A(req, 'CANDIDATE_PAYMENT_RECORDED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(payment) });
}));

financeRouter.post('/additional-charges', h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    description: z.string().trim().min(3).max(500),
    amount: positiveCents,
    currency,
    status: z.enum(['PENDING', 'APPROVED']).default('PENDING'),
  }), req.body);
  if (body.amount <= 0) throw new HttpError(400, 'Charge amount must be greater than zero.');
  const application = await prisma.application.findUnique({ where: { id: body.applicationId }, select: { currency: true, closedAt: true } });
  if (!application) throw new HttpError(404, 'Application not found.');
  if (application.closedAt) throw new HttpError(409, 'This application is closed, so new charges cannot be added.');
  if (application.currency !== body.currency) throw new HttpError(400, 'Charge currency must match the application.');
  const charge = await prisma.applicationAdditionalCharge.create({ data: body });
  await A(req, 'ADDITIONAL_CHARGE_CREATED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(charge) });
}));

financeRouter.patch('/additional-charges/:id', h(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']) }), req.body);
  const id = idOf(req.params.id);
  const charge = await prisma.$transaction(async (tx) => {
    const current = await tx.applicationAdditionalCharge.findUnique({ where: { id }, include: { allocations: true } });
    if (!current) throw new HttpError(404, 'Additional charge not found.');
    if (current.status === 'PAID' || current.allocations.length > 0 && status !== 'APPROVED') throw new HttpError(409, 'A charge with recorded payments cannot be moved out of its payable status.');
    if (status === 'APPROVED') await checkCanCharge(tx, current.applicationId, current.currency);
    return tx.applicationAdditionalCharge.update({ where: { id }, data: { status } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'ADDITIONAL_CHARGE_STATUS_UPDATED', 'application_additional_charge', id);
  res.json({ data: serialize(charge) });
}));

financeRouter.post('/settlements', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    reason: z.string().trim().min(3).max(1000),
    currency,
    lines: z.array(settlementLine).max(50).default([]),
  }), req.body);
  const settlement = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({ where: { id: body.applicationId }, select: { id: true, currency: true } });
    if (!application) throw new HttpError(404, 'Application not found.');
    if (application.currency !== body.currency) throw new HttpError(400, 'Settlement currency must match the application.');
    if (await tx.applicationSettlement.findUnique({ where: { applicationId: body.applicationId }, select: { id: true } })) throw new HttpError(409, 'A settlement already exists for this application.');
    await checkSettlementExpenses(tx, body.applicationId, body.currency, body.lines);
    const payments = await tx.candidatePayment.findMany({ where: { applicationId: body.applicationId }, select: { amountReceived: true, currency: true } });
    if (payments.some((payment) => payment.currency !== body.currency)) throw new HttpError(409, 'Payment history contains a different currency; settlement needs review.');
    const received = sum(payments.map((payment) => payment.amountReceived));
    const deductions = sum(body.lines.map((line) => dec(line.retainedAmount)));
    const refundDue = received.minus(deductions);
    if (refundDue.lt(0)) throw new HttpError(400, 'Deductions cannot exceed the amount received.');
    return tx.applicationSettlement.create({ data: {
      applicationId: body.applicationId, reason: body.reason, currency: body.currency,
      totalReceivedSnapshot: received, totalDeductions: deductions, refundDue, recordedById: actorId(req),
      lines: { create: body.lines.map((line) => ({
        companyExpenseId: line.companyExpenseId ?? null, deductionType: line.deductionType, description: line.description, retainedAmount: line.retainedAmount, currency: body.currency,
      })) },
    } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'SETTLEMENT_CREATED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(settlement) });
}));

financeRouter.put('/settlements/:id', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    reason: z.string().trim().min(3).max(1000),
    // Replaces every line: a line sent without companyExpenseId is saved unlinked.
    lines: z.array(settlementLine).max(50),
  }), req.body);
  const id = idOf(req.params.id);
  const settlement = await prisma.$transaction(async (tx) => {
    const existing = await tx.applicationSettlement.findUnique({ where: { id }, include: { refunds: true } });
    if (!existing) throw new HttpError(404, 'Settlement not found.');
    if (existing.status !== 'DRAFT' || existing.refunds.length) throw new HttpError(409, 'Only an unapproved settlement draft can be edited.');
    const payments = await tx.candidatePayment.findMany({ where: { applicationId: existing.applicationId }, select: { amountReceived: true, currency: true } });
    if (payments.some((payment) => payment.currency !== existing.currency)) throw new HttpError(409, 'Payment history contains a different currency; settlement needs review.');
    const received = sum(payments.map((payment) => payment.amountReceived));
    const deductions = sum(body.lines.map((line) => dec(line.retainedAmount)));
    const refundDue = received.minus(deductions);
    if (refundDue.lt(0)) throw new HttpError(400, 'Deductions cannot exceed the amount received.');
    await checkSettlementExpenses(tx, existing.applicationId, existing.currency, body.lines);
    await tx.settlementLine.deleteMany({ where: { settlementId: id } });
    return tx.applicationSettlement.update({ where: { id }, data: {
      reason: body.reason, totalReceivedSnapshot: received, totalDeductions: deductions, refundDue, calculatedAt: new Date(),
      lines: { create: body.lines.map((line) => ({ ...line, companyExpenseId: line.companyExpenseId ?? null, currency: existing.currency })) },
    }, include: { lines: true } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'SETTLEMENT_DRAFT_UPDATED', 'application_settlement', id);
  res.json({ data: serialize(settlement) });
}));

financeRouter.post('/settlements/:id/approve', requireCeo, h(async (req, res) => {
  const settlementId = idOf(req.params.id);
  const settlement = await prisma.$transaction(async (tx) => {
    const current = await tx.applicationSettlement.findUnique({ where: { id: settlementId } });
    if (!current) throw new HttpError(404, 'Settlement not found.');
    if (current.status !== 'DRAFT') throw new HttpError(409, 'Only a draft settlement can be approved.');
    const received = await tx.candidatePayment.aggregate({ where: { applicationId: current.applicationId }, _sum: { amountReceived: true } });
    if (!new Prisma.Decimal(received._sum.amountReceived ?? 0).eq(current.totalReceivedSnapshot))
      throw new HttpError(409, 'Payments changed after this refund calculation was made. Open the draft and save it again before approving.');
    return tx.applicationSettlement.update({ where: { id: settlementId }, data: { status: 'APPROVED' } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'SETTLEMENT_APPROVED', 'application_settlement', settlementId);
  res.json({ data: serialize(settlement) });
}));

const receiptFields = {
  paymentMethod: z.string().trim().max(50).nullish(),
  transactionReference: z.string().trim().max(100).nullish(),
  receiptFileId: z.preprocess((value) => value || null, int.nullable()),
};

financeRouter.post('/refund-payments', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    settlementId: int,
    amountRefunded: positiveCents,
    currency,
    refundedAt: z.preprocess((value) => value || undefined, timestamp.optional()),
    ...receiptFields,
  }), req.body);
  const refund = await prisma.$transaction(async (tx) => {
    const settlement = await tx.applicationSettlement.findUnique({ where: { id: body.settlementId } });
    if (!settlement) throw new HttpError(404, 'Settlement not found.');
    if (settlement.status !== 'APPROVED') throw new HttpError(409, 'Approve the settlement before recording refunds.');
    if (settlement.currency !== body.currency) throw new HttpError(400, 'Refund currency must match the settlement.');
    const previous = await tx.refundPayment.aggregate({ where: { settlementId: settlement.id }, _sum: { amountRefunded: true } });
    if (new Prisma.Decimal(previous._sum.amountRefunded ?? 0).plus(body.amountRefunded).gt(settlement.refundDue))
      throw new HttpError(409, 'Cumulative refunds cannot exceed the approved refund due.');
    return tx.refundPayment.create({ data: {
      settlementId: body.settlementId,
      amountRefunded: body.amountRefunded,
      currency: body.currency,
      paymentMethod: body.paymentMethod ?? null,
      transactionReference: body.transactionReference ?? null,
      refundedAt: body.refundedAt ? new Date(body.refundedAt) : undefined,
      receiptFileId: body.receiptFileId,
      paidById: actorId(req),
    } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'REFUND_RECORDED', 'application_settlement', body.settlementId);
  res.status(201).json({ data: serialize(refund) });
}));

financeRouter.post('/commissions', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    referralPartnerId: int,
    agreedAmount: positiveCents,
    currency,
    status: z.string().trim().max(30).default('PENDING'),
    notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const application = await prisma.application.findUnique({ where: { id: body.applicationId }, select: { referralPartnerId: true } });
  if (!application || application.referralPartnerId !== body.referralPartnerId)
    throw new HttpError(400, 'Commission partner must match the application referral partner.');
  const commission = await prisma.partnerCommission.create({ data: { ...body, notes: body.notes ?? null } });
  await A(req, 'COMMISSION_CREATED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(commission) });
}));

financeRouter.post('/commissions/:id/payments', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    amountPaid: positiveCents,
    currency,
    paymentMethod: z.string().trim().max(50).nullish(),
    transactionReference: z.string().trim().max(100).nullish(),
    paidAt: z.preprocess((value) => value || undefined, timestamp.optional()),
  }), req.body);
  const commission = await prisma.partnerCommission.findUnique({ where: { id: idOf(req.params.id) } });
  if (!commission) throw new HttpError(404, 'Commission not found.');
  if (commission.currency !== body.currency) throw new HttpError(400, 'Payment currency must match the commission.');
  // The database also refuses this; checking here gives a clear message instead of a server error.
  const paid = await prisma.commissionPayment.aggregate({ where: { commissionId: commission.id }, _sum: { amountPaid: true } });
  if (new Prisma.Decimal(paid._sum.amountPaid ?? 0).plus(dec(body.amountPaid)).gt(commission.agreedAmount))
    throw new HttpError(409, 'Agent payments cannot exceed the agreed amount.');
  const payment = await prisma.commissionPayment.create({ data: {
    commissionId: commission.id,
    amountPaid: body.amountPaid,
    currency: body.currency,
    paymentMethod: body.paymentMethod ?? null,
    transactionReference: body.transactionReference ?? null,
    paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
    paidById: actorId(req),
  } });
  await A(req, 'COMMISSION_PAYMENT_RECORDED', 'partner_commission', commission.id);
  res.status(201).json({ data: serialize(payment) });
}));

async function checkCanCharge(tx: Prisma.TransactionClient, applicationId: number, currency: string) {
  const application = await tx.application.findUnique({ where: { id: applicationId }, select: { currency: true, closedAt: true, settlement: { select: { status: true } } } });
  if (!application) throw new HttpError(404, 'Application not found.');
  if (application.closedAt) throw new HttpError(409, 'This application is closed, so the applicant cannot be charged.');
  if (application.settlement?.status === 'APPROVED') throw new HttpError(409, 'A refund calculation is already approved, so the applicant cannot be charged.');
  if (application.currency !== currency) throw new HttpError(400, `The applicant pays in ${application.currency}, so an expense in ${currency} cannot be charged to them.`, { currency: `Use ${application.currency}.` });
}

// The applicant owes the full expense through one linked charge, which Record payment then lists.
async function chargeExpense(tx: Prisma.TransactionClient, expense: { id: number; applicationId: number | null; description: string; amount: Prisma.Decimal; currency: string }) {
  if (!expense.applicationId) throw new HttpError(400, 'Only an expense for an application can be charged to an applicant.');
  await checkCanCharge(tx, expense.applicationId, expense.currency);
  if (await tx.applicationAdditionalCharge.count({ where: { companyExpenseId: expense.id } })) throw new HttpError(409, 'The applicant is already charged for this expense.');
  return tx.applicationAdditionalCharge.create({ data: { applicationId: expense.applicationId, companyExpenseId: expense.id, description: expense.description, amount: expense.amount, currency: expense.currency, status: 'APPROVED' } });
}

financeRouter.post('/company-expenses/:id/charge', requireCeo, h(async (req, res) => {
  const id = idOf(req.params.id);
  const charge = await prisma.$transaction(async (tx) => {
    const expense = await tx.companyExpense.findUnique({ where: { id } });
    if (!expense) throw new HttpError(404, 'Expense not found.');
    return chargeExpense(tx, expense);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'EXPENSE_CHARGED_TO_APPLICANT', 'application', charge.applicationId);
  res.status(201).json({ data: serialize(charge) });
}));

financeRouter.post('/company-expenses', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    applicationId: z.preprocess((value) => value || null, int.nullable()),
    expenseCategoryId: int,
    description: z.string().trim().min(3).max(500),
    payee: z.string().trim().max(200).nullish(),
    amount: positiveCents,
    currency,
    expenseDate: date,
    expenseFrequency: z.string().trim().max(50).nullish(),
    paymentStatus: expenseStatus,
    paidAt: z.preprocess((value) => value || null, date.nullable()),
    paymentMethod: z.string().trim().max(50).nullish(),
    reference: z.string().trim().max(100).nullish(),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
    applicantPays: z.boolean().default(false),
  }), req.body);
  const { applicantPays, ...fields } = body;
  const category = await prisma.expenseCategory.findUnique({ where: { id: body.expenseCategoryId } });
  if (!category?.active) throw new HttpError(400, 'Choose an active expense category.');
  if (category.scope === 'APPLICATION' && !body.applicationId) throw new HttpError(400, 'This category requires an application.', { applicationId: 'Required.' });
  if (category.scope === 'COMPANY' && body.applicationId) throw new HttpError(400, 'This category cannot be used for an application.', { applicationId: 'Not allowed.' });
  const expense = await prisma.$transaction(async (tx) => {
    const row = await tx.companyExpense.create({ data: {
    ...fields,
    expenseDate: toDateOnly(body.expenseDate),
    paidAt: body.paidAt ? toDateOnly(body.paidAt) : null,
    payee: body.payee ?? null,
    expenseFrequency: body.expenseFrequency ?? null,
    paymentMethod: body.paymentMethod ?? null,
    reference: body.reference ?? null,
    recordedById: actorId(req),
    } });
    if (applicantPays) await chargeExpense(tx, row);
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'COMPANY_EXPENSE_RECORDED', 'company_expense', expense.id);
  if (applicantPays) await A(req, 'EXPENSE_CHARGED_TO_APPLICANT', 'application', expense.applicationId);
  res.status(201).json({ data: serialize(expense) });
}));

// Record the payment of an existing expense (for example a supplier paid after the bill was entered).
// Only payment details change; amount, category and application stay as recorded.
financeRouter.patch('/company-expenses/:id', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    paymentStatus: expenseStatus,
    paidAt: z.preprocess((value) => value || null, date.nullable()),
    paymentMethod: z.string().trim().max(50).nullish(),
    reference: z.string().trim().max(100).nullish(),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
  }), req.body);
  const id = idOf(req.params.id);
  if (!await prisma.companyExpense.findUnique({ where: { id }, select: { id: true } })) throw new HttpError(404, 'Company expense not found.');
  // Only fields the request sends change, so a form without the receipt keeps the stored receipt.
  const sent = (key: string) => Object.prototype.hasOwnProperty.call(req.body ?? {}, key);
  const expense = await prisma.companyExpense.update({ where: { id }, data: {
    paymentStatus: body.paymentStatus,
    ...(sent('paidAt') ? { paidAt: body.paidAt ? toDateOnly(body.paidAt) : null } : {}),
    ...(sent('paymentMethod') ? { paymentMethod: body.paymentMethod || null } : {}),
    ...(sent('reference') ? { reference: body.reference || null } : {}),
    ...(sent('receiptFileId') ? { receiptFileId: body.receiptFileId } : {}),
  } });
  await A(req, 'COMPANY_EXPENSE_PAYMENT_UPDATED', 'company_expense', id);
  res.json({ data: serialize(expense) });
}));

financeRouter.get('/application/:id', h(async (req, res) => {
  const applicationId = idOf(req.params.id);
  const [application, payments, allocations, refunds, charges, settlement, commission] = await Promise.all([
    prisma.application.findUnique({ where: { id: applicationId }, select: { agreedBaseAmount: true, currency: true } }),
    prisma.candidatePayment.findMany({ where: { applicationId }, select: { amountReceived: true, currency: true } }),
    prisma.paymentAllocation.findMany({ where: { payment: { applicationId } }, include: { payment: { select: { currency: true } }, installment: true, additionalCharge: true } }),
    prisma.refundPayment.findMany({ where: { settlement: { applicationId } }, select: { amountRefunded: true, currency: true } }),
    prisma.applicationAdditionalCharge.findMany({ where: { applicationId }, select: { id: true, description: true, amount: true, currency: true, status: true, chargedAt: true }, orderBy: { chargedAt: 'desc' } }),
    prisma.applicationSettlement.findUnique({ where: { applicationId } }),
    prisma.partnerCommission.findUnique({ where: { applicationId }, include: { payments: true } }),
  ]);
  if (!application) throw new HttpError(404, 'Application not found.');
  const currency = application.currency;
  const received = sum(payments.filter((item) => item.currency === currency).map((item) => item.amountReceived));
  const chargedRows = charges.filter((item) => ['APPROVED', 'PAID'].includes(item.status) && item.currency === currency);
  const charged = sum(chargedRows.map((item) => item.amount));
  const base = application.agreedBaseAmount ?? new Prisma.Decimal(0);
  const totalPayable = base.plus(charged);
  const allocated = sum(allocations.filter((item) => item.payment.currency === currency).map((item) => item.amount));
  const remaining = totalPayable.minus(allocated);
  const outstanding = remaining.gt(0) ? remaining : new Prisma.Decimal(0);
  const refunded = sum(refunds.filter((item) => item.currency === currency).map((item) => item.amountRefunded));
  const commissionPaid = commission ? sum(commission.payments.map((item) => item.amountPaid)) : new Prisma.Decimal(0);
  res.json({ data: serialize({
    received,
    additionalCharges: charged,
    currency,
    base,
    totalPayable,
    allocated,
    outstanding,
    charges,
    due: await amountsDue(prisma, applicationId),
    paymentCount: payments.length,
    ...(req.auth?.user.role === 'CEO' ? {
      refunded,
      commissionAgreed: commission?.currency === currency ? commission.agreedAmount : new Prisma.Decimal(0),
      commissionPaid: commission?.currency === currency ? commissionPaid : new Prisma.Decimal(0),
      refundDue: settlement?.refundDue ?? new Prisma.Decimal(0),
      remainingRefund: ((settlement?.refundDue ?? new Prisma.Decimal(0)).minus(refunded)).gt(0) ? (settlement?.refundDue ?? new Prisma.Decimal(0)).minus(refunded) : new Prisma.Decimal(0),
    } : {}),
  }) });
}));

// shortcut: balances are added up in memory for every matching application, move to SQL past about 10,000 applications.
async function accountBalances(where: Prisma.ApplicationWhereInput = {}) {
  const applications = await prisma.application.findMany({ where, orderBy: { id: 'desc' }, select: {
    id: true, applicationCode: true, currency: true, status: true, closedAt: true, agreedBaseAmount: true,
    candidate: { select: { firstName: true, lastName: true } },
    selectedJobPosting: { select: { jobTitle: { select: { name: true } } } },
    payments: { select: { amountReceived: true, currency: true, allocations: { select: { amount: true } } } },
    additionalCharges: { select: { amount: true, currency: true, status: true } },
    companyExpenses: { select: { amount: true, currency: true } },
    settlement: { select: { status: true } },
  } });
  return applications.map(({ payments, additionalCharges, companyExpenses, settlement, selectedJobPosting, agreedBaseAmount, ...application }) => {
    const paid = payments.filter((item) => item.currency === application.currency);
    const charges = additionalCharges.filter((item) => ['APPROVED', 'PAID'].includes(item.status) && item.currency === application.currency);
    const payable = (agreedBaseAmount ?? new Prisma.Decimal(0)).plus(sum(charges.map((item) => item.amount)));
    const balance = Prisma.Decimal.max(0, payable.minus(sum(paid.flatMap((item) => item.allocations.map((allocation) => allocation.amount)))));
    const canPay = balance.gt(0) && !application.closedAt && settlement?.status !== 'APPROVED';
    return {
      ...application,
      jobTitle: selectedJobPosting?.jobTitle.name ?? null,
      priced: agreedBaseAmount !== null,
      payable,
      received: sum(paid.map((item) => item.amountReceived)),
      balance,
      canPay,
      // A stopped application is waiting for a refund decision, so its balance is not money to collect.
      toCollect: canPay && application.status !== 'STOPPED_PENDING_SETTLEMENT',
      chargesToApprove: additionalCharges.filter((item) => item.status === 'PENDING').length,
      expenses: totalsByCurrency(companyExpenses.map((item) => [item.currency, item.amount])),
      refundToApprove: settlement?.status === 'DRAFT',
    };
  });
}

const totalsByCurrency = (rows: [string, Prisma.Decimal][]) => {
  const totals: Record<string, Prisma.Decimal> = {};
  for (const [currency, amount] of rows) totals[currency] = (totals[currency] ?? new Prisma.Decimal(0)).plus(amount);
  return totals;
};
const listQuery = z.object({ q: z.string().trim().max(200).default(''), page: z.coerce.number().int().min(1).max(100000).default(1) });
const PAGE_SIZE = 20;

financeRouter.get('/accounts', h(async (req, res) => {
  const { q, page, show } = parse(listQuery.extend({ show: z.enum(['', 'due']).default('') }), req.query);
  const matching = (await accountBalances(q ? { OR: applicationSearch(q) } : {})).filter((row) => show !== 'due' || row.toCollect);
  const isCeo = req.auth!.user.role === 'CEO';
  // Expenses and refund calculations stay CEO-only.
  const rows = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map(({ expenses, refundToApprove, ...row }) => isCeo ? { ...row, expenses, refundToApprove } : row);
  res.json({ data: serialize({ rows, total: matching.length, pageSize: PAGE_SIZE }) });
}));

// Money movements for applications, newest first. `from` and `to` are Kathmandu dates, both included.
async function moneyMovements({ application = {}, wants, take, from, to }: { application?: Prisma.ApplicationWhereInput; wants: (kind: string) => boolean; take?: number; from?: string; to?: string }) {
  const at = { gte: from ? new Date(`${from}T00:00:00+05:45`) : undefined, lt: to ? new Date(`${addDays(to, 1)}T00:00:00+05:45`) : undefined };
  const label = { select: { id: true, applicationCode: true, candidate: { select: { firstName: true, lastName: true } } } };
  const by = { select: { fullName: true } };
  const paymentWhere: Prisma.CandidatePaymentWhereInput = { application, receivedAt: at };
  const expenseWhere: Prisma.CompanyExpenseWhereInput = { applicationId: { not: null }, application, expenseDate: { gte: from ? toDateOnly(from) : undefined, lte: to ? toDateOnly(to) : undefined } };
  const agentWhere: Prisma.CommissionPaymentWhereInput = { commission: { application }, paidAt: at };
  const refundWhere: Prisma.RefundPaymentWhereInput = { settlement: { application }, refundedAt: at };
  const [payments, expenses, agents, refunds, ...counts] = await Promise.all([
    wants('PAYMENT') ? prisma.candidatePayment.findMany({ where: paymentWhere, take, orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }], include: { application: label, receivedBy: by, allocations: { include: { installment: true, additionalCharge: true } } } }) : [],
    wants('EXPENSE') ? prisma.companyExpense.findMany({ where: expenseWhere, take, orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }], include: { application: label, recordedBy: by, category: true, additionalCharges: { include: { allocations: true } } } }) : [],
    wants('AGENT') ? prisma.commissionPayment.findMany({ where: agentWhere, take, orderBy: [{ paidAt: 'desc' }, { id: 'desc' }], include: { commission: { include: { application: label, partner: true } }, paidBy: by } }) : [],
    wants('REFUND') ? prisma.refundPayment.findMany({ where: refundWhere, take, orderBy: [{ refundedAt: 'desc' }, { id: 'desc' }], include: { settlement: { include: { application: label } }, paidBy: by } }) : [],
    wants('PAYMENT') ? prisma.candidatePayment.count({ where: paymentWhere }) : 0,
    wants('EXPENSE') ? prisma.companyExpense.count({ where: expenseWhere }) : 0,
    wants('AGENT') ? prisma.commissionPayment.count({ where: agentWhere }) : 0,
    wants('REFUND') ? prisma.refundPayment.count({ where: refundWhere }) : 0,
  ]);
  const rows = [
    ...payments.map((item) => ({ kind: 'PAYMENT', id: item.id, at: item.receivedAt, application: item.application, amount: item.amountReceived, currency: item.currency, method: item.paymentMethod, reference: item.transactionReference, receiptFileId: item.receiptFileId, by: item.receivedBy?.fullName ?? null, status: null as string | null,
      details: item.allocations.map((part) => ({ label: part.installment?.milestoneNameSnapshot ?? part.additionalCharge?.description ?? 'Payment', amount: part.amount as Prisma.Decimal | null })) })),
    ...expenses.map((item) => ({ kind: 'EXPENSE', id: item.id, at: item.expenseDate, application: item.application!, amount: item.amount, currency: item.currency, method: item.paymentMethod, reference: item.reference, receiptFileId: item.receiptFileId, by: item.recordedBy?.fullName ?? null, status: item.paymentStatus.toUpperCase(),
      details: [{ label: [item.description, item.category.name, item.payee].filter(Boolean).join(' · '), amount: null }] })),
    ...agents.map((item) => ({ kind: 'AGENT', id: item.id, at: item.paidAt, application: item.commission.application, amount: item.amountPaid, currency: item.currency, method: item.paymentMethod, reference: item.transactionReference, receiptFileId: null, by: item.paidBy?.fullName ?? null, status: null,
      details: [{ label: item.commission.partner.name, amount: null }] })),
    ...refunds.map((item) => ({ kind: 'REFUND', id: item.id, at: item.refundedAt, application: item.settlement.application, amount: item.amountRefunded, currency: item.currency, method: item.paymentMethod, reference: item.transactionReference, receiptFileId: item.receiptFileId, by: item.paidBy?.fullName ?? null, status: null,
      details: [{ label: item.settlement.reason, amount: null }] })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return { rows, expenses, total: counts.reduce((total, count) => total + count, 0) };
}

// Every recorded money movement for applications in one list. Staff see applicant payments only.
financeRouter.get('/transactions', h(async (req, res) => {
  const { q, page, kind } = parse(listQuery.extend({ kind: z.enum(['', 'PAYMENT', 'EXPENSE', 'AGENT', 'REFUND']).default('') }), req.query);
  const isCeo = req.auth!.user.role === 'CEO';
  if (!isCeo && kind && kind !== 'PAYMENT') throw new HttpError(403, 'Only the CEO can see these records.');
  const wants = (value: string) => (isCeo || value === 'PAYMENT') && (!kind || kind === value);
  const application = q ? { OR: applicationSearch(q) } : {};
  const take = page * PAGE_SIZE;
  const { rows, total } = await moneyMovements({ application, wants, take });
  res.json({ data: serialize({ rows: rows.slice(take - PAGE_SIZE, take), total, pageSize: PAGE_SIZE }) });
}));

const KIND_LABELS: Record<string, string> = { PAYMENT: 'Received from applicant', EXPENSE: 'Expense', AGENT: 'Paid to agent', REFUND: 'Refunded to applicant' };

// Sheets for the Excel report. Staff get applicants and applicant payments only, the same as on screen.
export async function reportSheets(isCeo: boolean, from?: string, to?: string) {
  const [accounts, { rows, expenses }] = await Promise.all([
    accountBalances(),
    moneyMovements({ wants: (kind) => isCeo || kind === 'PAYMENT', from, to }),
  ]);
  // Text is always written as a text cell, so a name like "=1+1" can never run as a formula.
  const text = (value: string | null | undefined) => ({ value: value ?? '', type: String });
  const amount = (value: Prisma.Decimal) => ({ value: value.toNumber(), type: Number, format: '#,##0.00' });
  const day = (value: Date) => ({ value: value, type: Date, format: 'dd/mm/yyyy' });
  const nepalDay = (value: Date) => day(toDateOnly(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(value)));
  const head = (...labels: string[]) => labels.map((value) => ({ value, type: String, fontWeight: 'bold' as const, backgroundColor: '#dde7d6' }));
  const person = (row: { firstName: string; lastName: string }) => text(`${row.firstName} ${row.lastName}`.trim());
  const sheet = (name: string, widths: number[], data: object[][]) => ({ sheet: name, columns: widths.map((width) => ({ width })), stickyRowsCount: name === 'Summary' ? undefined : 1, data });

  const sheets = [
    sheet('Applicants', [26, 24, 24, 14, 10, 16, 16, 16], [
      head('Applicant', 'Application', 'Job', 'Status', 'Currency', 'Total price', 'Received', 'Balance due'),
      ...accounts.map((row) => [person(row.candidate), text(row.applicationCode), text(row.jobTitle), text(row.closedAt ? 'Closed' : row.status === 'STOPPED_PENDING_SETTLEMENT' ? 'Stopped' : 'Open'), text(row.currency), amount(row.payable), amount(row.received), amount(row.balance)]),
    ]),
    sheet('Money history', [13, 26, 24, 24, 44, 10, 16, 16, 16, 20, 22], [
      head('Date', 'Applicant', 'Application', 'Type', 'For', 'Currency', 'Money in', 'Money out', 'Method', 'Reference', 'Recorded by'),
      // An unpaid expense has not left the company yet, so it is listed only on the Expenses sheet.
      ...rows.filter((row) => row.status !== 'UNPAID').map((row) => [row.kind === 'EXPENSE' ? day(row.at) : nepalDay(row.at), person(row.application.candidate), text(row.application.applicationCode), text(KIND_LABELS[row.kind]),
        text(row.details.map((part) => part.amount && row.details.length > 1 ? `${part.label}: ${part.amount.toFixed(2)}` : part.label).join('; ')), text(row.currency),
        row.kind === 'PAYMENT' ? amount(row.amount) : null, row.kind === 'PAYMENT' ? null : amount(row.amount), text(row.method), text(row.reference), text(row.by)]),
    ] as object[][]),
  ];
  if (!isCeo) return sheets;

  const paidBack = (expense: typeof expenses[number]) => sum(expense.additionalCharges.flatMap((charge) => charge.allocations.map((item) => item.amount)));
  const total = (list: { currency: string; amount: Prisma.Decimal }[], currency: string) => sum(list.filter((item) => item.currency === currency).map((item) => item.amount));
  const kind = (name: string) => rows.filter((row) => row.kind === name && row.status !== 'UNPAID');
  const unpaid = rows.filter((row) => row.status === 'UNPAID');
  const currencies = [...new Set(rows.map((row) => row.currency))].sort();
  const categories = [...new Map(expenses.map((item) => [`${item.category.name}|${item.currency}`, item])).values()].sort((a, b) => a.category.name.localeCompare(b.category.name));
  return [
    sheet('Summary', [34, 12, 18, 18, 18, 18, 18, 18], [
      head('Finance report'),
      [text(`Period: ${from ?? 'start'} to ${to ?? 'today'} (Nepal dates). Applications only; company-wide costs are not included.`)],
      [],
      head('Totals', 'Currency', 'Received', 'Expenses paid', 'Paid to agents', 'Refunded', 'Money in less out', 'Expenses not paid yet'),
      ...currencies.map((code) => {
        const [received, paid, agents, refunds] = ['PAYMENT', 'EXPENSE', 'AGENT', 'REFUND'].map((name) => total(kind(name), code)) as [Prisma.Decimal, Prisma.Decimal, Prisma.Decimal, Prisma.Decimal];
        return [text('All applications'), text(code), amount(received), amount(paid), amount(agents), amount(refunds), amount(received.minus(paid).minus(agents).minus(refunds)), amount(total(unpaid, code))];
      }),
      [],
      head('Expenses by category', 'Currency', 'Total cost', 'Paid back by applicants'),
      ...categories.map(({ category, currency }) => {
        const items = expenses.filter((item) => item.expenseCategoryId === category.id && item.currency === currency);
        return [text(category.name), text(currency), amount(sum(items.map((item) => item.amount))), amount(sum(items.map(paidBack)))];
      }),
    ]),
    ...sheets,
    sheet('Expenses', [13, 26, 24, 34, 22, 22, 10, 16, 14, 13, 20, 16], [
      head('Date', 'Applicant', 'Application', 'Expense', 'Category', 'Paid to', 'Currency', 'Amount', 'Company paid', 'Paid on', 'Applicant pays back', 'Paid back so far'),
      ...expenses.map((item) => [day(item.expenseDate), person(item.application!.candidate), text(item.application!.applicationCode), text(item.description), text(item.category.name), text(item.payee), text(item.currency), amount(item.amount),
        text(item.paymentStatus.toUpperCase() === 'PAID' ? 'Yes' : 'No'), item.paidAt ? day(item.paidAt) : null, text(item.additionalCharges.some((charge) => ['APPROVED', 'PAID'].includes(charge.status)) ? 'Yes' : 'No'), amount(paidBack(item))]),
    ] as object[][]),
  ];
}

financeRouter.get('/export', h(async (req, res) => {
  const day = z.union([z.literal(''), date]).optional();
  const { from, to } = parse(z.object({ from: day, to: day }), req.query);
  if (from && to && from > to) throw new HttpError(400, 'The first date must be before the last date.');
  const sheets = await reportSheets(req.auth!.user.role === 'CEO', from || undefined, to || undefined);
  const file = await writeExcelFile(sheets as Parameters<typeof writeExcelFile>[0]).toBuffer();
  await A(req, 'FINANCE_EXPORTED', 'finance_report', null, { from, to });
  res.type('xlsx').set('Cache-Control', 'no-store').send(file);
}));

// Totals cover applications only; company-wide costs with no application are left out.
financeRouter.get('/overview', requireCeo, h(async (_req, res) => {
  const [accounts, payments, expenses, agentPayments, refunds] = await Promise.all([
    accountBalances(),
    prisma.candidatePayment.findMany({ select: { amountReceived: true, currency: true } }),
    prisma.companyExpense.findMany({ where: { applicationId: { not: null } }, select: { amount: true, currency: true } }),
    prisma.commissionPayment.findMany({ select: { amountPaid: true, currency: true } }),
    prisma.refundPayment.findMany({ select: { amountRefunded: true, currency: true } }),
  ]);
  res.json({ data: serialize({
    received: totalsByCurrency(payments.map((item) => [item.currency, item.amountReceived])),
    toCollect: totalsByCurrency(accounts.filter((item) => item.toCollect).map((item) => [item.currency, item.balance])),
    expenses: totalsByCurrency(expenses.map((item) => [item.currency, item.amount])),
    agentPayments: totalsByCurrency(agentPayments.map((item) => [item.currency, item.amountPaid])),
    refunds: totalsByCurrency(refunds.map((item) => [item.currency, item.amountRefunded])),
  }) });
}));

export const analyticsRouter = Router();
analyticsRouter.get('/attention', requireRole('CEO','STAFF'), h(async (req,res)=>{
  const today=todayKathmandu();
  // Renewal holds (GW-REV-018) wait for a passport just like applications with none on file.
  const missing={status:'ON_HOLD',usedPassportId:null,holdReason:{in:['No passport on file','Passport renewal required']}};
  const passport={isCurrent:true,expiryDate:{gte:toDateOnly(today),lte:toDateOnly(addDays(today,90))}};
  const document={isCurrent:true,expiryDate:{lte:toDateOnly(addDays(today,30))}};
  const interview={scheduledAt:{gte:new Date(today+'T00:00:00+05:45'),lt:new Date(addDays(today,1)+'T00:00:00+05:45')}};
  const job={selectedJobPostingId:null,status:{notIn:['CLOSED_SUCCESSFULLY','CLOSED_UNSUCCESSFULLY']}};
  const {kind,page}=parse(z.object({kind:z.enum(['missing','passport','document','interview','job']).optional(),page:z.coerce.number().int().min(1).max(100000).default(1)}),req.query);
  if(!kind){
    const [a,b,c,d,e]=await Promise.all([prisma.application.count({where:missing}),prisma.candidatePassport.count({where:passport}),prisma.applicationDocument.count({where:document}),prisma.applicationInterview.count({where:interview}),prisma.application.count({where:job})]);
    res.json({data:{missing:a,passport:b,document:c,interview:d,job:e}});return;
  }
  const paging={skip:(page-1)*20,take:21,orderBy:{id:'asc' as const}};
  const app={id:true,applicationCode:true,candidate:{select:{firstName:true,lastName:true}}};
  function item(a:{id:number;applicationCode:string;candidate:{firstName:string;lastName:string}},detail=''){return {name:[a.candidate.firstName,a.candidate.lastName,a.applicationCode,detail].filter(Boolean).join(' · '),to:'/applications/'+a.id};}
  let rows:{name:string;to:string}[];
  if(kind==='passport')rows=(await prisma.candidatePassport.findMany({...paging,where:passport,select:{candidate:{select:{id:true,firstName:true,lastName:true,candidateCode:true}},expiryDate:true}})).map(r=>({name:[r.candidate.firstName,r.candidate.lastName,r.candidate.candidateCode,r.expiryDate.toISOString().slice(0,10)].join(' · '),to:'/candidates/'+r.candidate.id}));
  else if(kind==='document')rows=(await prisma.applicationDocument.findMany({...paging,where:document,select:{application:{select:app},documentType:true}})).map(r=>item(r.application,r.documentType));
  else if(kind==='interview')rows=(await prisma.applicationInterview.findMany({...paging,where:interview,select:{application:{select:app},roundType:true}})).map(r=>item(r.application,r.roundType));
  else rows=(await prisma.application.findMany({...paging,where:kind==='job'?job:missing,select:app})).map(r=>item(r));
  res.json({data:{rows:rows.slice(0,20),more:rows.length>20}});
}));
analyticsRouter.get('/summary', requireRole('CEO', 'STAFF'), h(async (_req, res) => {
  const [candidates, applications, activeApplications, activeDemands, successfulPlacements] = await Promise.all([
    prisma.candidate.count(),
    prisma.application.count(),
    prisma.application.count({ where: { status: 'ACTIVE' } }),
    prisma.demand.count({ where: { status: 'ACTIVE' } }),
    prisma.application.count({ where: { deployment: { is: { joinedCompanyAt: { not: null } } } } }),
  ]);
  const expenses = _req.auth?.user.role === 'CEO' ? await prisma.companyExpense.count() : undefined;
  res.json({ data: { candidates, applications, activeApplications, activeDemands, successfulPlacements, ...(expenses === undefined ? {} : { expenses }) } });
}));

analyticsRouter.get('/search', requireRole('CEO', 'STAFF'), h(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().replace(/\s+/g, ' ') : '';
  const empty = { applications: [], candidates: [], demands: [], companies: [], agencies: [], users: [] };
  if (q.length < 2) return res.json({ data: empty });
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
  const countries = await prisma.country.findMany({ select: { iso2: true } });
  const applicationWhere = applicationSearch(q);
  if (looksLikePassport(q)) {
    const hashes = countries.map(({ iso2 }) => passportHmac(normalizePassport(q), iso2));
    if (hashes.length) applicationWhere.push({ candidate: { passports: { some: { passportLookupHash: { in: hashes } } } } });
  }
  const [applications, candidates, demands, companies, agencies, users] = await Promise.all([
    prisma.application.findMany({
      where: { OR: applicationWhere }, orderBy: { appliedAt: 'desc' }, take: 5,
      include: {
        candidate: { include: { passports: { where: { isCurrent: true }, take: 1 } } },
        usedPassport: true,
        selectedJobPosting: { include: { demand: { include: { link: { include: { agency: true, company: true } } } } } },
        preferences: { orderBy: { preferenceOrder: 'asc' }, take: 20, include: { jobPosting: { include: { demand: { include: { link: { include: { agency: true, company: true } } } } } } } },
      },
    }),
    prisma.candidate.findMany({ where: candidateSearchWhere(q, true, countries.map((c) => c.iso2)) ?? {}, orderBy: { id: 'desc' }, take: 5, select: { id: true, candidateCode: true, firstName: true, lastName: true, phone: true } }),
    prisma.demand.findMany({
      where: { OR: [
        { demandReference: contains(q) },
        { externalReference: contains(q) },
        { link: { agency: { name: contains(q) } } },
        { link: { company: { name: contains(q) } } },
      ] },
      orderBy: { receivedAt: 'desc' }, take: 5,
      include: { link: { include: { agency: true, company: true } } },
    }),
    prisma.company.findMany({ where: { OR: [{ name: contains(q) }, { contactName: contains(q) }] }, orderBy: { name: 'asc' }, take: 5, select: { id: true, name: true, contactName: true } }),
    prisma.overseasAgency.findMany({ where: { OR: [{ name: contains(q) }, { contactName: contains(q) }] }, orderBy: { name: 'asc' }, take: 5, select: { id: true, name: true, contactName: true } }),
    req.auth!.user.role === 'CEO'
      ? prisma.user.findMany({ where: { OR: [{ fullName: contains(q) }, { email: contains(q) }] }, orderBy: { id: 'desc' }, take: 5, select: { id: true, fullName: true, email: true } })
      : Promise.resolve([] as { id: number; fullName: string; email: string }[]),
  ]);
  // B-002: only the CEO sees full passport numbers; Staff see the last three characters.
  const isCeo = req.auth!.user.role === 'CEO';
  const passportForViewer = (cipher: string | undefined) => {
    const number = cipher ? decryptPassport(cipher) : null;
    return number && !isCeo ? maskPassport(number) : number;
  };
  res.json({ data: {
    applications: applications.map((app) => {
      const preferredLink = app.preferences.map((preference) => preference.jobPosting.demand.link)
        .find((link) => `${link.agency.name} ${link.company.name}`.toLowerCase().includes(q.toLowerCase()));
      const link = app.selectedJobPosting?.demand.link ?? preferredLink ?? app.preferences[0]?.jobPosting.demand.link;
      return {
        id: app.id, applicationCode: app.applicationCode, status: app.status,
        candidateName: `${app.candidate.firstName} ${app.candidate.lastName}`.trim(),
        passportNumber: passportForViewer(app.usedPassport?.passportNumberCipher ?? app.candidate.passports[0]?.passportNumberCipher),
        agencyName: link?.agency.name ?? null,
        companyName: link?.company.name ?? null,
      };
    }),
    candidates: candidates.map((c) => ({ id: c.id, candidateCode: c.candidateCode, name: `${c.firstName} ${c.lastName}`.trim(), phone: c.phone })),
    demands: demands.map((d) => ({ id: d.id, demandReference: d.demandReference, agencyName: d.link.agency.name, companyName: d.link.company.name })),
    companies,
    agencies,
    users,
  } });
}));

analyticsRouter.get('/application-performance', requireRole('CEO', 'STAFF'), h(async (_req, res) => {
  const [trend, status] = await Promise.all([
    prisma.$queryRaw<{ month: Date; count: bigint }[]>`WITH months AS (SELECT generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') AS month) SELECT months.month::date AS month, count(application.id)::bigint AS count FROM months LEFT JOIN application ON date_trunc('month', application.applied_at) = months.month GROUP BY months.month ORDER BY months.month`,
    prisma.application.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
  ]);
  res.json({ data: { trend: trend.map((row) => ({ month: row.month, count: Number(row.count) })), statuses: status.map((row) => ({ status: row.status, count: row._count._all })) } });
}));
