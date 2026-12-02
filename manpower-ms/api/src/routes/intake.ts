import { randomBytes } from 'crypto';
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { A, actorId, h, idOf, parse, serialize } from '../lib/routeKit';
import { isRealDate, toDateOnly } from '../lib/dates';
import {
  decryptPassport, encryptPassport, passportDateProblems, passportHmac,
  passportNumberProblem, passportStatus, PASSPORT_KEY_VERSION,
} from '../lib/passport';
import { availablePostingWhere, resolvePostingPrice } from '../lib/catalogueRules';

export const intakeRouter = Router();
const ROLES = ['CEO', 'STAFF'] as const;
const int = z.coerce.number().int().positive();
const date = z.string().refine(isRealDate, 'Enter a valid date.');
const optionalDate = z.preprocess((value) => value || null, date.nullable());
const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date and time.');
const currency = z.string().trim().length(3).transform((value) => value.toUpperCase());

const code = (prefix: string) => `${prefix}-${new Date().getFullYear()}-${randomBytes(5).toString('hex').toUpperCase()}`;

const passportInput = z.object({
  passportNumber: z.string().trim().min(6).max(30),
  issueDate: date,
  expiryDate: date,
  issuingCountryId: z.preprocess((value) => value || null, int.nullable()),
  storedFileId: int,
});

async function countryForPassport(id: number | null) {
  const country = id
    ? await prisma.country.findUnique({ where: { id } })
    : await prisma.country.findFirst({ where: { iso2: 'NP' } });
  if (!country) throw new HttpError(400, 'Choose a valid passport issuing country.', { issuingCountryId: 'Not found.' });
  return country;
}

function validatePassport(dob: string | null, input: z.infer<typeof passportInput>, iso2: string) {
  const problem = passportNumberProblem(input.passportNumber, iso2);
  if (problem) throw new HttpError(400, problem, { passportNumber: problem });
  const dates = passportDateProblems({ dob: dob ?? undefined, issue: input.issueDate, expiry: input.expiryDate });
  if (Object.keys(dates).length) throw new HttpError(400, 'Passport dates are invalid.', dates);
}

intakeRouter.use(requireRole(...ROLES));

intakeRouter.get('/options', h(async (_req, res) => {
  const [countries, referralPartners, postings] = await Promise.all([
    prisma.country.findMany({ where: { active: true }, select: { id: true, name: true, iso2: true }, orderBy: { name: 'asc' } }),
    prisma.referralPartner.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.jobPosting.findMany({ where: availablePostingWhere(), select: { id: true, vacancies: true, jobTitle: { select: { name: true } }, _count: { select: { selectedApplications: true } }, demand: { select: { demandReference: true, link: { select: { company: { select: { name: true } } } } } } }, take: 500 }),
  ]);
  res.json({ data: { countries, referralPartners, postings: postings.filter((posting) => posting.vacancies > posting._count.selectedApplications).map((posting) => ({ id: posting.id, vacancies: posting.vacancies - posting._count.selectedApplications, jobTitle: posting.jobTitle, demand: posting.demand })) } });
}));

const candidateBody = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  dateOfBirth: z.preprocess((value) => value || null, date.nullable()),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email().max(254).nullish(),
  address: z.string().trim().max(500).nullish(),
  status: z.string().trim().min(2).max(30).default('ACTIVE'),
  passport: passportInput.nullish(),
});

intakeRouter.post('/candidates', h(async (req, res) => {
  const body = parse(candidateBody, req.body);
  let country: Awaited<ReturnType<typeof countryForPassport>> | null = null;
  let hash: string | null = null;
  if (body.passport) {
    country = await countryForPassport(body.passport.issuingCountryId);
    validatePassport(body.dateOfBirth, body.passport, country.iso2);
    hash = passportHmac(body.passport.passportNumber, country.iso2);
    if (await prisma.candidatePassport.findUnique({ where: { passportLookupHash: hash } }))
      throw new HttpError(409, 'This passport is already registered.', { passportNumber: 'Already registered.' });
  }
  const candidate = await prisma.candidate.create({ data: {
    candidateCode: code('CAND'),
    firstName: body.firstName,
    lastName: body.lastName,
    dateOfBirth: body.dateOfBirth ? toDateOnly(body.dateOfBirth) : null,
    phone: body.phone,
    email: body.email ?? null,
    address: body.address ?? null,
    status: body.status,
    ...(body.passport && country && hash ? { passports: { create: {
      storedFileId: body.passport.storedFileId,
      passportNumberCipher: encryptPassport(body.passport.passportNumber),
      passportLookupHash: hash,
      issueDate: toDateOnly(body.passport.issueDate),
      expiryDate: toDateOnly(body.passport.expiryDate),
      isCurrent: true,
    } } } : {}),
  } });
  await A(req, 'CANDIDATE_CREATED', 'candidate', candidate.id);
  res.status(201).json({ data: serialize(candidate) });
}));

