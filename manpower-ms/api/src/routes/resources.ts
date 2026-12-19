import { applicationSearch } from '../lib/applicationSearch';
import { candidateSearchWhere } from '../lib/candidateSearch';
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { Prisma, type Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { A, h, idOf, parse, serialize } from '../lib/routeKit';

const ALL: Role[] = ['CEO', 'STAFF'];
const CEO: Role[] = ['CEO'];

type Resource = {
  delegate: string;
  read: Role[];
  write?: Role[];
  fields: string[];
  createFields?: string[];
  updateFields?: string[];
  ints?: string[];
  bools?: string[];
  search?: string[];
  filters?: string[];
  orderBy?: object;
  include?: object;
};

const applicationLabel = { select: { applicationCode: true, candidate: { select: { firstName: true, lastName: true } } } };
const resources: Record<string, Resource> = {
  countries: { delegate: 'country', read: ALL, write: ALL, fields: ['name', 'iso2', 'iso3', 'active'], bools: ['active'], search: ['name', 'iso2', 'iso3'], filters: ['active'], orderBy: { name: 'asc' } },
  agencies: { delegate: 'overseasAgency', read: ALL, write: ALL, fields: ['countryId', 'name', 'contactName', 'phone', 'email', 'address', 'status'], ints: ['countryId'], search: ['name', 'contactName'], filters: ['countryId', 'status'], orderBy: { name: 'asc' } },
  companies: { delegate: 'company', read: ALL, write: ALL, fields: ['countryId', 'name', 'contactName', 'phone', 'email', 'address', 'status'], ints: ['countryId'], search: ['name', 'contactName'], filters: ['countryId', 'status'], orderBy: { name: 'asc' } },
  links: { delegate: 'agencyCompanyLink', read: ALL, write: ALL, fields: ['agencyId', 'companyId', 'startedAt', 'endedAt', 'status', 'notes'], ints: ['agencyId', 'companyId'], filters: ['agencyId', 'companyId', 'status'], orderBy: { startedAt: 'desc' }, include: { agency: true, company: true } },
  demands: { delegate: 'demand', read: ALL, write: ALL, fields: ['agencyCompanyLinkId', 'demandReference', 'externalReference', 'receivedAt', 'expiresAt', 'notes'], ints: ['agencyCompanyLinkId'], search: ['demandReference', 'externalReference'], filters: ['agencyCompanyLinkId', 'status'], orderBy: { receivedAt: 'desc' }, include: { link: { include: { agency: true, company: true } }, jobPostings: { include: { jobTitle: true }, take: 1 } } },
  'job-titles': { delegate: 'jobTitle', read: ALL, write: ALL, fields: ['name', 'description', 'active'], bools: ['active'], search: ['name'], filters: ['active'], orderBy: { name: 'asc' } },
  postings: { delegate: 'jobPosting', read: ALL, write: ALL, fields: ['demandId', 'jobTitleId', 'destinationCountryId', 'vacancies', 'salaryAmount', 'salaryCurrency', 'requirements', 'status'], ints: ['demandId', 'jobTitleId', 'destinationCountryId', 'vacancies'], filters: ['demandId', 'jobTitleId', 'destinationCountryId', 'status'], include: { jobTitle: true, demand: true, destinationCountry: true } },
  'price-versions': { delegate: 'jobPriceVersion', read: ALL, write: ALL, fields: ['jobPostingId', 'standardAmount', 'currency', 'effectiveFrom', 'effectiveTo', 'notes'], ints: ['jobPostingId'], filters: ['jobPostingId'], orderBy: { effectiveFrom: 'desc' }, include: { components: true } },
  'price-components': { delegate: 'priceComponent', read: ALL, write: ALL, fields: ['jobPriceVersionId', 'name', 'amount', 'description'], ints: ['jobPriceVersionId'], filters: ['jobPriceVersionId'] },
  'referral-partners': { delegate: 'referralPartner', read: ALL, write: ALL, fields: ['name', 'phone', 'address', 'status'], createFields: ['name', 'phone', 'address', 'status'], search: ['name', 'phone'], filters: ['status'], orderBy: { name: 'asc' } },
  candidates: { delegate: 'candidate', read: ALL, write: ALL, fields: ['candidateCode', 'firstName', 'lastName', 'dateOfBirth', 'phone', 'email', 'address', 'status'], search: ['candidateCode', 'firstName', 'lastName', 'phone'], filters: ['status'], orderBy: { id: 'desc' } },
  'candidate-passports': { delegate: 'candidatePassport', read: ALL, fields: ['candidateId', 'storedFileId', 'issueDate', 'expiryDate', 'isCurrent'], ints: ['candidateId', 'storedFileId'], bools: ['isCurrent'], filters: ['candidateId', 'isCurrent'] },
  'candidate-documents': { delegate: 'candidateDocument', read: ALL, fields: ['candidateId', 'storedFileId', 'documentType', 'versionNumber', 'isCurrent'], ints: ['candidateId', 'storedFileId', 'versionNumber'], bools: ['isCurrent'], filters: ['candidateId', 'documentType', 'isCurrent'] },
  applications: { delegate: 'application', read: ALL, write: ALL, fields: ['candidateId', 'referralPartnerId', 'usedPassportId', 'selectedJobPostingId', 'priceVersionId', 'applicationCode', 'sourceType', 'status', 'holdReason', 'agreedBaseAmount', 'agreedTotalSnapshot', 'currency', 'appliedAt', 'closedAt'], createFields: ['candidateId', 'referralPartnerId', 'usedPassportId', 'applicationCode', 'sourceType', 'holdReason', 'currency', 'appliedAt'], updateFields: [], ints: ['candidateId', 'referralPartnerId', 'usedPassportId', 'selectedJobPostingId', 'priceVersionId'], search: ['applicationCode'], filters: ['candidateId', 'referralPartnerId', 'selectedJobPostingId', 'status', 'sourceType'], orderBy: { id: 'desc' }, include: { candidate: true, referralPartner: true, selectedJobPosting: { include: { jobTitle: true } } } },
  preferences: { delegate: 'applicationJobPreference', read: ALL, write: ALL, fields: ['applicationId', 'jobPostingId', 'preferenceOrder', 'outcome'], ints: ['applicationId', 'jobPostingId', 'preferenceOrder'], filters: ['applicationId', 'jobPostingId'] },
  'application-documents': { delegate: 'applicationDocument', read: ALL, fields: ['applicationId', 'storedFileId', 'documentType', 'documentNumber', 'issueDate', 'expiryDate', 'verificationStatus', 'versionNumber', 'isCurrent'], ints: ['applicationId', 'storedFileId', 'versionNumber'], bools: ['isCurrent'], filters: ['applicationId', 'documentType', 'isCurrent'] },
  'timeline-events': { delegate: 'applicationTimelineEvent', read: ALL, fields: ['applicationId', 'performedById', 'eventType', 'title', 'description', 'fromStatus', 'toStatus', 'occurredAt'], ints: ['applicationId', 'performedById'], filters: ['applicationId', 'eventType'], orderBy: { occurredAt: 'desc' } },
  interviews: { delegate: 'applicationInterview', read: ALL, write: ALL, fields: ['applicationId', 'jobPostingId', 'roundType', 'scheduledAt', 'completedAt', 'result', 'notes', 'recordedById'], ints: ['applicationId', 'jobPostingId', 'recordedById'], filters: ['applicationId', 'jobPostingId'] },
  deployment: { delegate: 'applicationDeployment', read: ALL, write: ALL, fields: ['applicationId', 'status', 'sentToCompanyAt', 'sentTo', 'departedNepalAt', 'flightReference', 'arrivedAt', 'joinedCompanyAt', 'notes', 'updatedById'], ints: ['applicationId', 'updatedById'], filters: ['status'] },
  'payment-plan-templates': { delegate: 'paymentPlanTemplate', read: ALL, write: CEO, fields: ['name', 'minTotalAmount', 'maxTotalAmount', 'currency', 'status'], search: ['name'], filters: ['status'], include: { stages: true } },
  'payment-plan-stages': { delegate: 'paymentPlanStage', read: ALL, write: CEO, fields: ['paymentPlanTemplateId', 'sequenceNumber', 'milestoneName', 'triggerEvent', 'percentage'], updateFields: ['sequenceNumber', 'milestoneName', 'triggerEvent', 'percentage'], ints: ['paymentPlanTemplateId', 'sequenceNumber'], filters: ['paymentPlanTemplateId'], include: { template: { select: { name: true } } } },
  'application-payment-plans': { delegate: 'applicationPaymentPlan', read: ALL, fields: ['applicationId', 'paymentPlanTemplateId', 'agreedAmountSnapshot', 'currency', 'createdAt'], ints: ['applicationId', 'paymentPlanTemplateId'], filters: ['applicationId'], include: { application: applicationLabel, template: { select: { name: true } }, installments: true } },
  installments: { delegate: 'applicationInstallment', read: ALL, fields: ['applicationPaymentPlanId', 'sequenceNumber', 'milestoneNameSnapshot', 'triggerEventSnapshot', 'percentageSnapshot', 'amountDue', 'triggeredAt', 'dueDate', 'status'], ints: ['applicationPaymentPlanId', 'sequenceNumber'], filters: ['status'], orderBy: { sequenceNumber: 'asc' }, include: { paymentPlan: { select: { application: applicationLabel } }, allocations: true } },
  'candidate-payments': { delegate: 'candidatePayment', read: ALL, fields: ['applicationId', 'amountReceived', 'currency', 'paymentMethod', 'transactionReference', 'receivedAt', 'receivedById', 'receiptFileId'], ints: ['applicationId', 'receivedById', 'receiptFileId'], filters: ['applicationId', 'currency'], orderBy: { receivedAt: 'desc' }, include: { application: applicationLabel, allocations: true } },
  'payment-allocations': { delegate: 'paymentAllocation', read: ALL, fields: ['candidatePaymentId', 'installmentId', 'additionalChargeId', 'amount'], ints: ['candidatePaymentId', 'installmentId', 'additionalChargeId'], filters: ['candidatePaymentId', 'installmentId', 'additionalChargeId'] },
  'application-price-components': { delegate: 'applicationPriceComponent', read: ALL, fields: ['applicationId', 'componentName', 'amount', 'currency'], ints: ['applicationId'], filters: ['applicationId'] },
  'additional-charges': { delegate: 'applicationAdditionalCharge', read: ALL, fields: ['applicationId', 'description', 'amount', 'currency', 'status', 'chargedAt'], ints: ['applicationId'], filters: ['applicationId', 'status'], include: { allocations: true, application: { include: { candidate: true } } } },
  settlements: { delegate: 'applicationSettlement', read: CEO, fields: ['applicationId', 'reason', 'totalReceivedSnapshot', 'totalDeductions', 'refundDue', 'currency', 'status', 'calculatedAt', 'recordedById'], ints: ['applicationId', 'recordedById'], filters: ['applicationId', 'status'], include: { application: applicationLabel, lines: true, refunds: true } },
  'settlement-lines': { delegate: 'settlementLine', read: CEO, fields: ['settlementId', 'companyExpenseId', 'deductionType', 'description', 'retainedAmount', 'currency'], ints: ['settlementId', 'companyExpenseId'], filters: ['settlementId'] },
  'refund-payments': { delegate: 'refundPayment', read: CEO, fields: ['settlementId', 'amountRefunded', 'currency', 'paymentMethod', 'transactionReference', 'refundedAt', 'paidById', 'receiptFileId'], ints: ['settlementId', 'paidById', 'receiptFileId'], filters: ['settlementId'], include: { settlement: { select: { reason: true } } } },
  'partner-commissions': { delegate: 'partnerCommission', read: CEO, fields: ['applicationId', 'referralPartnerId', 'agreedAmount', 'currency', 'status', 'notes', 'setAt'], ints: ['applicationId', 'referralPartnerId'], filters: ['applicationId', 'referralPartnerId', 'status'], include: { application: applicationLabel, partner: { select: { name: true } }, payments: true } },
  'commission-payments': { delegate: 'commissionPayment', read: CEO, fields: ['commissionId', 'amountPaid', 'currency', 'paymentMethod', 'transactionReference', 'paidAt', 'paidById'], ints: ['commissionId', 'paidById'], filters: ['commissionId'] },
  'expense-categories': { delegate: 'expenseCategory', read: ALL, write: CEO, fields: ['parentCategoryId', 'name', 'scope', 'description', 'active'], ints: ['parentCategoryId'], bools: ['active'], search: ['name'], filters: ['parentCategoryId', 'scope', 'active'], orderBy: { name: 'asc' }, include: { parent: { select: { name: true } } } },
  'company-expenses': { delegate: 'companyExpense', read: CEO, fields: ['applicationId', 'expenseCategoryId', 'description', 'payee', 'amount', 'currency', 'expenseDate', 'expenseFrequency', 'paymentStatus', 'paidAt', 'paymentMethod', 'reference', 'receiptFileId', 'recordedById'], ints: ['applicationId', 'expenseCategoryId', 'receiptFileId', 'recordedById'], filters: ['applicationId', 'expenseCategoryId', 'paymentStatus'], orderBy: { expenseDate: 'desc' }, include: { application: applicationLabel } },
  files: { delegate: 'storedFile', read: ALL, fields: ['originalFileName', 'mimeType', 'fileSize', 'uploadedById'], ints: ['uploadedById'] },
  'audit-logs': { delegate: 'auditLog', read: CEO, fields: ['userId', 'action', 'entityType', 'entityId', 'beforeData', 'afterData', 'occurredAt'], ints: ['userId'], search: ['action', 'entityType'], filters: ['userId', 'entityType'], orderBy: { occurredAt: 'desc' }, include: { user: { select: { fullName: true } } } },
};

async function saveJobTitle(data:Record<string,any>,id?:number){
  return prisma.$transaction(async tx=>{
    await tx.$executeRaw`LOCK TABLE job_title IN SHARE ROW EXCLUSIVE MODE`;
    if(data.name!==undefined || !id){
      const name=parse(z.string().trim().min(1,'Enter a job title.').max(200),data.name).replace(/\s+/g,' ');
      const titles=await tx.jobTitle.findMany({select:{id:true,name:true}});
      if(titles.some(t=>t.id!==id && t.name.trim().replace(/\s+/g,' ').toLowerCase()===name.toLowerCase()))throw new HttpError(409,'This job title already exists. Choose it from the list.');
      data.name=name;
    }
    return id ? tx.jobTitle.update({where:{id},data}) : tx.jobTitle.create({data:data as Prisma.JobTitleCreateInput});
  });
}
const delegateOf = (config: Resource, db: any = prisma) => db[config.delegate];
const pick = (body: any, fields: string[]) => Object.fromEntries(fields.filter((key) => body?.[key] !== undefined).map((key) => [key, body[key]]));

function coerce(data: Record<string, any>, config: Resource) {
  for (const key of config.ints ?? []) if (data[key] !== undefined && data[key] !== null) data[key] = Number(data[key]);
  for (const key of config.bools ?? []) if (data[key] !== undefined && data[key] !== null) data[key] = data[key] === true || data[key] === 'true';
  return data;
}

// Financially sensitive fields that the generic router must refuse rather than silently drop.
// Price snapshots are set only by intake posting selection; templates become ACTIVE only through
// POST /finance/payment-plan-templates/:id/activate; a stage cannot move to another template.
async function rejectProtectedFields(name: string, body: any, kind: 'create' | 'update', id?: number) {
  if (name === 'applications') {
    const supplied = ['selectedJobPostingId', 'priceVersionId', 'agreedBaseAmount', 'agreedTotalSnapshot'].filter((key) => body?.[key] !== undefined);
    if (supplied.length) throw new HttpError(400, 'The job and agreed price are set by selecting the final job on the application page.', Object.fromEntries(supplied.map((key) => [key, 'Not allowed here.'])));
  }
  if (name === 'payment-plan-templates' && body?.status !== undefined && !['DRAFT', 'ARCHIVED'].includes(body.status))
    throw new HttpError(400, 'Save the template as a draft, then use Activate once its stages total 100 percent.', { status: 'Only DRAFT or ARCHIVED is allowed here.' });
  if (name === 'payment-plan-stages' && kind === 'update' && body?.paymentPlanTemplateId !== undefined)
    throw new HttpError(400, 'A stage cannot be moved to another template. Add a new stage instead.', { paymentPlanTemplateId: 'Cannot be changed.' });
  if (name === 'payment-plan-stages') {
    // Stages of an active template are fixed; the SQL total check would otherwise surface as a server error.
    const templateId = kind === 'create' ? Number(body?.paymentPlanTemplateId) : (await prisma.paymentPlanStage.findUnique({ where: { id: id! }, select: { paymentPlanTemplateId: true } }))?.paymentPlanTemplateId;
    if (templateId && (await prisma.paymentPlanTemplate.findUnique({ where: { id: templateId }, select: { status: true } }))?.status === 'ACTIVE')
      throw new HttpError(409, 'Return this payment plan to draft before changing its stages, then activate it again.');
  }
}

const guard = (kind: 'read' | 'create' | 'update'): RequestHandler => (req, res, next) => {
  const config = resources[req.params.name];
  if (!config) return res.status(404).json({ error: 'Unknown resource.' });
  const roles = kind === 'read' ? config.read : config.write;
  if (!roles) return res.status(403).json({ error: 'This resource is read-only.' });
  return requireRole(...roles)(req, res, next);
};

function buildWhere(config: Resource, query: Record<string, any>, resourceName?: string) {
  const where: Record<string, any> = {};
  const search = typeof query.q === 'string' ? query.q.trim() : '';
  if (search && resourceName === 'demands') where.OR = [
    { demandReference: { contains: search, mode: 'insensitive' } },
    { externalReference: { contains: search, mode: 'insensitive' } },
    { jobPostings: { some: { jobTitle: { name: { contains: search, mode: 'insensitive' } } } } },
    { link: { company: { name: { contains: search, mode: 'insensitive' } } } },
    { link: { agency: { name: { contains: search, mode: 'insensitive' } } } },
  ];
  else if (search && resourceName === 'applications') where.OR = applicationSearch(search);
  else if (search && resourceName === 'candidates') Object.assign(where, candidateSearchWhere(search, false));
  else if (search && config.search?.length)
    where.OR = config.search.map((field) => ({ [field]: { contains: search, mode: 'insensitive' } }));
  for (const key of config.filters ?? []) {
    const raw = query[key];
    if (typeof raw !== 'string' || !raw) continue;
    if (config.bools?.includes(key)) where[key] = raw === 'true' || raw === '1';
    else if (resourceName === 'demands' && key === 'status' && raw === 'CURRENT') where.status = { in: ['ACTIVE', 'INACTIVE'] };
    else where[key] = config.ints?.includes(key) ? Number(raw) : raw;
  }
  return where;
}

export const resourcesRouter = Router();

resourcesRouter.patch('/demands/:id/lifecycle', requireAuth, requireRole(...ALL), h(async (req, res) => {
  const { action } = parse(z.object({ action: z.enum(['ACTIVATE', 'DEACTIVATE', 'CLOSE', 'RESTORE']) }), req.body);
  const id = idOf(req.params.id);
  const demand = await prisma.demand.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!demand) throw new HttpError(404, 'Demand not found.');
  const targetStatus: Record<typeof action, string> = { ACTIVATE: 'ACTIVE', DEACTIVATE: 'INACTIVE', CLOSE: 'CLOSED', RESTORE: 'INACTIVE' };
  const allowed = action === 'ACTIVATE' ? demand.status === 'INACTIVE'
    : action === 'DEACTIVATE' ? demand.status === 'ACTIVE'
      : action === 'CLOSE' ? ['ACTIVE', 'INACTIVE'].includes(demand.status)
        : demand.status === 'CLOSED';
  if (!allowed) throw new HttpError(409, `Cannot ${action.toLowerCase()} a demand with ${demand.status} status.`);
  const updated = await prisma.demand.update({ where: { id }, data: { status: targetStatus[action] } });
  await A(req, `DEMAND_${action}`, 'demand', id);
  res.json({ data: serialize(updated) });
}));

