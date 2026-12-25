import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { A, h, idOf, parse, serialize } from '../lib/routeKit';
import { isRealDate, toDateOnly } from '../lib/dates';
import { availablePostingWhere, currentPriceWhere } from '../lib/catalogueRules';
import { nextDemandReference } from '../lib/demandReference';

export const catalogueRouter = Router();
const ROLES = ['CEO', 'STAFF'] as const;

const int = z.coerce.number().int().positive();
const date = z.string().refine(isRealDate, 'Enter a valid date.');
const money = z.coerce.number().nonnegative();
const currency = z.string().trim().length(3).transform((value) => value.toUpperCase());
export const priceInput = z.object({
  standardAmount: money,
  currency,
  effectiveFrom: date,
  effectiveTo: z.preprocess((value) => value || null, date.nullable()),
  notes: z.string().trim().max(1000).nullish(),
});

catalogueRouter.use(requireRole(...ROLES));

catalogueRouter.get('/options', h(async (_req, res) => {
  const [countries, agencies, companies, links, jobTitles] = await Promise.all([
    prisma.country.findMany({ where: { active: true }, select: { id: true, name: true, iso2: true, iso3: true }, orderBy: { name: 'asc' } }),
    prisma.overseasAgency.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true, countryId: true }, orderBy: { name: 'asc' } }),
    prisma.company.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true, countryId: true }, orderBy: { name: 'asc' } }),
    prisma.agencyCompanyLink.findMany({ where: { status: 'ACTIVE' }, select: { id: true, agencyId: true, companyId: true, startedAt: true }, orderBy: { startedAt: 'desc' } }),
    prisma.jobTitle.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  res.json({ data: { countries, agencies, companies, links, jobTitles } });
}));

const linkBody = z.object({
  agencyId: int,
  companyId: int,
  startedAt: date,
  endedAt: z.preprocess((value) => value || null, date.nullable()),
  status: z.string().trim().min(2).max(30).default('ACTIVE'),
  notes: z.string().trim().max(1000).nullish(),
});