intakeRouter.post('/passport-lookup', h(async (req, res) => {
  const body = parse(z.object({
    passportNumber: z.string().trim().min(6).max(30),
    issuingCountryId: z.preprocess((value) => value || null, int.nullable()),
  }), req.body);
  const country = await countryForPassport(body.issuingCountryId);
  const problem = passportNumberProblem(body.passportNumber, country.iso2);
  if (problem) throw new HttpError(400, problem, { passportNumber: problem });
  const passport = await prisma.candidatePassport.findUnique({
    where: { passportLookupHash: passportHmac(body.passportNumber, country.iso2) },
    include: { candidate: { select: { id: true, candidateCode: true, firstName: true, lastName: true, status: true } } },
  });
  await A(req, 'PASSPORT_LOOKUP', 'candidate_passport', passport?.id ?? null, { found: Boolean(passport) });
  if (!passport) return res.json({ data: { found: false } });
  res.json({ data: {
    found: true,
    candidate: passport.candidate,
    passportId: passport.id,
    status: passportStatus(passport.expiryDate, passport.isCurrent),
  } });
}));

intakeRouter.post('/candidates/:id/passports', h(async (req, res) => {
  const body = parse(passportInput, req.body);
  const candidateId = idOf(req.params.id);
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate) throw new HttpError(404, 'Candidate not found.');
  const country = await countryForPassport(body.issuingCountryId);
  validatePassport(candidate.dateOfBirth ? candidate.dateOfBirth.toISOString().slice(0, 10) : null, body, country.iso2);
  const hash = passportHmac(body.passportNumber, country.iso2);
  const duplicate = await prisma.candidatePassport.findUnique({ where: { passportLookupHash: hash } });
  if (duplicate) throw new HttpError(409, 'This passport is already registered.', { passportNumber: 'Already registered.' });

  const passport = await prisma.$transaction(async (tx) => {
    await tx.candidatePassport.updateMany({ where: { candidateId }, data: { isCurrent: false } });
    return tx.candidatePassport.create({ data: {
      candidateId,
      storedFileId: body.storedFileId,
      passportNumberCipher: encryptPassport(body.passportNumber),
      passportLookupHash: hash,
      keyVersion: PASSPORT_KEY_VERSION,
      issueDate: toDateOnly(body.issueDate),
      expiryDate: toDateOnly(body.expiryDate),
      isCurrent: true,
    } });
  });
  const held = await prisma.application.findMany({ where: { candidateId, status: 'ON_HOLD' }, select: { id: true, applicationCode: true } });
  await A(req, 'PASSPORT_ADDED', 'candidate', candidateId);
  res.status(201).json({ data: { id: passport.id, heldApplications: held } });
}));

intakeRouter.get('/candidates/:id/passports', h(async (req, res) => {
  const rows = await prisma.candidatePassport.findMany({
    where: { candidateId: idOf(req.params.id) }, orderBy: { expiryDate: 'desc' },
    select: { id: true, issueDate: true, expiryDate: true, isCurrent: true, passportNumberCipher: true },
  });
  const data = rows.map((row) => ({
    id: row.id,
    issueDate: row.issueDate,
    expiryDate: row.expiryDate,
    isCurrent: row.isCurrent,
    status: passportStatus(row.expiryDate, row.isCurrent),
    ...(req.auth!.user.role === 'CEO' ? { passportNumber: decryptPassport(row.passportNumberCipher) } : {}),
  }));
  res.json({ data: serialize(data) });
}));

const applicationBody = z.object({
  candidateId: int,
  sourceType: z.string().trim().min(2).max(30).default('DIRECT'),
  referralPartnerId: z.preprocess((value) => value || null, int.nullable()),
  usedPassportId: z.preprocess((value) => value || null, int.nullable()),
  noPassport: z.boolean().default(false),
  currency,
  preferences: z.array(z.object({
    jobPostingId: int,
    preferenceOrder: z.coerce.number().int().positive().optional(),
    outcome: z.string().trim().max(50).nullish(),
  })).min(1).max(20),
});

