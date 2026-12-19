import { applicationSearch } from '../lib/applicationSearch';
import { Router } from 'express';
import { Prisma } from '@prisma/client';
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
const optionalId = z.preprocess((value) => value === '' || value === undefined ? null : value, int.nullable());
const settlementLine = z.object({
  companyExpenseId: optionalId.optional(),
  deductionType: z.string().trim().min(2).max(50),
  description: z.string().trim().min(3).max(500),
  retainedAmount: money,
});

// A deduction line may point at the company expense it recovers. The expense must belong to the
// same application and use the settlement currency. Runs before any line is written or deleted.
async function checkSettlementExpenses(tx: Prisma.TransactionClient, applicationId: number, currency: string, lines: { companyExpenseId?: number | null }[]) {
  const ids = [...new Set(lines.map((line) => line.companyExpenseId).filter((id): id is number => id != null))];
  if (!ids.length) return;
  const expenses = await tx.companyExpense.findMany({ where: { id: { in: ids } }, select: { id: true, applicationId: true, currency: true } });
  for (const id of ids) {
    const expense = expenses.find((item) => item.id === id);
    if (!expense) throw new HttpError(400, 'A linked company expense was not found.', { companyExpenseId: 'Not found.' });
    if (expense.applicationId !== applicationId) throw new HttpError(400, 'A linked company expense belongs to a different application.', { companyExpenseId: 'Different application.' });
    if (expense.currency !== currency) throw new HttpError(400, 'A linked company expense uses a different currency.', { companyExpenseId: 'Different currency.' });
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

financeRouter.post('/applications/:id/payment-plan', h(async (req, res) => {
  const applicationId = idOf(req.params.id);
  const application = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new HttpError(404, 'Application not found.');
  if (!application.agreedTotalSnapshot) throw new HttpError(400, 'Agree a price before creating a payment plan.');
  if (await prisma.applicationPaymentPlan.findUnique({ where: { applicationId }, select: { id: true } }))
    throw new HttpError(409, 'This application already has a payment plan.');

  const agreed = application.agreedTotalSnapshot;
  const templates = await prisma.paymentPlanTemplate.findMany({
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

  const plan = await prisma.applicationPaymentPlan.create({ data: {
    applicationId,
    paymentPlanTemplateId: templates[0]!.id,
    agreedAmountSnapshot: agreed,
    currency: application.currency,
    installments: { create: installments },
  } });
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
  amount: positiveMoney,
}).refine((value) => Boolean(value.installmentId) !== Boolean(value.additionalChargeId), {
  message: 'Choose exactly one installment or additional charge.',
});

financeRouter.post('/payments', h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    amountReceived: money,
    currency,
    paymentMethod: z.string().trim().max(50).nullish(),
    transactionReference: z.string().trim().max(100).nullish(),
    receivedAt: z.preprocess((value) => value || undefined, timestamp.optional()),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
    allocations: z.array(allocationBody).min(1).max(50),
  }), req.body);
  if (dec(body.amountReceived).lte(0)) throw new HttpError(400, 'Amount received must be greater than zero.');
  if (!sum(body.allocations.map((item) => dec(item.amount))).eq(dec(body.amountReceived)))
    throw new HttpError(400, 'Allocations must add up to the amount received.');

  const payment = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({ where: { id: body.applicationId }, select: { currency: true } });
    if (!application) throw new HttpError(404, 'Application not found.');
    if (application.currency !== body.currency) throw new HttpError(400, 'Payment currency must match the application.');
    const requested = new Map<string, Prisma.Decimal>();
    for (const item of body.allocations) {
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
    await tx.paymentAllocation.createMany({ data: body.allocations.map((item) => ({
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
  await A(req, 'CANDIDATE_PAYMENT_RECORDED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(payment) });
}));

financeRouter.post('/additional-charges', h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    description: z.string().trim().min(3).max(500),
    amount: money,
    currency,
    status: z.enum(['PENDING', 'APPROVED']).default('PENDING'),
  }), req.body);
  if (body.amount <= 0) throw new HttpError(400, 'Charge amount must be greater than zero.');
  const application = await prisma.application.findUnique({ where: { id: body.applicationId }, select: { currency: true } });
  if (!application) throw new HttpError(404, 'Application not found.');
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
    return tx.applicationAdditionalCharge.update({ where: { id }, data: { status } });
  });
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
    return tx.applicationSettlement.update({ where: { id: settlementId }, data: { status: 'APPROVED' } });
  });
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
    amountRefunded: positiveMoney,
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
    agreedAmount: money,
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
    paymentStatus: z.string().trim().min(2).max(50),
    paidAt: z.preprocess((value) => value || null, date.nullable()),
    paymentMethod: z.string().trim().max(50).nullish(),
    reference: z.string().trim().max(100).nullish(),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
  }), req.body);
  const category = await prisma.expenseCategory.findUnique({ where: { id: body.expenseCategoryId } });
  if (!category?.active) throw new HttpError(400, 'Choose an active expense category.');
  if (category.scope === 'APPLICATION' && !body.applicationId) throw new HttpError(400, 'This category requires an application.', { applicationId: 'Required.' });
  if (category.scope === 'COMPANY' && body.applicationId) throw new HttpError(400, 'This category cannot be used for an application.', { applicationId: 'Not allowed.' });
  const expense = await prisma.companyExpense.create({ data: {
    ...body,
    expenseDate: toDateOnly(body.expenseDate),
    paidAt: body.paidAt ? toDateOnly(body.paidAt) : null,
    payee: body.payee ?? null,
    expenseFrequency: body.expenseFrequency ?? null,
    paymentMethod: body.paymentMethod ?? null,
    reference: body.reference ?? null,
    recordedById: actorId(req),
  } });
  await A(req, 'COMPANY_EXPENSE_RECORDED', 'company_expense', expense.id);
  res.status(201).json({ data: serialize(expense) });
}));

