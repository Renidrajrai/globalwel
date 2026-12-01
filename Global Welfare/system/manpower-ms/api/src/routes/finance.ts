import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { requireCeo, requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { A, actorId, h, idOf, parse, serialize } from '../lib/routeKit';
import { isRealDate, toDateOnly } from '../lib/dates';
import { passportHmac, normalizePassport, looksLikePassport, decryptPassport } from '../lib/passport';

export const financeRouter = Router();
const int = z.coerce.number().int().positive();
const money = z.coerce.number().nonnegative();
const currency = z.string().trim().length(3).transform((value) => value.toUpperCase());
const date = z.string().refine(isRealDate, 'Enter a valid date.');
const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date and time.');
const dec = (value: unknown) => new Prisma.Decimal(String(value));
const sum = (values: Prisma.Decimal[]) => values.reduce((total, value) => total.plus(value), new Prisma.Decimal(0));

financeRouter.use(requireRole('CEO', 'STAFF'));

financeRouter.post('/payment-plan-templates/:id/activate', h(async (req, res) => {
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
  if (templates.length !== 1) throw new HttpError(409, templates.length ? 'More than one active plan matches this agreed amount. Choose one explicitly.' : 'No active payment plan matches this agreed amount.');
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
  amount: money,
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
    for (const item of body.allocations) {
      if (item.installmentId) {
        const installment = await tx.applicationInstallment.findUnique({ where: { id: item.installmentId }, include: { paymentPlan: true } });
        if (installment?.paymentPlan.applicationId !== body.applicationId)
          throw new HttpError(400, 'An allocation does not belong to this application.');
      } else {
        const charge = await tx.applicationAdditionalCharge.findUnique({ where: { id: item.additionalChargeId! }, select: { applicationId: true } });
        if (charge?.applicationId !== body.applicationId)
          throw new HttpError(400, 'An allocation does not belong to this application.');
      }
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
    return row;
  });
  await A(req, 'CANDIDATE_PAYMENT_RECORDED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(payment) });
}));

financeRouter.post('/additional-charges', h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    companyExpenseId: z.preprocess((value) => value || null, int.nullable()),
    description: z.string().trim().min(3).max(500),
    amount: money,
    currency,
  }), req.body);
  if (body.companyExpenseId) {
    const expense = await prisma.companyExpense.findUnique({ where: { id: body.companyExpenseId }, select: { applicationId: true } });
    if (expense?.applicationId !== body.applicationId)
      throw new HttpError(400, 'Linked expense must belong to the same application.', { companyExpenseId: 'Invalid.' });
  }
  const charge = await prisma.applicationAdditionalCharge.create({ data: { ...body, companyExpenseId: body.companyExpenseId } });
  await A(req, 'ADDITIONAL_CHARGE_CREATED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(charge) });
}));

financeRouter.post('/settlements', requireCeo, h(async (req, res) => {
  const body = parse(z.object({
    applicationId: int,
    reason: z.string().trim().min(3).max(1000),
    currency,
    lines: z.array(z.object({
      companyExpenseId: z.preprocess((value) => value || null, int.nullable()),
      deductionType: z.string().trim().min(2).max(50),
      description: z.string().trim().min(3).max(500),
      retainedAmount: money,
    })).max(50).default([]),
  }), req.body);
  const [payments, application] = await Promise.all([
    prisma.candidatePayment.findMany({ where: { applicationId: body.applicationId }, select: { amountReceived: true } }),
    prisma.application.findUnique({ where: { id: body.applicationId }, select: { id: true } }),
  ]);
  if (!application) throw new HttpError(404, 'Application not found.');
  for (const line of body.lines) {
    if (!line.companyExpenseId) continue;
    const expense = await prisma.companyExpense.findUnique({ where: { id: line.companyExpenseId }, select: { applicationId: true } });
    if (expense?.applicationId !== body.applicationId)
      throw new HttpError(400, 'A settlement line expense must belong to this application.');
  }
  const received = sum(payments.map((payment) => payment.amountReceived));
  const deductions = sum(body.lines.map((line) => dec(line.retainedAmount)));
  const refundDue = received.minus(deductions);
  if (refundDue.lt(0)) throw new HttpError(400, 'Deductions cannot exceed the amount received.');
  const settlement = await prisma.applicationSettlement.create({ data: {
    applicationId: body.applicationId,
    reason: body.reason,
    currency: body.currency,
    totalReceivedSnapshot: received,
    totalDeductions: deductions,
    refundDue,
    recordedById: actorId(req),
    lines: { create: body.lines.map((line) => ({
      companyExpenseId: line.companyExpenseId,
      deductionType: line.deductionType,
      description: line.description,
      retainedAmount: line.retainedAmount,
      currency: body.currency,
    })) },
  } });
  await A(req, 'SETTLEMENT_CREATED', 'application', body.applicationId);
  res.status(201).json({ data: serialize(settlement) });
}));

financeRouter.post('/settlements/:id/approve', requireCeo, h(async (req, res) => {
  const settlementId = idOf(req.params.id);
  const settlement = await prisma.applicationSettlement.update({ where: { id: settlementId }, data: { status: 'APPROVED' } });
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
    amountRefunded: money,
    currency,
    refundedAt: z.preprocess((value) => value || undefined, timestamp.optional()),
    ...receiptFields,
  }), req.body);
  const settlement = await prisma.applicationSettlement.findUnique({ where: { id: body.settlementId } });
  if (!settlement) throw new HttpError(404, 'Settlement not found.');
  if (settlement.status !== 'APPROVED') throw new HttpError(409, 'Approve the settlement before recording refunds.');
  if (settlement.currency !== body.currency) throw new HttpError(400, 'Refund currency must match the settlement.');
  const refund = await prisma.refundPayment.create({ data: {
    settlementId: body.settlementId,
    amountRefunded: body.amountRefunded,
    currency: body.currency,
    paymentMethod: body.paymentMethod ?? null,
    transactionReference: body.transactionReference ?? null,
    refundedAt: body.refundedAt ? new Date(body.refundedAt) : undefined,
    receiptFileId: body.receiptFileId,
    paidById: actorId(req),
  } });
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
    amountPaid: money,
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
    amount: money,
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