intakeRouter.post('/applications', h(async (req, res) => {
  const body = parse(applicationBody, req.body);
  if (body.noPassport && body.usedPassportId !== null)
    throw new HttpError(400, 'Choose either a passport or No passport, not both.', { usedPassportId: 'Contradictory selection.' });
  const candidate = await prisma.candidate.findUnique({ where: { id: body.candidateId }, select: { id: true } });
  if (!candidate) throw new HttpError(404, 'Candidate not found.');
  const postingIds = [...new Set(body.preferences.map((item) => item.jobPostingId))];
  if (body.sourceType === 'REFERRED' && !body.referralPartnerId) throw new HttpError(400, 'Select a referral partner for a referred application.');
  if (body.usedPassportId) {
    const passport = await prisma.candidatePassport.findFirst({ where: { id: body.usedPassportId, candidateId: body.candidateId }, select: { id: true } });
    if (!passport) throw new HttpError(400, 'Passport does not belong to this candidate.', { usedPassportId: 'Invalid.' });
  }
  const passportId = body.noPassport
    ? null
    : body.usedPassportId ?? (await prisma.candidatePassport.findFirst({ where: { candidateId: body.candidateId, isCurrent: true }, select: { id: true } }))?.id ?? null;
  const application = await prisma.$transaction(async (tx) => {
    const availablePostings = await tx.jobPosting.findMany({
      where: { id: { in: postingIds }, ...availablePostingWhere() },
      select: { id: true, vacancies: true, _count: { select: { selectedApplications: true } } },
    });
    const availableIds = new Set(availablePostings.filter((posting) => posting.vacancies > posting._count.selectedApplications).map((posting) => posting.id));
    const unavailableIds = postingIds.filter((postingId) => !availableIds.has(postingId));
    if (unavailableIds.length) throw new HttpError(400, 'One or more selected job postings are not available.', {
      preferences: `Unavailable job posting IDs: ${unavailableIds.join(', ')}.`,
    });
    const row = await tx.application.create({ data: {
      candidateId: body.candidateId,
      referralPartnerId: body.referralPartnerId,
      usedPassportId: passportId,
      applicationCode: code('APP'),
      sourceType: body.sourceType,
      status: passportId ? 'ACTIVE' : 'ON_HOLD',
      holdReason: passportId ? null : 'No passport on file',
      currency: body.currency,
    } });
    await tx.applicationJobPreference.createMany({ data: body.preferences.map((item, index) => ({
      applicationId: row.id,
      jobPostingId: item.jobPostingId,
      preferenceOrder: item.preferenceOrder ?? index + 1,
      outcome: item.outcome ?? null,
    })) });
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'APPLICATION_CREATED', 'application', application.id);
  res.status(201).json({ data: serialize(application) });
}));

intakeRouter.get('/applications/:id', h(async (req, res) => {
  const ceoOnly = req.auth!.user.role === 'CEO';
  const row = await prisma.application.findUnique({ where: { id: idOf(req.params.id) }, include: {
    candidate: true,
    usedPassport: { select: { id: true, issueDate: true, expiryDate: true, isCurrent: true, storedFile: { select: { id: true, originalFileName: true, mimeType: true, fileSize: true } } } },
    selectedJobPosting: { include: { jobTitle: true, demand: { include: { link: { include: { company: true, agency: true } } } } } },
    priceVersion: { include: { components: true } },
    preferences: { include: { jobPosting: { include: {
      jobTitle: true,
      demand: { include: { link: { include: { company: true, agency: true } } } },
    } } } },
    priceComponents: true,
    documents: { include: { storedFile: { select: { id: true, originalFileName: true, mimeType: true, fileSize: true } } }, orderBy: { uploadedAt: 'desc' } },
    documentUses: { include: { candidateDocument: { include: { storedFile: { select: { id: true, originalFileName: true, mimeType: true, fileSize: true } } } } } },
    timelineEvents: { orderBy: { occurredAt: 'desc' } },
    interviews: true,
    deployment: true,
    paymentPlan: { include: { installments: { include: { allocations: true } } } },
    payments: { include: { allocations: true } },
    additionalCharges: { select: { id: true, applicationId: true, description: true, amount: true, currency: true, status: true, chargedAt: true, allocations: { select: { id: true, amount: true } } }, orderBy: { chargedAt: 'desc' } },
    ...(ceoOnly ? { settlement: { include: { lines: true, refunds: true } }, commission: { include: { payments: true } } } : {}),
  } });
  if (!row) throw new HttpError(404, 'Application not found.');
  res.json({ data: serialize(row) });
}));

intakeRouter.post('/applications/:id/select-posting', h(async (req, res) => {
  const { jobPostingId } = parse(z.object({ jobPostingId: int }), req.body);
  const applicationId = idOf(req.params.id);
  await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({ where: { id: applicationId }, include: { preferences: true } });
    if (!application) throw new HttpError(404, 'Application not found.');
    if (application.selectedJobPostingId) throw new HttpError(409, 'A posting is already selected.');
    if (!application.preferences.some((item) => item.jobPostingId === jobPostingId))
      throw new HttpError(400, 'Choose one of the recorded job preferences.', { jobPostingId: 'Not a preference.' });
    const price = await resolvePostingPrice(tx, jobPostingId);
    await tx.application.update({ where: { id: applicationId }, data: {
      selectedJobPostingId: jobPostingId,
      priceVersionId: price.price.id,
      currency: price.currency,
      agreedBaseAmount: price.total,
      agreedTotalSnapshot: price.total,
    } });
    if (price.components.length) await tx.applicationPriceComponent.createMany({ data: price.components.map((item) => ({
      applicationId, componentName: item.name, amount: item.amount, currency: price.currency,
    })) });
    await tx.applicationTimelineEvent.create({ data: {
      applicationId, performedById: actorId(req), eventType: 'POSTING_SELECTED', title: 'Job posting selected',
    } });
  });
  await A(req, 'APPLICATION_POSTING_SELECTED', 'application', applicationId);
  res.json({ data: { ok: true } });
}));

