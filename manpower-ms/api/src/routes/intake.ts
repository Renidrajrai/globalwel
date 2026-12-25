import { profilePhoto } from '../lib/profilePhoto';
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
  passportNumberProblem, passportStatus,
} from '../lib/passport';
import { availablePostingWhere, resolvePostingPrice } from '../lib/catalogueRules';
import { CLOSED_APPLICATION_STATUSES, openPostingsForCandidate } from '../lib/applicationRules';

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
      issueDate: toDateOnly(body.issueDate),
      expiryDate: toDateOnly(body.expiryDate),
      isCurrent: true,
    } });
  });
  const held = await prisma.application.findMany({ where: { candidateId, status: 'ON_HOLD' }, select: { id: true, applicationCode: true } });
  await A(req, 'PASSPORT_ADDED', 'candidate', candidateId);
  res.status(201).json({ data: { id: passport.id, heldApplications: held } });
}));

const passportEdit = passportInput.pick({ issueDate: true, expiryDate: true, storedFileId: true, passportNumber: true })
  .partial({ storedFileId: true, passportNumber: true });

intakeRouter.patch('/candidates/:id/passports/:passportId', h(async (req, res) => {
  const candidateId = idOf(req.params.id);
  const id = idOf(req.params.passportId);
  const body = parse(passportEdit, req.body);
  const passport = await prisma.candidatePassport.findUnique({
    where: { id_candidateId: { id, candidateId } },
    select: { candidate: { select: { dateOfBirth: true } } },
  });
  if (!passport) throw new HttpError(404, 'Passport not found.');
  const dates = passportDateProblems({
    dob: passport.candidate.dateOfBirth?.toISOString().slice(0, 10), issue: body.issueDate, expiry: body.expiryDate,
  });
  if (Object.keys(dates).length) throw new HttpError(400, 'Passport dates are invalid.', dates);
  if (body.passportNumber) {
    if (req.auth!.user.role !== 'CEO') throw new HttpError(403, 'Only the CEO can edit a passport number.');
    const problem = passportNumberProblem(body.passportNumber, 'NP');
    if (problem) throw new HttpError(400, problem, { passportNumber: problem });
  }
  if (body.storedFileId && req.auth!.user.role !== 'CEO') {
    const upload = await prisma.storedFile.findFirst({
      where: { id: body.storedFileId, uploadedById: actorId(req) }, select: { id: true },
    });
    if (!upload) throw new HttpError(403, 'Upload a replacement passport scan.');
  }
  await prisma.candidatePassport.update({
    where: { id_candidateId: { id, candidateId } },
    data: {
      issueDate: toDateOnly(body.issueDate), expiryDate: toDateOnly(body.expiryDate),
      storedFileId: body.storedFileId,
      ...(body.passportNumber ? {
        passportNumberCipher: encryptPassport(body.passportNumber),
        passportLookupHash: passportHmac(body.passportNumber),
      } : {}),
    },
  });
  await A(req, 'PASSPORT_UPDATED', 'candidate', candidateId, { passportId: id });
  res.json({ data: { id } });
}));