// Record the payment of an existing expense (for example a supplier paid after the bill was entered).
// Only payment details change; amount, category and application stay as recorded.
financeRouter.patch('/company-expenses/:id', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    paymentStatus: z.string().trim().min(2).max(50),
    paidAt: z.preprocess((value) => value || null, date.nullable()),
    paymentMethod: z.string().trim().max(50).nullish(),
    reference: z.string().trim().max(100).nullish(),
    receiptFileId: z.preprocess((value) => value || null, int.nullable()),
  }), req.body);
  const id = idOf(req.params.id);
  if (!await prisma.companyExpense.findUnique({ where: { id }, select: { id: true } })) throw new HttpError(404, 'Company expense not found.');
  const expense = await prisma.companyExpense.update({ where: { id }, data: {
    paymentStatus: body.paymentStatus,
    paidAt: body.paidAt ? toDateOnly(body.paidAt) : null,
    paymentMethod: body.paymentMethod ?? null,
    reference: body.reference ?? null,
    receiptFileId: body.receiptFileId,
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

financeRouter.get('/overview', requireCeo, h(async (_req, res) => {
  const [payments, expenses, commissions, refunds, settlements] = await Promise.all([
    prisma.candidatePayment.findMany({ select: { amountReceived: true, currency: true } }),
    prisma.companyExpense.findMany({ select: { amount: true, currency: true } }),
    prisma.partnerCommission.findMany({ select: { agreedAmount: true, currency: true } }),
    prisma.refundPayment.findMany({ select: { amountRefunded: true, currency: true } }),
    prisma.applicationSettlement.count(),
  ]);
  const byCurrency = (rows: { currency: string }[], field: 'amountReceived' | 'amount' | 'agreedAmount' | 'amountRefunded') => {
    const totals = new Map<string, Prisma.Decimal>();
    for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? new Prisma.Decimal(0)).plus(dec((row as Record<string, unknown>)[field])));
    return Object.fromEntries([...totals].map(([currency, total]) => [currency, total.toString()]));
  };
  res.json({ data: serialize({
    received: byCurrency(payments, 'amountReceived'),
    expenses: byCurrency(expenses, 'amount'),
    commissions: byCurrency(commissions, 'agreedAmount'),
    refunds: byCurrency(refunds, 'amountRefunded'),
    settlements,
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