intakeRouter.patch('/applications/:id/status', h(async (req, res) => {
  const body = parse(z.object({
    status: z.string().trim().min(2).max(50),
    reason: z.string().trim().min(3).max(1000),
    holdReason: z.string().trim().max(1000).nullish(),
    closedAt: z.preprocess((value) => value || null, timestamp.nullable()),
  }), req.body);
  const applicationId = idOf(req.params.id);
  const application = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new HttpError(404, 'Application not found.');
  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.application.update({ where: { id: applicationId }, data: {
      status: body.status,
      holdReason: body.status === 'ON_HOLD' ? body.holdReason ?? body.reason : null,
      closedAt: body.closedAt ? new Date(body.closedAt) : null,
    } });
    await tx.applicationTimelineEvent.create({ data: {
      applicationId, performedById: actorId(req), eventType: 'STATUS_CHANGED', title: 'Status changed',
      description: body.reason, fromStatus: application.status, toStatus: body.status,
    } });
    return updated;
  });
  await A(req, 'APPLICATION_STATUS_CHANGED', 'application', applicationId, { status: body.status });
  res.json({ data: serialize(row) });
}));

const documentBody = z.object({
  storedFileId: int,
  documentType: z.string().trim().min(2).max(50),
  documentNumber: z.string().trim().max(100).nullish(),
  issueDate: z.preprocess((value) => value || null, date.nullable()),
  expiryDate: z.preprocess((value) => value || null, date.nullable()),
  verificationStatus: z.string().trim().max(30).default('PENDING'),
});