catalogueRouter.post('/links', h(async (req, res) => {
  const body = parse(linkBody, req.body);
  const link = await prisma.$transaction(async (tx) => {
    if (body.status === 'ACTIVE' && await tx.agencyCompanyLink.findFirst({ where: { agencyId: body.agencyId, companyId: body.companyId, status: 'ACTIVE' } }))
      throw new HttpError(409, 'An active relationship already exists for this agency and company.');
    return tx.agencyCompanyLink.create({ data: {
      ...body, startedAt: toDateOnly(body.startedAt), endedAt: body.endedAt ? toDateOnly(body.endedAt) : null,
    }, include: { agency: true, company: true } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await A(req, 'AGENCY_COMPANY_LINK_CREATED', 'agency_company_link', link.id);
  res.status(201).json({ data: serialize(link) });
}));

const agencyCompanyCreateBody = z.object({
  agencyId: int,
  company: z.object({ countryId: int, name: z.string().trim().min(2).max(200), contactName: z.string().trim().max(200).nullish(), phone: z.string().trim().max(50).nullish(), email: z.string().trim().email().max(254).nullish().or(z.literal('')), address: z.string().trim().max(1000).nullish(), status: z.string().trim().min(2).max(30).default('ACTIVE') }),
  startedAt: date,
  endedAt: z.preprocess((value) => value || null, date.nullable()),
  status: z.string().trim().min(2).max(30).default('ACTIVE'),
  notes: z.string().trim().max(1000).nullish(),
});

catalogueRouter.post('/agencies/:id/companies', h(async (req, res) => {
  const agencyId = idOf(req.params.id);
  const body = parse(agencyCompanyCreateBody.omit({ agencyId: true }), req.body);
  const result = await prisma.$transaction(async (tx) => {
    const company = await tx.company.create({ data: { ...body.company, email: body.company.email || null, contactName: body.company.contactName || null, phone: body.company.phone || null, address: body.company.address || null } });
    const link = await tx.agencyCompanyLink.create({ data: {
      agencyId, companyId: company.id, startedAt: toDateOnly(body.startedAt), endedAt: body.endedAt ? toDateOnly(body.endedAt) : null, status: body.status, notes: body.notes ?? null,
    }, include: { agency: true, company: true } });
    return { company, link };
  });
  await A(req, 'COMPANY_CREATED_AND_LINKED_TO_AGENCY', 'agency_company_link', result.link.id);
  res.status(201).json({ data: serialize(result) });
}));

catalogueRouter.get('/links/history', h(async (req, res) => {
  const agencyId = req.query.agencyId ? Number(req.query.agencyId) : undefined;
  const companyId = req.query.companyId ? Number(req.query.companyId) : undefined;
  if ([agencyId, companyId].some((value) => value !== undefined && (!Number.isInteger(value) || value <= 0))) throw new HttpError(400, 'agencyId and companyId must be positive whole numbers.');
  const data = await prisma.agencyCompanyLink.findMany({
    where: { ...(agencyId ? { agencyId } : {}), ...(companyId ? { companyId } : {}) },
    orderBy: [{ agencyId: 'asc' }, { startedAt: 'desc' }],
    include: { agency: { include: { country: true } }, company: true, _count: { select: { demands: true } } },
  });
  res.json({ data: serialize(data) });
}));

catalogueRouter.patch('/links/:id', h(async (req, res) => {
  const body = parse(linkBody.partial(), req.body);
  const id = idOf(req.params.id);
  const current = await prisma.agencyCompanyLink.findUnique({ where: { id } });
  if (!current) throw new HttpError(404, 'Agency-company relationship not found.');
  const agencyId = body.agencyId ?? current.agencyId;
  const companyId = body.companyId ?? current.companyId;
  if ((body.status ?? current.status) === 'ACTIVE' && await prisma.agencyCompanyLink.findFirst({ where: { agencyId, companyId, status: 'ACTIVE', id: { not: id } } }))
    throw new HttpError(409, 'An active relationship already exists for this agency and company.');
  const link = await prisma.agencyCompanyLink.update({ where: { id }, data: {
    ...body,
    ...(body.startedAt ? { startedAt: toDateOnly(body.startedAt) } : {}),
    ...(body.endedAt ? { endedAt: toDateOnly(body.endedAt) } : {}),
  } });
  await A(req, 'AGENCY_COMPANY_LINK_UPDATED', 'agency_company_link', link.id);
  res.json({ data: serialize(link) });
}));

const postingInput = z.object({
  jobTitleId: int,
  destinationCountryId: z.preprocess((value) => value || null, int.nullable()),
  vacancies: z.coerce.number().int().min(0),
  salaryAmount: money,
  salaryCurrency: currency,
  requirements: z.string().trim().max(2000).nullish(),
  price: priceInput,
});

export const demandBody = z.object({
  linkId: int,
  demandReference: z.string().trim().min(3).max(50).optional(),
  externalReference: z.string().trim().max(100).nullish(),
  receivedAt: date,
  expiresAt: z.preprocess((value) => value || null, date.nullable()),
  status: z.string().trim().min(2).max(30).default('ACTIVE'),
  notes: z.string().trim().max(2000).nullish(),
  postings: z.array(postingInput).length(1, 'A demand must contain exactly one job posting.'),
});

catalogueRouter.post('/demands/with-postings', h(async (req, res) => {
  const body = parse(demandBody, req.body);
  const demand = await prisma.$transaction(async (tx) => {
    const link = await tx.agencyCompanyLink.findUnique({ where: { id: body.linkId } });
    if (!link || link.status !== 'ACTIVE') throw new HttpError(400, 'Choose an active agency-company link.', { linkId: 'Not available.' });
    if (body.expiresAt && body.expiresAt < body.receivedAt) throw new HttpError(400, 'Expiry cannot be before the received date.', { expiresAt: 'Invalid date.' });
    for (const [index, posting] of body.postings.entries()) {
      const [title, country] = await Promise.all([
        tx.jobTitle.findUnique({ where: { id: posting.jobTitleId } }),
        posting.destinationCountryId ? tx.country.findUnique({ where: { id: posting.destinationCountryId } }) : Promise.resolve(null),
      ]);
      if (!title?.active) throw new HttpError(400, 'A job title is inactive.', { [`postings.${index}.jobTitleId`]: 'Not available.' });
      if (posting.destinationCountryId && !country?.active)
        throw new HttpError(400, 'A destination country is inactive.', { [`postings.${index}.destinationCountryId`]: 'Not available.' });
    }

    const created = await tx.demand.create({ data: {
      agencyCompanyLinkId: body.linkId,
      demandReference: body.demandReference ?? nextDemandReference(),
      externalReference: body.externalReference ?? null,
      receivedAt: toDateOnly(body.receivedAt),
      expiresAt: body.expiresAt ? toDateOnly(body.expiresAt) : null,
      status: body.status,
      notes: body.notes ?? null,
    } });

    for (const posting of body.postings) {
      const row = await tx.jobPosting.create({ data: {
        demandId: created.id,
        jobTitleId: posting.jobTitleId,
        destinationCountryId: posting.destinationCountryId,
        vacancies: posting.vacancies,
        salaryAmount: posting.salaryAmount,
        salaryCurrency: posting.salaryCurrency,
        requirements: posting.requirements ?? null,
      } });
      const price = await tx.jobPriceVersion.create({ data: {
        jobPostingId: row.id,
        standardAmount: posting.price.standardAmount,
        currency: posting.price.currency,
        effectiveFrom: toDateOnly(posting.price.effectiveFrom),
        effectiveTo: posting.price.effectiveTo ? toDateOnly(posting.price.effectiveTo) : null,
        notes: posting.price.notes ?? null,
      } });
    }
    return created;
  });
  await A(req, 'DEMAND_CREATED_WITH_POSTINGS', 'demand', demand.id);
  res.status(201).json({ data: { id: demand.id, demandReference: demand.demandReference } });
}));

const postingDetail = {
  jobTitle: true, destinationCountry: true,
  priceVersions: { include: { components: true }, orderBy: { effectiveFrom: 'desc' } },
} satisfies Prisma.JobPostingInclude;

// Job order detail page: the demand, its company/agency link and postings with price history in one read.
catalogueRouter.get('/demands/:id', h(async (req, res) => {
  const data = await prisma.demand.findUnique({ where: { id: idOf(req.params.id) }, include: {
    link: { include: { company: true, agency: true } },
    jobPostings: { orderBy: { id: 'asc' }, include: postingDetail },
  } });
  if (!data) throw new HttpError(404, 'Demand not found.');
  res.json({ data: serialize(data) });
}));

catalogueRouter.get('/demands/:id/postings', h(async (req, res) => {
  const demandId = idOf(req.params.id);
  if (!(await prisma.demand.findUnique({ where: { id: demandId }, select: { id: true } })))
    throw new HttpError(404, 'Demand not found.');
  if (req.query.view === 'interview') {
    const data = await prisma.jobPosting.findMany({ where: { demandId }, select: { id: true, jobTitle: { select: { name: true } } } });
    return res.json({ data });
  }
  const data = await prisma.jobPosting.findMany({
    where: { demandId }, orderBy: { id: 'asc' }, include: postingDetail,
  });
  res.json({ data: serialize(data) });
}));

catalogueRouter.get('/postings/available', h(async (_req, res) => {
  const rows = await prisma.jobPosting.findMany({
    where: availablePostingWhere(), take: 500,
    include: {
      jobTitle: true,
      demand: { include: { link: { include: { agency: true, company: true } } } },
      destinationCountry: true,
      priceVersions: { where: currentPriceWhere(), orderBy: { effectiveFrom: 'desc' }, take: 1, include: { components: true } },
      _count: { select: { selectedApplications: true } },
    },
  });
  const data = rows.filter((row) => row.priceVersions.length).map((row) => ({
    id: row.id,
    label: `${row.jobTitle.name} · ${row.demand.link.company.name}`,
    vacancies: row.vacancies - row._count.selectedApplications,
    currency: row.priceVersions[0]!.currency,
    standardAmount: row.priceVersions[0]!.standardAmount.toString(),
  }));
  res.json({ data: serialize(data) });
}));

catalogueRouter.post('/postings/:id/price-versions', h(async (req, res) => {
  const body = parse(priceInput, req.body);
  const jobPostingId = idOf(req.params.id);
  if (!(await prisma.jobPosting.findUnique({ where: { id: jobPostingId }, select: { id: true } })))
    throw new HttpError(404, 'Job posting not found.');
  const price = await prisma.jobPriceVersion.create({ data: {
    jobPostingId,
    standardAmount: body.standardAmount,
    currency: body.currency,
    effectiveFrom: toDateOnly(body.effectiveFrom),
    effectiveTo: body.effectiveTo ? toDateOnly(body.effectiveTo) : null,
    notes: body.notes ?? null,
  } });
  await A(req, 'JOB_PRICE_VERSION_CREATED', 'job_price_version', price.id);
  res.status(201).json({ data: { id: price.id } });
}));

catalogueRouter.get('/postings/:id/price-versions', h(async (req, res) => {
  const data = await prisma.jobPriceVersion.findMany({
    where: { jobPostingId: idOf(req.params.id) },
    orderBy: { effectiveFrom: 'desc' },
    include: { components: true },
  });
  res.json({ data: serialize(data) });
}));