resourcesRouter.get('/:name', requireAuth, guard('read'), h(async (req, res) => {
  const config = resources[req.params.name]!;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize ?? 50)));
  const where = buildWhere(config, req.query, req.params.name);
  const [data, total] = await Promise.all([
    delegateOf(config).findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: config.orderBy ?? { id: 'desc' }, ...(config.include ? { include: config.include } : {}) }),
    delegateOf(config).count({ where }),
  ]);
  const safeData = req.params.name === 'additional-charges' ? data.map((row: any) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'companyExpenseId'))) : data;
  res.json({ data: serialize(safeData), total, page, pageSize });
}));

resourcesRouter.get('/:name/:id', requireAuth, guard('read'), h(async (req, res) => {
  const config = resources[req.params.name]!;
  const row = await delegateOf(config).findUnique({ where: { id: idOf(req.params.id) }, ...(config.include ? { include: config.include } : {}) });
  if (!row) throw new HttpError(404, 'Record not found.');
  const safeRow = req.params.name === 'additional-charges' ? Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'companyExpenseId')) : row;
  res.json({ data: serialize(safeRow) });
}));

resourcesRouter.post('/:name', requireAuth, guard('create'), h(async (req, res) => {
  if (req.params.name === "applications" && (req.body?.status !== undefined || req.body?.closedAt !== undefined)) {
    await A(req, "APPLICATION_STATUS_REJECTED", "application", req.params.id ? idOf(req.params.id) : null, { reason: "Used general application route." });
    throw new HttpError(403, "Use Change status on the application page.");
  }
  const config = resources[req.params.name]!;
  await rejectProtectedFields(req.params.name, req.body, 'create');
  let data = coerce(pick(req.body, config.createFields ?? config.fields), config);
  if (req.params.name === 'referral-partners') {
    const validated = parse(z.object({
      name: z.string().trim().min(1, 'Name is required.').max(200),
      phone: z.string().trim().min(1, 'Phone is required.').max(50),
      address: z.string().trim().min(1, 'Address is required.').max(1000),
      status: z.string().trim().min(2).max(30).default('ACTIVE'),
    }), req.body);
    data = validated;
  }
  if (!Object.keys(data).length) throw new HttpError(400, 'No valid fields supplied.');
  const row = req.params.name === 'job-titles' ? await saveJobTitle(data) : req.params.name === 'postings' && data.demandId != null
    ? await prisma.$transaction(async (tx) => {
      if (await tx.jobPosting.count({ where: { demandId: Number(data.demandId) } }))
        throw new HttpError(400, 'A demand can have only one job posting. Create a separate demand for each job.');
      return tx.jobPosting.create({ data: data as Prisma.JobPostingUncheckedCreateInput, ...(config.include ? { include: config.include } : {}) });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    : await delegateOf(config).create({ data, ...(config.include ? { include: config.include } : {}) });
  await A(req, `${req.params.name.toUpperCase()}_CREATED`, req.params.name, row.id);
  res.status(201).json({ data: serialize(row) });
}));

resourcesRouter.patch('/:name/:id', requireAuth, guard('update'), h(async (req, res) => {
  if (req.params.name === "applications" && (req.body?.status !== undefined || req.body?.closedAt !== undefined)) {
    await A(req, "APPLICATION_STATUS_REJECTED", "application", req.params.id ? idOf(req.params.id) : null, { reason: "Used general application route." });
    throw new HttpError(403, "Use Change status on the application page.");
  }
  const config = resources[req.params.name]!;
  await rejectProtectedFields(req.params.name, req.body, 'update', idOf(req.params.id));
  let data = coerce(pick(req.body, config.updateFields ?? config.fields), config);
  if (!Object.keys(data).length) throw new HttpError(400, 'No valid fields supplied.');
  if (req.params.name === 'referral-partners') {
    for (const field of ['name', 'phone', 'address'] as const) {
      if (data[field] === undefined) continue;
      if (typeof data[field] !== 'string' || !data[field].trim()) throw new HttpError(400, `${field} cannot be blank.`, { [field]: 'Required.' });
      data[field] = data[field].trim();
    }
  }
  const postingId = idOf(req.params.id);
  const row = req.params.name === 'job-titles' ? await saveJobTitle(data,postingId) : req.params.name === 'postings' && (data.demandId != null || data.jobTitleId !== undefined)
    ? await prisma.$transaction(async (tx) => {
      if (data.demandId != null && await tx.jobPosting.count({ where: { demandId: Number(data.demandId), id: { not: postingId } } }))
        throw new HttpError(400, 'A demand can have only one job posting. Create a separate demand for each job.');
      if (data.jobTitleId !== undefined) {
        const currentPosting = await tx.jobPosting.findUnique({ where: { id: postingId }, select: { jobTitleId: true } });
        if (!currentPosting) throw new HttpError(404, 'Job posting not found.');
        if (currentPosting.jobTitleId !== data.jobTitleId) {
          const linked = await Promise.all([
            tx.application.count({ where: { selectedJobPostingId: postingId } }),
            tx.applicationJobPreference.count({ where: { jobPostingId: postingId } }),
            tx.applicationInterview.count({ where: { jobPostingId: postingId } }),
          ]);
          if (linked.some((count) => count > 0)) throw new HttpError(409, 'This job title is part of application history and can no longer be changed.');
        }
      }
      return tx.jobPosting.update({ where: { id: postingId }, data, ...(config.include ? { include: config.include } : {}) });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    : await delegateOf(config).update({ where: { id: postingId }, data, ...(config.include ? { include: config.include } : {}) });
  await A(req, `${req.params.name.toUpperCase()}_UPDATED`, req.params.name, row.id);
  res.json({ data: serialize(row) });
}));