intakeRouter.post('/applications/:id/documents', h(async (req, res) => {
  const body = parse(documentBody, req.body);
  const applicationId = idOf(req.params.id);
  const document = await prisma.$transaction(async (tx) => {
    const latest = await tx.applicationDocument.aggregate({ where: { applicationId, documentType: body.documentType }, _max: { versionNumber: true } });
    await tx.applicationDocument.updateMany({ where: { applicationId, documentType: body.documentType, isCurrent: true }, data: { isCurrent: false } });
    return tx.applicationDocument.create({ data: {
      applicationId,
      storedFileId: body.storedFileId,
      documentType: body.documentType,
      documentNumber: body.documentNumber ?? null,
      issueDate: body.issueDate ? toDateOnly(body.issueDate) : null,
      expiryDate: body.expiryDate ? toDateOnly(body.expiryDate) : null,
      verificationStatus: body.verificationStatus,
      versionNumber: (latest._max.versionNumber ?? 0) + 1,
      isCurrent: true,
    } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'APPLICATION_DOCUMENT_ADDED', 'application', applicationId);
  res.status(201).json({ data: serialize(document) });
}));

intakeRouter.post('/applications/:id/candidate-documents', h(async (req, res) => {
  const body = parse(z.object({ candidateDocumentId: int, purpose: z.string().trim().max(200).nullish() }), req.body);
  const application = await prisma.application.findUnique({ where: { id: idOf(req.params.id) }, select: { id: true, candidateId: true } });
  if (!application) throw new HttpError(404, 'Application not found.');
  const document = await prisma.candidateDocument.findUnique({ where: { id: body.candidateDocumentId }, select: { candidateId: true } });
  if (!document || document.candidateId !== application.candidateId)
    throw new HttpError(400, 'Document does not belong to this candidate.', { candidateDocumentId: 'Invalid.' });
  const row = await prisma.applicationCandidateDocument.create({ data: {
    applicationId: application.id,
    candidateDocumentId: body.candidateDocumentId,
    candidateId: application.candidateId,
    purpose: body.purpose ?? null,
  } });
  res.status(201).json({ data: serialize(row) });
}));

intakeRouter.post('/applications/:id/interviews', h(async (req, res) => {
  const body = parse(z.object({
    jobPostingId: z.preprocess((value) => value || null, int.nullable()),
    roundType: z.string().trim().min(2).max(50),
    scheduledAt: z.preprocess((value) => value || null, timestamp.nullable()),
    result: z.string().trim().max(100).nullish(),
    notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const applicationId = idOf(req.params.id);
  const interview = await prisma.$transaction(async (tx) => {
    const row = await tx.applicationInterview.create({ data: {
      applicationId, jobPostingId: body.jobPostingId, roundType: body.roundType,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      result: body.result ?? null, notes: body.notes ?? null, recordedById: actorId(req),
    } });
    await tx.applicationTimelineEvent.create({ data: { applicationId, performedById: actorId(req), eventType: 'INTERVIEW_SCHEDULED', title: body.roundType } });
    return row;
  });
  res.status(201).json({ data: serialize(interview) });
}));

intakeRouter.patch('/interviews/:id', h(async (req, res) => {
  const body = parse(z.object({
    completedAt: z.preprocess((value) => value || null, timestamp.nullable()),
    result: z.string().trim().max(100).nullish(),
    notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const interview = await prisma.applicationInterview.update({ where: { id: idOf(req.params.id) }, data: {
    completedAt: body.completedAt ? new Date(body.completedAt) : null,
    result: body.result ?? null,
    notes: body.notes ?? null,
  } });
  res.json({ data: serialize(interview) });
}));

const deploymentBody = z.object({
  status: z.string().trim().min(2).max(50),
  sentToCompanyAt: z.preprocess((value) => value || null, timestamp.nullable()),
  sentTo: z.string().trim().max(200).nullish(),
  departedNepalAt: z.preprocess((value) => value || null, timestamp.nullable()),
  flightReference: z.string().trim().max(100).nullish(),
  arrivedAt: z.preprocess((value) => value || null, timestamp.nullable()),
  joinedCompanyAt: z.preprocess((value) => value || null, timestamp.nullable()),
  notes: z.string().trim().max(1000).nullish(),
});

intakeRouter.put('/applications/:id/deployment', h(async (req, res) => {
  const body = parse(deploymentBody, req.body);
  const applicationId = idOf(req.params.id);
  const data = {
    status: body.status,
    sentToCompanyAt: body.sentToCompanyAt ? new Date(body.sentToCompanyAt) : null,
    sentTo: body.sentTo ?? null,
    departedNepalAt: body.departedNepalAt ? new Date(body.departedNepalAt) : null,
    flightReference: body.flightReference ?? null,
    arrivedAt: body.arrivedAt ? new Date(body.arrivedAt) : null,
    joinedCompanyAt: body.joinedCompanyAt ? new Date(body.joinedCompanyAt) : null,
    notes: body.notes ?? null,
    updatedById: actorId(req),
  };
  const deployment = await prisma.$transaction(async (tx) => {
    const row = await tx.applicationDeployment.upsert({ where: { applicationId }, create: { applicationId, ...data }, update: data });
    await tx.applicationTimelineEvent.create({ data: { applicationId, performedById: actorId(req), eventType: 'DEPLOYMENT_UPDATED', title: body.status } });
    return row;
  });
  await A(req, 'DEPLOYMENT_UPDATED', 'application', applicationId, { status: body.status });
  res.json({ data: serialize(deployment) });
}));