financeRouter.get('/application/:id', h(async (req, res) => {
  const applicationId = idOf(req.params.id);
  const [payments, refunds, charges, settlement, commission] = await Promise.all([
    prisma.candidatePayment.findMany({ where: { applicationId }, select: { amountReceived: true } }),
    prisma.refundPayment.findMany({ where: { settlement: { applicationId } }, select: { amountRefunded: true } }),
    prisma.applicationAdditionalCharge.findMany({ where: { applicationId }, select: { amount: true, status: true } }),
    prisma.applicationSettlement.findUnique({ where: { applicationId } }),
    prisma.partnerCommission.findUnique({ where: { applicationId }, include: { payments: true } }),
  ]);
  const received = sum(payments.map((item) => item.amountReceived));
  const charged = sum(charges.filter((item) => item.status === 'APPROVED').map((item) => item.amount));
  const refunded = sum(refunds.map((item) => item.amountRefunded));
  const commissionPaid = commission ? sum(commission.payments.map((item) => item.amountPaid)) : new Prisma.Decimal(0);
  res.json({ data: serialize({
    received,
    additionalCharges: charged,
    refunded,
    commissionAgreed: commission?.agreedAmount ?? new Prisma.Decimal(0),
    commissionPaid,
    refundDue: settlement?.refundDue ?? new Prisma.Decimal(0),
    outstanding: received.minus(refunded).minus(settlement?.totalDeductions ?? new Prisma.Decimal(0)),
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

analyticsRouter.get('/applications', requireRole('CEO', 'STAFF'), h(async (req, res) => {
  const raw = typeof req.query.q === 'string' ? req.query.q.trim().replace(/\s+/g, ' ') : '';
  if (raw.length < 2) return res.json({ data: [] });
  const terms = raw.split(' ').slice(0, 5);
  const candidateName: Prisma.CandidateWhereInput[] = terms.map((term) => ({ OR: [
    { firstName: { contains: term, mode: 'insensitive' } },
    { lastName: { contains: term, mode: 'insensitive' } },
  ] }));
  const or: Prisma.ApplicationWhereInput[] = [
    { applicationCode: { contains: raw, mode: 'insensitive' } },
    { candidate: { AND: candidateName } },
    { selectedJobPosting: { demand: { link: { agency: { name: { contains: raw, mode: 'insensitive' } } } } } },
    { selectedJobPosting: { demand: { link: { company: { name: { contains: raw, mode: 'insensitive' } } } } } },
    { preferences: { some: { jobPosting: { demand: { link: { agency: { name: { contains: raw, mode: 'insensitive' } } } } } } } },
    { preferences: { some: { jobPosting: { demand: { link: { company: { name: { contains: raw, mode: 'insensitive' } } } } } } } },
  ];
  if (looksLikePassport(raw)) {
    const issuingCountries = await prisma.country.findMany({ select: { iso2: true } });
    const hashes = issuingCountries.map(({ iso2 }) => passportHmac(normalizePassport(raw), iso2));
    or.push({ candidate: { passports: { some: { passportLookupHash: { in: hashes } } } } });
  }
  const rows = await prisma.application.findMany({
    where: { OR: or }, orderBy: { appliedAt: 'desc' }, take: 25,
    include: {
      candidate: { include: { passports: { where: { isCurrent: true }, take: 1 } } },
      usedPassport: true,
      selectedJobPosting: { include: { demand: { include: { link: { include: { agency: true, company: true } } } } } },
      preferences: { orderBy: { preferenceOrder: 'asc' }, take: 20, include: { jobPosting: { include: { demand: { include: { link: { include: { agency: true, company: true } } } } } } } },
    },
  });
  res.json({ data: rows.map((app) => {
    const preferredLink = app.preferences.map((preference) => preference.jobPosting.demand.link)
      .find((link) => `${link.agency.name} ${link.company.name}`.toLowerCase().includes(raw.toLowerCase()));
    const link = app.selectedJobPosting?.demand.link ?? preferredLink ?? app.preferences[0]?.jobPosting.demand.link;
    return {
      applicationId: app.id, applicationCode: app.applicationCode, status: app.status,
      candidateId: app.candidateId, candidateName: `${app.candidate.firstName} ${app.candidate.lastName}`.trim(),
      passportNumber: app.usedPassport ? decryptPassport(app.usedPassport.passportNumberCipher) : app.candidate.passports[0] ? decryptPassport(app.candidate.passports[0].passportNumberCipher) : null,
      agencyName: link?.agency.name ?? null,
      companyName: link?.company.name ?? null,
    };
  }) });
}));

analyticsRouter.get('/application-performance', requireRole('CEO', 'STAFF'), h(async (_req, res) => {
  const [trend, status] = await Promise.all([
    prisma.$queryRaw<{ month: Date; count: bigint }[]>`WITH months AS (SELECT generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') AS month) SELECT months.month::date AS month, count(application.id)::bigint AS count FROM months LEFT JOIN application ON date_trunc('month', application.applied_at) = months.month GROUP BY months.month ORDER BY months.month`,
    prisma.application.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
  ]);
  res.json({ data: { trend: trend.map((row) => ({ month: row.month, count: Number(row.count) })), statuses: status.map((row) => ({ status: row.status, count: row._count._all })) } });
}));