intakeRouter.get('/candidates/:id/passports', h(async (req, res) => {
  const rows = await prisma.candidatePassport.findMany({
    where: { candidateId: idOf(req.params.id) }, orderBy: { expiryDate: 'desc' },
    select: { id: true, storedFileId: true, issueDate: true, expiryDate: true, isCurrent: true, passportNumberCipher: true },
  });
  const data = rows.map((row) => ({
    id: row.id,
    storedFileId: row.storedFileId,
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
  passportRenewalHold: z.boolean().default(false),
  currency,
  preferences: z.array(z.object({
    jobPostingId: int,
    preferenceOrder: z.coerce.number().int().positive().optional(),
  })).min(1).max(3),
});

const HOLD_NO_PASSPORT = 'No passport on file';
const HOLD_RENEWAL = 'Passport renewal required';

const postingLabelSelect = {
  id: true,
  jobTitle: { select: { name: true } },
  demand: { select: { demandReference: true, link: { select: { company: { select: { name: true } } } } } },
} satisfies Prisma.JobPostingSelect;

type LabelledPosting = Prisma.JobPostingGetPayload<{ select: typeof postingLabelSelect }>;
const postingLabel = (posting: LabelledPosting | undefined, id: number) => posting
  ? `${posting.jobTitle.name} at ${posting.demand.link.company.name} (${posting.demand.demandReference})`
  : `Job posting ${id}`;

async function labelledOpenPostings(db: Prisma.TransactionClient | typeof prisma, candidateId: number, postingIds?: number[]) {
  const open = await openPostingsForCandidate(db, candidateId, postingIds);
  if (!open.length) return [];
  const postings = await db.jobPosting.findMany({ where: { id: { in: open.map((item) => item.jobPostingId) } }, select: postingLabelSelect });
  return open.map((item) => ({ ...item, label: postingLabel(postings.find((posting) => posting.id === item.jobPostingId), item.jobPostingId) }));
}

/** Decide which passport the new application uses and why it is held when there is none (GW-REV-018 WP2). */
async function resolveApplicationPassport(tx: Prisma.TransactionClient, body: z.infer<typeof applicationBody>) {
  const passports = await tx.candidatePassport.findMany({
    where: { candidateId: body.candidateId }, select: { id: true, expiryDate: true, isCurrent: true },
  });
  const usable = passports.filter((item) => passportStatus(item.expiryDate, item.isCurrent) === 'CURRENT');
  if (body.usedPassportId) {
    const passport = passports.find((item) => item.id === body.usedPassportId);
    if (!passport) throw new HttpError(400, 'Passport does not belong to this candidate.', { usedPassportId: 'Invalid.' });
    const status = passportStatus(passport.expiryDate, passport.isCurrent);
    if (status !== 'CURRENT') throw new HttpError(400, status === 'EXPIRED'
      ? 'This passport has expired. Choose the current passport or add the renewed one.'
      : 'This is an older passport. Choose the current passport or add the renewed one.', { usedPassportId: 'Not a current valid passport.' });
    return { passportId: passport.id, holdReason: null };
  }
  if (body.noPassport) {
    if (passports.length) throw new HttpError(400, 'This applicant already has passport records, so No passport cannot be used. Choose the current passport or confirm the passport renewal hold.', { noPassport: 'Passport records exist.' });
    return { passportId: null, holdReason: HOLD_NO_PASSPORT };
  }
  if (body.passportRenewalHold) {
    if (!passports.length) throw new HttpError(400, 'This applicant has no passport records. Choose No passport instead.', { passportRenewalHold: 'No passport records.' });
    if (usable.length) throw new HttpError(400, 'This applicant has a current valid passport. Choose it instead of placing the application on hold.', { passportRenewalHold: 'A current passport exists.' });
    return { passportId: null, holdReason: HOLD_RENEWAL };
  }
  if (usable.length) return { passportId: usable[0].id, holdReason: null };
  throw new HttpError(400, passports.length
    ? 'This applicant has no current valid passport. Confirm the passport renewal hold or add the renewed passport.'
    : 'This applicant has no passport on file. Confirm No passport to place the application on hold.', { usedPassportId: 'No current valid passport.' });
}

intakeRouter.post('/applications', h(async (req, res) => {
  const body = parse(applicationBody, req.body);
  if ([body.noPassport, body.passportRenewalHold, body.usedPassportId !== null].filter(Boolean).length > 1)
    throw new HttpError(400, 'Choose a passport, No passport, or the renewal hold. Only one can be used.', { usedPassportId: 'Contradictory selection.' });
  if (body.sourceType === 'REFERRED' && !body.referralPartnerId) throw new HttpError(400, 'Select a referral partner for a referred application.', { referralPartnerId: 'Required.' });
  const postingIds = [...new Set(body.preferences.map((item) => item.jobPostingId))];
  if (postingIds.length !== body.preferences.length) throw new HttpError(400, 'Each job can be chosen only once.', { preferences: 'Duplicate job choice.' });

  const create = () => prisma.$transaction(async (tx) => {
    // Serialise applications for one candidate so two identical requests cannot both pass the duplicate check.
    const locked = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM candidate WHERE id = ${body.candidateId} FOR UPDATE`;
    if (!locked.length) throw new HttpError(404, 'Candidate not found.');
    const duplicates = await labelledOpenPostings(tx, body.candidateId, postingIds);
    if (duplicates.length) {
      const summary = duplicates.map((item) => `${item.label}: ${item.applications.map((app) => app.applicationCode).join(', ')}`).join('; ');
      throw new HttpError(409, `This applicant already has an open application for the same job. Review it before creating another. ${summary}.`,
        { preferences: 'Already applied.' }, { openPostings: duplicates });
    }
    const { passportId, holdReason } = await resolveApplicationPassport(tx, body);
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
      holdReason,
      currency: body.currency,
    } });
    await tx.applicationJobPreference.createMany({ data: body.preferences.map((item, index) => ({
      applicationId: row.id,
      jobPostingId: item.jobPostingId,
      preferenceOrder: item.preferenceOrder ?? index + 1,
      outcome: null,
    })) });
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  let application: Awaited<ReturnType<typeof create>> | undefined;
  for (let attempt = 1; !application; attempt += 1) {
    try {
      application = await create();
    } catch (error) {
      // A retry re-reads committed data, so a losing concurrent request reports the real duplicate.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')) throw error;
      if (attempt >= 3) throw new HttpError(409, 'Another change to this applicant was saved at the same time. Reload the page and try again.');
    }
  }
  await A(req, 'APPLICATION_CREATED', 'application', application.id, { status: application.status, holdReason: application.holdReason });
  res.status(201).json({ data: serialize(application) });
}));

intakeRouter.get('/candidates/:id/open-postings', h(async (req, res) => {
  const candidateId = idOf(req.params.id);
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId }, select: { id: true } });
  if (!candidate) throw new HttpError(404, 'Candidate not found.');
  const openPostings = await labelledOpenPostings(prisma, candidateId);
  res.json({ data: { blockedPostingIds: openPostings.map((item) => item.jobPostingId), openPostings } });
}));

intakeRouter.get('/applications/:id', h(async (req, res) => {
  const ceoOnly = req.auth!.user.role === 'CEO';
  const row = await prisma.application.findUnique({ where: { id: idOf(req.params.id) }, include: {
    candidate: { include: profilePhoto },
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
    additionalCharges: { select: { id: true, applicationId: true, description: true, amount: true, currency: true, status: true, chargedAt: true, ...(ceoOnly ? { companyExpenseId: true } : {}), allocations: { select: { id: true, amount: true } } }, orderBy: { chargedAt: 'desc' } },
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
    const claimed = await tx.application.updateMany({ where: { id: applicationId, selectedJobPostingId: null }, data: {
      selectedJobPostingId: jobPostingId,
      priceVersionId: price.price.id,
      currency: price.currency,
      agreedBaseAmount: price.total,
      agreedTotalSnapshot: price.total,
    } });
    if (!claimed.count) throw new HttpError(409, 'A posting is already selected.');
    for (const preference of application.preferences) {
      await tx.applicationJobPreference.update({
        where: { applicationId_jobPostingId: { applicationId, jobPostingId: preference.jobPostingId } },
        data: { outcome: preference.jobPostingId === jobPostingId ? 'SELECTED' : 'NOT_SELECTED' },
      });
    }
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

intakeRouter.patch('/applications/:id/passport', h(async (req, res) => {
  const { passportId } = parse(z.object({ passportId: int }), req.body);
  const applicationId = idOf(req.params.id);
  await prisma.$transaction(async tx => {
    const application = await tx.application.findUnique({
      where: { id: applicationId },
      select: { candidateId: true, usedPassportId: true, closedAt: true, status: true },
    });
    if (!application) throw new HttpError(404, 'Application not found. Return to Applications and search again.');
    if (application.closedAt || (CLOSED_APPLICATION_STATUSES as readonly string[]).includes(application.status)) {
      throw new HttpError(409, 'This application is closed. Open the applicant record to view their passports.');
    }
    const passport = await tx.candidatePassport.findFirst({
      where: { id: passportId, candidateId: application.candidateId },
      select: { id: true, expiryDate: true, isCurrent: true },
    });
    if (!passport) throw new HttpError(400, 'Choose a passport from this applicant’s record.');
    if (application.usedPassportId === passport.id) return;
    if (passportStatus(passport.expiryDate, passport.isCurrent) !== 'CURRENT')
      throw new HttpError(400, 'Choose the applicant’s current valid passport. Expired and older passports stay in the passport history.', { passportId: 'Not a current valid passport.' });
    await tx.application.update({ where: { id: applicationId }, data: { usedPassportId: passport.id } });
    await tx.auditLog.create({ data: {
      userId: actorId(req), action: 'APPLICATION_PASSPORT_CHANGED', entityType: 'application',
      entityId: String(applicationId), beforeData: { passportId: application.usedPassportId },
      afterData: { passportId: passport.id },
    } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  res.json({ data: { usedPassportId: passportId } });
}));

intakeRouter.patch('/applications/:id/status', h(async (req, res) => {
  const applicationId = idOf(req.params.id);
  const parsed = z.object({
    status: z.enum(['ACTIVE', 'ON_HOLD', 'STOPPED_PENDING_SETTLEMENT', 'CLOSED_SUCCESSFULLY', 'CLOSED_UNSUCCESSFULLY']),
    reason: z.string().trim().min(3).max(1000),
    holdReason: z.string().trim().max(1000).nullish(),
    unpaidApproval: z.string().trim().max(1000).optional(),
    noRefundReason: z.string().trim().max(1000).optional(),
  }).safeParse(req.body);
  const status = parsed.success ? parsed.data.status : null;
  await A(req, 'APPLICATION_STATUS_ATTEMPT', 'application', applicationId, { status });

  try {
    if (!parsed.success) throw new HttpError(400, 'Choose a status and give a reason of at least three characters.');
    const body = parsed.data;
    const closing = body.status === 'CLOSED_SUCCESSFULLY' || body.status === 'CLOSED_UNSUCCESSFULLY';
    if (closing && req.auth!.user.role !== 'CEO') throw new HttpError(403, 'Only the CEO can close an application. Ask the CEO to review it.');
    const row = await prisma.$transaction(async (tx) => {
      const application = await tx.application.findUnique({
        where: { id: applicationId },
        include: {
          deployment: true,
          paymentPlan: { include: { installments: { include: { allocations: true } } } },
          settlement: { include: { refunds: true } },
          payments: { select: { id: true }, take: 1 },
        },
      });
      if (!application) throw new HttpError(404, 'Application not found. Return to Applications and search again.');
      if (application.closedAt || application.status === 'CLOSED_SUCCESSFULLY' || application.status === 'CLOSED_UNSUCCESSFULLY') {
        throw new HttpError(409, 'This application is closed. Open its activity record to see why.');
      }
      if (closing) {
        const missing: string[] = [];
        const settlement = application.settlement;
        const refunded = (settlement?.refunds ?? []).reduce((total, item) => total.plus(item.amountRefunded), new Prisma.Decimal(0));
        if (settlement && (settlement.status !== 'APPROVED' || refunded.lt(settlement.refundDue))) {
          missing.push('Approve the refund calculation and pay any amount still due.');
        }
        if (body.status === 'CLOSED_SUCCESSFULLY') {
          if (!application.deployment?.departedNepalAt) missing.push('Add the date the person left Nepal.');
          const unpaid = application.paymentPlan?.installments.some(part =>
            part.allocations.reduce((total, item) => total.plus(item.amount), new Prisma.Decimal(0)).lt(part.amountDue));
          if (unpaid && !body.unpaidApproval) missing.push('Record the unpaid amount or enter why the CEO approves closing without it.');
        } else if (!settlement) {
          if (application.payments.length) missing.push('Calculate and approve the refund first.');
          else if (!body.noRefundReason) missing.push('Enter why no refund is due, or approve a refund calculation.');
        }
        if (missing.length) throw new HttpError(409, 'Cannot close yet. ' + missing.join(' '));
      }
      const updated = await tx.application.update({ where: { id: applicationId }, data: {
        status: body.status,
        holdReason: body.status === 'ON_HOLD' ? body.holdReason || body.reason : null,
        closedAt: closing ? new Date() : null,
      } });
      const detail = { status: body.status, reason: body.reason, ...(closing && body.status === 'CLOSED_SUCCESSFULLY' && body.unpaidApproval ? { unpaidApproval: body.unpaidApproval } : {}), ...(body.status === 'CLOSED_UNSUCCESSFULLY' && body.noRefundReason ? { noRefundReason: body.noRefundReason } : {}) };
      await tx.applicationTimelineEvent.create({ data: {
        applicationId, performedById: actorId(req), eventType: 'STATUS_CHANGED', title: 'Status changed',
        description: body.reason, fromStatus: application.status, toStatus: body.status,
      } });
      await tx.auditLog.create({ data: {
        userId: actorId(req), action: 'APPLICATION_STATUS_CHANGED', entityType: 'application',
        entityId: String(applicationId), afterData: detail,
      } });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    res.json({ data: serialize(row) });
  } catch (error) {
    await A(req, 'APPLICATION_STATUS_REJECTED', 'application', applicationId, { status, reason: error instanceof HttpError ? error.message : 'Status update failed.' });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new HttpError(409, 'This application changed while you were saving. Reload the page and try again.');
    }
    throw error;
  }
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

const interviewTimestamp = z.iso.datetime({ offset: true });
const interviewResult = z.string().trim().max(100).transform((value) => value || null).nullish();
const interviewQuery = z.string().trim().max(200).default('');
const applicantSelect = { id: true, candidateCode: true, firstName: true, lastName: true, phone: true } satisfies Prisma.CandidateSelect;
const interviewPostingSelect = {
  id: true,
  jobTitle: { select: { name: true } },
  demand: {
    select: {
      demandReference: true,
      link: { select: { company: { select: { name: true } }, agency: { select: { name: true } } } },
    },
  },
} satisfies Prisma.JobPostingSelect;

function applicantSearch(term: string): Prisma.ApplicationWhereInput {
  const contains = (value: string) => ({ contains: value, mode: Prisma.QueryMode.insensitive });
  return {
    OR: [
      { applicationCode: contains(term) },
      { candidate: { candidateCode: contains(term) } },
      { candidate: { phone: contains(term) } },
      { candidate: { AND: term.split(/\s+/).map((part) => ({
        OR: [{ firstName: contains(part) }, { lastName: contains(part) }],
      })) } },
    ],
  };
}

intakeRouter.get('/interviews', h(async (req, res) => {
  const { from, to, q, page, pageSize } = parse(z.object({
    from: interviewTimestamp,
    to: interviewTimestamp,
    q: interviewQuery,
    page: int.max(100000).default(1),
    pageSize: int.max(200).default(200),
  }), req.query);
  const start = new Date(from);
  const end = new Date(to);
  if (start >= end) throw new HttpError(400, 'The end date must be after the start date.', { to: 'Invalid date range.' });

  const where: Prisma.ApplicationInterviewWhereInput = { scheduledAt: { gte: start, lt: end } };
  if (q) {
    const term = { contains: q, mode: Prisma.QueryMode.insensitive };
    where.OR = [
      { application: applicantSearch(q) },
      { jobPosting: { jobTitle: { name: term } } },
      { jobPosting: { demand: { link: { company: { name: term } } } } },
      { jobPosting: { demand: { link: { agency: { name: term } } } } },
    ];
  }

  const [rows, total] = await prisma.$transaction([
    prisma.applicationInterview.findMany({
      where,
      select: {
        id: true, applicationId: true, jobPostingId: true, roundType: true,
        scheduledAt: true, completedAt: true, result: true, notes: true,
        application: { select: { id: true, applicationCode: true, candidate: { select: applicantSelect } } },
        jobPosting: { select: interviewPostingSelect },
      },
      orderBy: [{ scheduledAt: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.applicationInterview.count({ where }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  res.json({ data: serialize(rows), total, page, pageSize });
}));

const interviewPage = z.object({
  q: interviewQuery, page: int.max(100000).default(1), pageSize: int.max(200).default(50),
});

intakeRouter.get('/interview-demands', h(async (req, res) => {
  const { q, page, pageSize } = parse(interviewPage, req.query);
  const term = { contains: q, mode: Prisma.QueryMode.insensitive };
  const where: Prisma.DemandWhereInput = q ? { OR: [
    { demandReference: term }, { externalReference: term }, { link: { company: { name: term } } },
    { link: { agency: { name: term } } }, { jobPostings: { some: { jobTitle: { name: term } } } },
  ] } : {};
  const [data, total] = await prisma.$transaction([
    prisma.demand.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { id: 'desc' },
      select: { id: true, demandReference: true, externalReference: true, link: interviewPostingSelect.demand.select.link,
        jobPostings: { select: { jobTitle: { select: { name: true } } } } } }),
    prisma.demand.count({ where }),
  ]);
  res.json({ data, total });
}));

function eligibleApplications(jobPostingId: number): Prisma.ApplicationWhereInput {
  return { OR: [{ selectedJobPostingId: jobPostingId }, { preferences: { some: { jobPostingId } } }] };
}

async function checkDemandPosting(tx: Prisma.TransactionClient, demandId: number, jobPostingId: number) {
  const demand = await tx.demand.findUnique({ where: { id: demandId }, select: { jobPostings: { select: { id: true }, take: 2 } } });
  if (!demand) throw new HttpError(404, 'Demand not found.');
  if (demand.jobPostings.length !== 1) throw new HttpError(409, 'The Demand must have exactly one job posting.');
  if (demand.jobPostings[0].id !== jobPostingId) throw new HttpError(400, 'Posting does not belong to this Demand.');
}

intakeRouter.get('/interview-demands/:id/applicants', h(async (req, res) => {
  const { jobPostingId, q, page, pageSize } = parse(interviewPage.extend({ jobPostingId: int }), req.query);
  const where = { AND: [eligibleApplications(jobPostingId), q ? applicantSearch(q) : {}] };
  const result = await prisma.$transaction(async tx => {
    await checkDemandPosting(tx, idOf(req.params.id), jobPostingId);
    const rows = await tx.application.findMany({ where, orderBy: { id: 'asc' }, take: pageSize, skip: (page - 1) * pageSize,
      select: { id: true, applicationCode: true, status: true, candidate: { select: { ...applicantSelect,
        _count: { select: { passports: true } } } }, _count: { select: { interviews: { where: { jobPostingId } } } } } });
    return { total: await tx.application.count({ where }), data: rows.map(({ id, candidate, _count, ...rest }) => {
      const { _count: documents, ...identity } = candidate;
      return { applicationId: id, ...rest, candidate: identity, hasPassport: documents.passports > 0, previousInterviewCount: _count.interviews };
    }) };
  }, { isolationLevel: 'RepeatableRead' });
  res.json(result);
}));

intakeRouter.post('/interviews/bulk', h(async (req, res) => {
  const { demandId, jobPostingId, applicationIds, roundType, scheduledAt, notes } = parse(z.object({
    demandId: int, jobPostingId: int, applicationIds: z.array(int).min(1).refine(ids => new Set(ids).size === ids.length, 'Duplicate application.'),
    roundType: z.enum(['Employer interview', 'Technical interview', 'Final interview']),
    scheduledAt: interviewTimestamp, notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const performedById = actorId(req);
  const createdCount = await prisma.$transaction(async tx => {
    await checkDemandPosting(tx, demandId, jobPostingId);
    const count = await tx.application.count({ where: { id: { in: applicationIds }, ...eligibleApplications(jobPostingId) } });
    if (count !== applicationIds.length) throw new HttpError(400, 'One or more applications do not belong to this posting.');
    const startMs = Date.parse(scheduledAt);
    const created = await tx.applicationInterview.createMany({ data: applicationIds.map((applicationId, index) => ({
      applicationId, jobPostingId, recordedById: performedById, roundType, notes,
      scheduledAt: new Date(startMs + index * 20 * 60_000),
    })) });
    await tx.applicationTimelineEvent.createMany({ data: applicationIds.map(applicationId => ({
      applicationId, performedById, eventType: 'INTERVIEW_SCHEDULED', title: roundType,
    })) });
    return created.count;
  }, { isolationLevel: 'Serializable' });
  res.status(201).json({ success: true, createdCount });
}));

intakeRouter.post('/applications/:id/interviews', h(async (req, res) => {
  const body = parse(z.object({
    jobPostingId: int,
    roundType: z.string().trim().min(2).max(50),
    scheduledAt: interviewTimestamp,
    result: interviewResult,
    notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const applicationId = idOf(req.params.id);
  const performedById = actorId(req);
  const interview = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({
      where: { id: applicationId },
      select: { preferences: { where: { jobPostingId: body.jobPostingId }, select: { jobPostingId: true } } },
    });
    if (!application) throw new HttpError(404, 'Application not found.');
    if (!application.preferences.length)
      throw new HttpError(400, 'Choose one of the recorded job preferences.', { jobPostingId: 'Not a preference.' });

    const row = await tx.applicationInterview.create({ data: {
      applicationId, jobPostingId: body.jobPostingId, roundType: body.roundType,
      scheduledAt: new Date(body.scheduledAt),
      completedAt: body.result ? new Date() : null,
      result: body.result ?? null, notes: body.notes ?? null, recordedById: performedById,
    } });
    await tx.applicationTimelineEvent.create({ data: {
      applicationId, performedById, eventType: 'INTERVIEW_SCHEDULED', title: body.roundType,
    } });
    return row;
  });
  res.status(201).json({ data: serialize(interview) });
}));

intakeRouter.patch('/interviews/:id', h(async (req, res) => {
  const body = parse(z.object({
    scheduledAt: interviewTimestamp.nullable().optional(),
    completedAt: interviewTimestamp.nullable().optional(),
    result: interviewResult,
    notes: z.string().trim().max(1000).nullish(),
  }), req.body);
  const id = idOf(req.params.id);
  const performedById = actorId(req);
  const interview = await prisma.$transaction(async (tx) => {
    const current = await tx.applicationInterview.findUnique({ where: { id } });
    if (!current) throw new HttpError(404, 'Interview not found.');

    const data: Prisma.ApplicationInterviewUpdateManyMutationInput = {};
    if (body.scheduledAt !== undefined) data.scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.result !== undefined || body.completedAt !== undefined) {
      const completedAt = body.completedAt === undefined
        ? current.completedAt
        : body.completedAt && new Date(body.completedAt);
      // A completion date on its own is how the application workspace records a pending decision.
      const result = body.result === undefined
        ? current.result || (completedAt ? 'PENDING' : null)
        : body.result;
      data.result = result;
      data.completedAt = result ? completedAt ?? current.completedAt ?? new Date() : null;
    }

    if (!Object.keys(data).length) return current;
    const updated = await tx.applicationInterview.updateMany({
      where: { id, scheduledAt: current.scheduledAt, completedAt: current.completedAt, result: current.result, notes: current.notes },
      data,
    });
    if (!updated.count) throw new HttpError(409, 'This interview was updated. Reload it and try again.');
    const row = await tx.applicationInterview.findUniqueOrThrow({ where: { id } });
    const event = { applicationId: current.applicationId, performedById };
    if (current.scheduledAt?.getTime() !== row.scheduledAt?.getTime()) {
      await tx.applicationTimelineEvent.create({ data: {
        ...event, eventType: 'INTERVIEW_RESCHEDULED', title: 'Interview rescheduled',
        description: row.scheduledAt?.toISOString() ?? 'Schedule cleared',
      } });
    }
    if (current.result !== row.result || current.completedAt?.getTime() !== row.completedAt?.getTime()) {
      await tx.applicationTimelineEvent.create({ data: {
        ...event, eventType: 'INTERVIEW_RESULT_UPDATED', title: 'Interview outcome updated',
        description: row.result ?? 'Scheduled',
      } });
    }
    return row;
  });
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
