import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import 'dotenv/config';
import { app } from '../src/app';
import { reportSheets } from '../src/routes/finance';
import { prisma } from '../src/db';
import { env } from '../src/config/env';
import { hashPassword } from '../src/lib/password';
import { encryptPassport, passportHmac } from '../src/lib/passport';

type AuthPayload = { role: string; csrfToken: string };
type HeaderBag = Record<string, string>;

async function run() {
  const server = app.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  const origin = 'http://localhost:5173';
  const password = randomUUID();
  const ceoEmail = `api-smoke-ceo-${randomUUID()}@example.invalid`;
  const staffEmail = `api-smoke-staff-${randomUUID()}@example.invalid`;
  const [ceo, staff] = await Promise.all([
    prisma.user.create({ data: { fullName: 'API Smoke CEO', email: ceoEmail, passwordHash: await hashPassword(password), role: 'CEO', status: 'ACTIVE' } }),
    prisma.user.create({ data: { fullName: 'API Smoke Staff', email: staffEmail, passwordHash: await hashPassword(password), role: 'STAFF', status: 'ACTIVE' } }),
  ]);
  const loginHeaders = { origin, 'content-type': 'application/json' };
  async function login(email: string, expectedRole: string): Promise<HeaderBag> {
    const response = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: loginHeaders,
      body: JSON.stringify({ email, password }),
    });
    assert.equal(response.status, 200, `${expectedRole} login`);
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie, `${expectedRole} session cookie`);
    const auth = (await response.json()) as AuthPayload;
    assert.equal(auth.role, expectedRole);
    return { origin, cookie, 'x-csrf-token': auth.csrfToken };
  }

  let profileId: number | undefined;
  let uploaded: { id: number } | null = null;
  let inactiveFixture: { agencyId: number; companyId: number; linkId: number; demandId: number; jobPostingId: number; candidateId: number } | null = null;
  let linkedCompanyFixture: { companyId: number; linkId: number } | null = null;
  const gwFixture = { candidateIds: [] as number[], demandIds: [] as number[], postingIds: [] as number[], priceVersionIds: [] as number[] };
  const finFixture = { templateIds: [] as number[], applicationIds: [] as number[], expenseIds: [] as number[], categoryIds: [] as number[] };
  let financeFixture: { agencyId: number; companyId: number; linkId: number; demandId: number; jobPostingId: number; priceVersionId: number; candidateId: number; applicationId: number } | null = null;

  try {
    assert.equal((await fetch(`${base}/api/health`)).status, 200, 'health endpoint');
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { origin } })).status, 401, 'unauthenticated /me');

    const headers = await login(ceoEmail, 'CEO');
    const staffHeaders = await login(staffEmail, 'STAFF');

    for (const endpoint of ['/api/auth/me', '/api/resource/countries?pageSize=1', '/api/catalogue/options', '/api/finance/overview', '/api/analytics/summary', '/api/analytics/application-performance', '/api/analytics/search?q=smoke']) {
      const response = await fetch(`${base}${endpoint}`, { headers });
      assert.equal(response.status, 200, `CEO GET ${endpoint}`);
    }

    assert.equal((await fetch(`${base}/api/resource/countries?pageSize=1`, { headers: staffHeaders })).status, 200, 'STAFF ordinary resource read');
    for (const resource of ["payment-plan-stages", "application-payment-plans", "installments", "candidate-payments", "refund-payments", "settlements", "company-expenses", "expense-categories", "partner-commissions", "audit-logs"]) {
      const response = await fetch(base + "/api/resource/" + resource + "?pageSize=1", { headers });
      assert.equal(response.status, 200, "Named list fields for " + resource);
    }
    const staffSummary = await (await fetch(`${base}/api/analytics/summary`, { headers: staffHeaders })).json() as { data: Record<string, unknown> };
    assert.ok(!('expenses' in staffSummary.data), 'STAFF dashboard summary omits CEO-only expense counts');
    for (const endpoint of [
      '/api/resource/company-expenses?pageSize=1',
      '/api/resource/settlements?pageSize=1',
      '/api/resource/settlement-lines?pageSize=1',
      '/api/resource/refund-payments?pageSize=1',
      '/api/resource/partner-commissions?pageSize=1',
      '/api/resource/commission-payments?pageSize=1',
      '/api/finance/overview',
      '/api/admin/users',
    ]) {
      const response = await fetch(`${base}${endpoint}`, { headers: staffHeaders });
      assert.equal(response.status, 403, `STAFF forbidden ${endpoint}`);
    }

    // GW-FIN-001 WP1: financial records change only through the dedicated /finance routes.
    const jsonPost = (url: string, body: unknown, h: HeaderBag, method = 'POST') => fetch(base + url, { method, headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    for (const resource of ['candidate-payments', 'settlements', 'settlement-lines', 'refund-payments', 'partner-commissions', 'commission-payments', 'company-expenses']) {
      for (const [who, h] of [['CEO', headers], ['STAFF', staffHeaders]] as const) {
        assert.equal((await jsonPost('/api/resource/' + resource, { currency: 'NPR' }, h)).status, 403, `${who} generic POST ${resource} is refused`);
        assert.equal((await jsonPost('/api/resource/' + resource + '/999999999', { currency: 'NPR' }, h, 'PATCH')).status, 403, `${who} generic PATCH ${resource} is refused`);
      }
    }
    assert.equal((await jsonPost('/api/resource/payment-plan-templates', { name: 'Staff template', currency: 'XTS' }, staffHeaders)).status, 403, 'STAFF cannot create payment plan templates');
    assert.equal((await jsonPost('/api/resource/payment-plan-stages', { paymentPlanTemplateId: 1, sequenceNumber: 1, milestoneName: 'x', percentage: 100 }, staffHeaders)).status, 403, 'STAFF cannot create payment plan stages');
    assert.equal((await jsonPost('/api/resource/payment-plan-stages/999999999', { percentage: 1 }, staffHeaders, 'PATCH')).status, 403, 'STAFF cannot change payment plan stages');
    assert.equal((await jsonPost('/api/resource/payment-plan-templates/999999999', { name: 'x' }, staffHeaders, 'PATCH')).status, 403, 'STAFF cannot change payment plan templates');
    assert.equal((await jsonPost('/api/finance/payment-plan-templates/999999999/activate', {}, staffHeaders)).status, 403, 'STAFF cannot activate payment plan templates');
    assert.equal((await jsonPost('/api/resource/payment-plan-templates', { name: 'Direct active', currency: 'XTS', status: 'ACTIVE' }, headers)).status, 400, 'generic route cannot activate a template');
    const templateResponse = await jsonPost('/api/resource/payment-plan-templates', { name: `Smoke plan ${randomUUID().slice(0, 8)}`, currency: 'XTS', minTotalAmount: 1, maxTotalAmount: 2 }, headers);
    assert.equal(templateResponse.status, 201, 'CEO creates a draft template');
    const template = ((await templateResponse.json()) as { data: { id: number; status: string } }).data;
    finFixture.templateIds.push(template.id);
    assert.equal(template.status, 'DRAFT', 'new templates start as drafts');
    assert.equal((await jsonPost('/api/resource/payment-plan-templates/' + template.id, { status: 'ACTIVE' }, headers, 'PATCH')).status, 400, 'generic PATCH cannot activate a template');
    const stageResponse = await jsonPost('/api/resource/payment-plan-stages', { paymentPlanTemplateId: template.id, sequenceNumber: 1, milestoneName: 'Smoke stage', percentage: 50 }, headers);
    assert.equal(stageResponse.status, 201, 'CEO adds a stage');
    const stage = ((await stageResponse.json()) as { data: { id: number } }).data;
    const otherTemplate = ((await (await jsonPost('/api/resource/payment-plan-templates', { name: `Smoke plan ${randomUUID().slice(0, 8)}`, currency: 'XTS' }, headers)).json()) as { data: { id: number } }).data;
    finFixture.templateIds.push(otherTemplate.id);
    const movedStage = await jsonPost('/api/resource/payment-plan-stages/' + stage.id, { paymentPlanTemplateId: otherTemplate.id }, headers, 'PATCH');
    assert.equal(movedStage.status, 400, 'a stage cannot move to another template');
    assert.ok(((await movedStage.json()) as { fields?: Record<string, string> }).fields?.paymentPlanTemplateId, 'the refusal names the template field');
    assert.equal((await prisma.paymentPlanStage.findUniqueOrThrow({ where: { id: stage.id } })).paymentPlanTemplateId, template.id, 'the stage stays on its template');
    assert.equal((await jsonPost(`/api/finance/payment-plan-templates/${template.id}/activate`, {}, headers)).status, 400, 'activation needs stages totalling 100 percent');
    assert.equal((await jsonPost('/api/resource/payment-plan-stages/' + stage.id, { percentage: 100 }, headers, 'PATCH')).status, 200, 'CEO corrects the stage');
    assert.equal((await jsonPost(`/api/finance/payment-plan-templates/${template.id}/activate`, {}, headers)).status, 200, 'CEO activates a valid template');
    assert.equal((await jsonPost('/api/resource/payment-plan-stages/' + stage.id, { percentage: 90 }, headers, 'PATCH')).status, 409, 'stages of an active template are fixed');
    assert.equal((await jsonPost('/api/resource/payment-plan-stages', { paymentPlanTemplateId: template.id, sequenceNumber: 2, milestoneName: 'Extra', percentage: 10 }, headers)).status, 409, 'no stage can be added to an active template');
    assert.equal((await jsonPost('/api/resource/payment-plan-templates/' + template.id, { status: 'DRAFT' }, headers, 'PATCH')).status, 200, 'CEO can return a template to draft');
    assert.equal((await jsonPost('/api/resource/payment-plan-templates/' + template.id, { status: 'ARCHIVED' }, headers, 'PATCH')).status, 200, 'CEO can archive a template');
    assert.equal((await jsonPost('/api/finance/commissions/999999999/payments', { amountPaid: 0, currency: 'NPR' }, headers)).status, 400, 'zero commission payouts are refused');
    for (const amountPaid of [0.001, 0.000000001, 1000000000000])
      assert.equal((await jsonPost('/api/finance/commissions/999999999/payments', { amountPaid, currency: 'NPR' }, headers)).status, 400, `payout ${amountPaid} is refused before lookup`);
    assert.equal((await jsonPost('/api/finance/commissions/999999999/payments', { amountPaid: 140000000.02, currency: 'NPR' }, headers)).status, 404, 'a large two-decimal payout passes validation');
    console.log('GW-FIN-001 generic finance write and payment-plan settings checks passed.');

    const country = await prisma.country.findFirst({ where: { active: true }, orderBy: { id: 'asc' } });
    const jobTitle = await prisma.jobTitle.findFirst({ where: { active: true }, orderBy: { id: 'asc' } });
    assert.ok(country, 'seeded active country');
    assert.ok(jobTitle, 'seeded active job title');
    const suffix = randomUUID().slice(0, 8);
    const agency = await prisma.overseasAgency.create({ data: { countryId: country.id, name: `Smoke Agency ${suffix}` } });
    const company = await prisma.company.create({ data: { countryId: country.id, name: `Smoke Company ${suffix}` } });
    const link = await prisma.agencyCompanyLink.create({ data: { agencyId: agency.id, companyId: company.id, startedAt: new Date('2026-01-01') } });
    const demand = await prisma.demand.create({ data: { agencyCompanyLinkId: link.id, demandReference: `SMOKE-DEMAND-${suffix}`, receivedAt: new Date('2026-01-02'), status: 'CLOSED' } });
    const posting = await prisma.jobPosting.create({ data: { demandId: demand.id, jobTitleId: jobTitle.id, vacancies: 5, salaryAmount: 1000, salaryCurrency: 'NPR', status: 'ACTIVE' } });
    const candidate = await prisma.candidate.create({ data: { candidateCode: `SMOKE-CAND-${suffix}`, firstName: 'Smoke', lastName: 'Candidate', phone: `smoke-${suffix}` } });
    inactiveFixture = { agencyId: agency.id, companyId: company.id, linkId: link.id, demandId: demand.id, jobPostingId: posting.id, candidateId: candidate.id };

    const createAndLink = await fetch(`${base}/api/catalogue/agencies/${agency.id}/companies`, {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ company: { countryId: country.id, name: `Smoke Linked Company ${suffix}`, status: 'ACTIVE' }, startedAt: '2026-01-03', endedAt: null, status: 'ACTIVE', notes: 'transaction smoke' }),
    });
    assert.equal(createAndLink.status, 201, 'company and agency relationship are created together');
    const linked = (await createAndLink.json()) as { data: { company: { id: number }; link: { id: number; companyId: number; agencyId: number; notes: string } } };
    assert.equal(linked.data.link.companyId, linked.data.company.id, 'transaction creates the link to the new company');
    assert.equal(linked.data.link.agencyId, agency.id, 'transaction associates the current agency');
    linkedCompanyFixture = { companyId: linked.data.company.id, linkId: linked.data.link.id };
    const duplicateLink = await fetch(`${base}/api/catalogue/links`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ agencyId: agency.id, companyId: company.id, startedAt: '2026-01-04', endedAt: null, status: 'ACTIVE' }) });
    assert.equal(duplicateLink.status, 409, 'duplicate active agency-company relationships are rejected');
    const companyHistory = await fetch(`${base}/api/catalogue/links/history?companyId=${linked.data.company.id}`, { headers });
    assert.equal(companyHistory.status, 200);
    const historyRows = (await companyHistory.json()) as { data: { agency: { country: { id: number } } }[] };
    assert.equal(historyRows.data[0]?.agency.country.id, agency.countryId, 'company link history includes the agency country');
    assert.equal((await fetch(`${base}/api/catalogue/links/history?companyId=abc`, { headers })).status, 400, 'bad link history ids are rejected');

    const unavailable = await fetch(`${base}/api/intake/applications`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId: candidate.id, currency: 'NPR', preferences: [{ jobPostingId: posting.id }] }),
    });
    assert.equal(unavailable.status, 400, 'inactive demand preference rejection');

    const upload = await fetch(`${base}/api/files`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'text/plain', 'x-file-name': 'api-smoke.txt' },
      body: 'api smoke',
    });
    assert.equal(upload.status, 201, 'private file upload');
    uploaded = ((await upload.json()) as { data: { id: number } }).data;
    const download = await fetch(`${base}/api/files/${uploaded.id}`, { headers });
    assert.equal(download.status, 200, 'private file download');

    const activeAgency = await prisma.overseasAgency.create({ data: { countryId: country.id, name: `Finance Smoke Agency ${suffix}` } });
    const activeCompany = await prisma.company.create({ data: { countryId: country.id, name: `Finance Smoke Company ${suffix}` } });
    const activeLink = await prisma.agencyCompanyLink.create({ data: { agencyId: activeAgency.id, companyId: activeCompany.id, startedAt: new Date('2026-01-01') } });
    const activeDemand = await prisma.demand.create({ data: { agencyCompanyLinkId: activeLink.id, demandReference: `FIN-SMOKE-${suffix}`, receivedAt: new Date('2026-01-02'), status: 'ACTIVE' } });
    const activePosting = await prisma.jobPosting.create({ data: { demandId: activeDemand.id, jobTitleId: jobTitle.id, vacancies: 5, salaryAmount: 1000, salaryCurrency: 'NPR', status: 'ACTIVE' } });
    const price = await prisma.jobPriceVersion.create({ data: { jobPostingId: activePosting.id, standardAmount: 100000, currency: 'NPR', effectiveFrom: new Date('2026-01-01') } });
    const jobOrder = (await (await fetch(`${base}/api/catalogue/demands/${activeDemand.id}`, { headers })).json()) as { data: { link: { company: { id: number } }; jobPostings: { id: number; priceVersions: { id: number }[] }[] } };
    assert.equal(jobOrder.data.link.company.id, activeCompany.id, 'job order detail includes the company');
    assert.deepEqual(jobOrder.data.jobPostings.map(p => [p.id, p.priceVersions.map(v => v.id)]), [[activePosting.id, [price.id]]], 'job order detail includes postings with price history');
    assert.equal((await fetch(`${base}/api/catalogue/demands/2147483647`, { headers })).status, 404, 'missing job order is 404');
    const financeCandidate = await prisma.candidate.create({ data: { candidateCode: `FIN-CAND-${suffix}`, firstName: 'Finance', lastName: 'Smoke', phone: `fin-${suffix}` } });
    const currentPassportNumber = `NP${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    await prisma.candidatePassport.create({ data: { candidateId: financeCandidate.id, storedFileId: uploaded.id, passportNumberCipher: encryptPassport(currentPassportNumber), passportLookupHash: passportHmac(currentPassportNumber), issueDate: new Date('2024-01-01'), expiryDate: new Date('2034-01-01'), isCurrent: true } });
    const appCreate = await fetch(`${base}/api/intake/applications`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ candidateId: financeCandidate.id, currency: 'NPR', preferences: [{ jobPostingId: activePosting.id }] }) });
    assert.equal(appCreate.status, 201, 'finance smoke application creation');
    const financeApplication = ((await appCreate.json()) as { data: { id: number } }).data;
    const json = { ...headers, 'content-type': 'application/json' };
    const createApplication = (body: object, auth = json) => fetch(`${base}/api/intake/applications`, { method: 'POST', headers: auth, body: JSON.stringify({ currency: 'NPR', ...body }) });
    type OpenPostingsPayload = { error?: string; details?: { openPostings: { jobPostingId: number; label: string; applications: { id: number; applicationCode: string }[] }[] } };

    // GW-REV-018 WP2: passport rules.
    const explicitNoPassport = await createApplication({ candidateId: financeCandidate.id, usedPassportId: null, noPassport: true, preferences: [{ jobPostingId: activePosting.id }] });
    assert.equal(explicitNoPassport.status, 409, 'duplicate check runs before passport rules');
    const contradictoryNoPassport = await createApplication({ candidateId: financeCandidate.id, usedPassportId: 1, noPassport: true, preferences: [{ jobPostingId: activePosting.id }] });
    assert.equal(contradictoryNoPassport.status, 400, 'contradictory passport selection is rejected');
    const duplicateChoice = await createApplication({ candidateId: financeCandidate.id, preferences: [{ jobPostingId: activePosting.id }, { jobPostingId: activePosting.id }] });
    assert.equal(duplicateChoice.status, 400, 'the same job cannot be chosen twice in one application');

    const secondDemand = await prisma.demand.create({ data: { agencyCompanyLinkId: activeLink.id, demandReference: `FIN-SMOKE-2-${suffix}`, receivedAt: new Date('2026-01-02'), status: 'ACTIVE' } });
    const secondPosting = await prisma.jobPosting.create({ data: { demandId: secondDemand.id, jobTitleId: jobTitle.id, vacancies: 5, salaryAmount: 1000, salaryCurrency: 'NPR', status: 'ACTIVE' } });
    gwFixture.demandIds.push(secondDemand.id);
    gwFixture.postingIds.push(secondPosting.id);
    const secondPrice = await prisma.jobPriceVersion.create({ data: { jobPostingId: secondPosting.id, standardAmount: 90000, currency: 'NPR', effectiveFrom: new Date('2026-01-01') } });
    gwFixture.priceVersionIds.push(secondPrice.id);
    const withPassportNoPassport = await createApplication({ candidateId: financeCandidate.id, noPassport: true, preferences: [{ jobPostingId: secondPosting.id }] });
    assert.equal(withPassportNoPassport.status, 400, 'No passport is rejected when any passport record exists');

    const renewalCandidate = await prisma.candidate.create({ data: { candidateCode: `REN-CAND-${suffix}`, firstName: 'Renewal', lastName: 'Smoke', phone: `ren-${suffix}` } });
    const emptyCandidate = await prisma.candidate.create({ data: { candidateCode: `NOP-CAND-${suffix}`, firstName: 'Nopassport', lastName: 'Smoke', phone: `nop-${suffix}` } });
    gwFixture.candidateIds.push(renewalCandidate.id, emptyCandidate.id);
    const expiredNumber = `NP${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    const oldNumber = `NP${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    const expired = await prisma.candidatePassport.create({ data: { candidateId: renewalCandidate.id, storedFileId: uploaded.id, passportNumberCipher: encryptPassport(expiredNumber), passportLookupHash: passportHmac(expiredNumber), issueDate: new Date('2014-01-01'), expiryDate: new Date('2024-01-01'), isCurrent: true } });
    const historical = await prisma.candidatePassport.create({ data: { candidateId: renewalCandidate.id, storedFileId: uploaded.id, passportNumberCipher: encryptPassport(oldNumber), passportLookupHash: passportHmac(oldNumber), issueDate: new Date('2024-01-01'), expiryDate: new Date('2034-01-01'), isCurrent: false } });
    const renewalBody = { candidateId: renewalCandidate.id, preferences: [{ jobPostingId: secondPosting.id }] };
    assert.equal((await createApplication({ ...renewalBody, usedPassportId: expired.id })).status, 400, 'expired passport is rejected');
    assert.equal((await createApplication({ ...renewalBody, usedPassportId: historical.id })).status, 400, 'historical passport is rejected');
    assert.equal((await createApplication({ ...renewalBody, noPassport: true })).status, 400, 'No passport is rejected for history-only applicants');
    assert.equal((await createApplication(renewalBody)).status, 400, 'an unacknowledged hold is rejected');
    const renewalHold = await createApplication({ ...renewalBody, passportRenewalHold: true });
    assert.equal(renewalHold.status, 201, 'acknowledged renewal hold is accepted');
    const renewalApplication = ((await renewalHold.json()) as { data: { id: number; status: string; holdReason: string; usedPassportId: number | null } }).data;
    assert.equal(renewalApplication.status, 'ON_HOLD');
    assert.equal(renewalApplication.holdReason, 'Passport renewal required');
    assert.equal(renewalApplication.usedPassportId, null, 'an expired passport is not attached');
    const expiredAttach = await fetch(`${base}/api/intake/applications/${renewalApplication.id}/passport`, { method: 'PATCH', headers: json, body: JSON.stringify({ passportId: expired.id }) });
    assert.equal(expiredAttach.status, 400, 'an expired passport cannot be attached to an application');

    assert.equal((await createApplication({ candidateId: emptyCandidate.id, passportRenewalHold: true, preferences: [{ jobPostingId: secondPosting.id }] })).status, 400, 'renewal hold needs passport records');
    const emptyHold = await createApplication({ candidateId: emptyCandidate.id, noPassport: true, preferences: [{ jobPostingId: secondPosting.id }] });
    assert.equal(emptyHold.status, 201, 'zero-record applicant can use No passport');
    const emptyApplication = ((await emptyHold.json()) as { data: { status: string; holdReason: string } }).data;
    assert.equal(emptyApplication.status, 'ON_HOLD');
    assert.equal(emptyApplication.holdReason, 'No passport on file');
    console.log('GW-REV-018 passport rule checks passed.');

    // GW-REV-018 WP3: one open application per applicant per exact job posting.
    const duplicate = await createApplication({ candidateId: financeCandidate.id, preferences: [{ jobPostingId: activePosting.id }] });
    assert.equal(duplicate.status, 409, 'same applicant and posting is rejected');
    const duplicatePayload = (await duplicate.json()) as OpenPostingsPayload;
    assert.equal(duplicatePayload.details?.openPostings[0].jobPostingId, activePosting.id);
    assert.deepEqual(duplicatePayload.details?.openPostings[0].applications.map((item) => item.id), [financeApplication.id]);
    // Historical duplicate created directly, as found in the development data. The API still lists every match.
    const heldApplication = await prisma.application.create({ data: {
      candidateId: financeCandidate.id, applicationCode: `HELD-${suffix}`, sourceType: 'DIRECT', status: 'ON_HOLD', holdReason: 'No passport on file', currency: 'NPR',
      preferences: { create: { jobPostingId: activePosting.id, preferenceOrder: 1 } },
    } });
    const openPostings = await fetch(`${base}/api/intake/candidates/${financeCandidate.id}/open-postings`, { headers: staffHeaders });
    assert.equal(openPostings.status, 200);
    const openPayload = ((await openPostings.json()) as { data: { blockedPostingIds: number[]; openPostings: { jobPostingId: number; applications: { id: number }[] }[] } }).data;
    assert.deepEqual(openPayload.blockedPostingIds, [activePosting.id]);
    assert.deepEqual(openPayload.openPostings[0].applications.map((item) => item.id), [financeApplication.id, heldApplication.id], 'historical duplicates are all listed');
    assert.ok(!JSON.stringify(openPayload).includes(currentPassportNumber), 'open postings do not expose passport numbers');
    assert.equal((await fetch(`${base}/api/intake/candidates/2147483647/open-postings`, { headers: staffHeaders })).status, 404);

    const racers = await Promise.all([1, 2].map(() => createApplication({ candidateId: financeCandidate.id, usedPassportId: null, preferences: [{ jobPostingId: secondPosting.id }] })));
    assert.deepEqual(racers.map((item) => item.status).sort(), [201, 409], 'concurrent identical requests create exactly one application');
    const racePayload = (await racers.find((item) => item.status === 409)!.json()) as OpenPostingsPayload;
    assert.equal(racePayload.details?.openPostings[0].jobPostingId, secondPosting.id, 'the losing request names the existing application');
    const raceWinner = ((await racers.find((item) => item.status === 201)!.json()) as { data: { id: number; status: string; usedPassportId: number } }).data;
    assert.equal(raceWinner.status, 'ACTIVE', 'different posting is allowed and uses the current passport');
    assert.equal(await prisma.application.count({ where: { candidateId: financeCandidate.id, preferences: { some: { jobPostingId: secondPosting.id } } } }), 1);

    await prisma.application.update({ where: { id: raceWinner.id }, data: { status: 'CLOSED_UNSUCCESSFULLY', closedAt: new Date() } });
    const reapply = await createApplication({ candidateId: financeCandidate.id, preferences: [{ jobPostingId: secondPosting.id }] });
    assert.equal(reapply.status, 201, 'a closed application does not block the same posting');
    const reapplied = ((await reapply.json()) as { data: { id: number } }).data;
    await prisma.application.update({ where: { id: reapplied.id }, data: { status: 'STOPPED_PENDING_SETTLEMENT' } });
    assert.equal((await createApplication({ candidateId: financeCandidate.id, preferences: [{ jobPostingId: secondPosting.id }] })).status, 409, 'money-to-settle status blocks a duplicate');
    assert.equal((await createApplication({ candidateId: renewalCandidate.id, passportRenewalHold: true, preferences: [{ jobPostingId: secondPosting.id }] })).status, 409, 'on-hold application blocks a duplicate');
    console.log('GW-REV-018 same-posting duplicate checks passed.');
    // B-002: Home search masks passport numbers for Staff.
    const staffSearch = (await (await fetch(`${base}/api/analytics/search?q=${encodeURIComponent(financeCandidate.phone)}`, { headers: staffHeaders })).json()) as { data: { applications: { passportNumber: string | null }[] } };
    assert.ok(staffSearch.data.applications.length > 0, 'staff search finds the application');
    assert.ok(staffSearch.data.applications.every((item) => item.passportNumber === null || (!item.passportNumber.includes(currentPassportNumber) && item.passportNumber.endsWith(currentPassportNumber.slice(-3)))), 'staff see only the last three characters');
    const ceoSearch = (await (await fetch(`${base}/api/analytics/search?q=${encodeURIComponent(financeCandidate.phone)}`, { headers })).json()) as { data: { applications: { passportNumber: string | null }[] } };
    assert.ok(ceoSearch.data.applications.some((item) => item.passportNumber === currentPassportNumber), 'CEO sees the full passport number');
    await prisma.application.deleteMany({ where: { candidateId: financeCandidate.id, preferences: { some: { jobPostingId: secondPosting.id } } } });

    financeFixture = { agencyId: activeAgency.id, companyId: activeCompany.id, linkId: activeLink.id, demandId: activeDemand.id, jobPostingId: activePosting.id, priceVersionId: price.id, candidateId: financeCandidate.id, applicationId: financeApplication.id };
    const passport = await prisma.candidatePassport.findFirstOrThrow({ where: { candidateId: financeCandidate.id, isCurrent: true } });
    const passportPath = '/applications/' + heldApplication.id + '/passport';
    await requestInterview(passportPath, 400, staffHeaders, 'PATCH', { passportId: 2147483647 });
    const attached = await requestInterview(passportPath, 200, staffHeaders, 'PATCH', { passportId: passport.id });
    assert.equal(attached.data.usedPassportId, passport.id);
    assert.equal((await prisma.application.findUniqueOrThrow({ where: { id: heldApplication.id } })).usedPassportId, passport.id);
    await prisma.auditLog.deleteMany({ where: { entityType: 'application', entityId: String(heldApplication.id), action: 'APPLICATION_PASSPORT_CHANGED' } });
    const selected = await fetch(`${base}/api/intake/applications/${financeApplication.id}/select-posting`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ jobPostingId: activePosting.id }) });
    assert.equal(selected.status, 200, 'component-free standard price can be selected');
    async function requestInterview(path: string, status: number, auth = staffHeaders, method = 'GET', body?: object) {
      const response = await fetch(`${base}/api/intake${path}`, {
        method,
        headers: { ...auth, 'content-type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const payload = await response.json();
      assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(payload)}`);
      return payload;
    }

    const applicationIds = [financeApplication.id, heldApplication.id].sort((a, b) => a - b);
    const batch = { demandId: activeDemand.id, jobPostingId: activePosting.id, applicationIds,
      roundType: 'Technical interview', scheduledAt: '2026-12-10T04:15:00.000Z' };
    const found = await requestInterview('/interview-demands?q=' + encodeURIComponent(activeDemand.demandReference), 200);
    assert.ok(found.data.some((item: { id: number }) => item.id === activeDemand.id));
    const eligible = await requestInterview(`/interview-demands/${activeDemand.id}/applicants?jobPostingId=${activePosting.id}`, 200);
    assert.deepEqual(eligible.data.map((a: { applicationId: number }) => a.applicationId), applicationIds);
    const batchWhere = { OR: [
      { applicationId: applicationIds[0], scheduledAt: new Date(batch.scheduledAt) },
      { applicationId: applicationIds[1], scheduledAt: new Date('2026-12-10T04:35:00.000Z') },
    ] };
    for (const invalid of [{ applicationIds: [] }, { applicationIds: [applicationIds[0], applicationIds[0]] },
      { applicationIds: [...applicationIds, 2147483647] }, { jobPostingId: posting.id },
      { roundType: 'Unknown' }, { notes: 'x'.repeat(1001) }, { scheduledAt: 'invalid' }]) {
      await requestInterview('/interviews/bulk', 400, staffHeaders, 'POST', { ...batch, ...invalid });
    }
    assert.equal(await prisma.applicationInterview.count({ where: batchWhere }), 0);
    const bulk = await requestInterview('/interviews/bulk', 201, staffHeaders, 'POST', batch);
    assert.equal(bulk.createdCount, 2);
    assert.equal(await prisma.applicationInterview.count({ where: { ...batchWhere, recordedById: staff.id } }), 2);
    assert.equal(await prisma.applicationTimelineEvent.count({ where: { applicationId: { in: applicationIds },
      performedById: staff.id, eventType: 'INTERVIEW_SCHEDULED', title: batch.roundType } }), 2);
    assert.equal((await prisma.application.findUniqueOrThrow({ where: { id: heldApplication.id } })).status, 'ON_HOLD');

    const closingPath = '/applications/' + financeApplication.id + '/status';
    const completed = { status: 'CLOSED_SUCCESSFULLY', reason: 'Checking closure rules' };
    await requestInterview(closingPath, 403, staffHeaders, 'PATCH', completed);
    await requestInterview(closingPath, 400, headers, 'PATCH', { status: completed.status });
    const early = await requestInterview(closingPath, 409, headers, 'PATCH', completed);
    assert.match(early.error, /date the person left Nepal/);
    await requestInterview(closingPath, 409, headers, 'PATCH', { ...completed, status: 'CLOSED_UNSUCCESSFULLY' });
    const injectedBody = { candidateId: financeFixture!.candidateId, applicationCode: `INJECT-${randomUUID().slice(0, 8)}`, sourceType: 'DIRECT', currency: 'NPR', selectedJobPostingId: financeFixture!.jobPostingId, priceVersionId: financeFixture!.priceVersionId, agreedTotalSnapshot: 1, agreedBaseAmount: 1 };
    const injected = await fetch(base + '/api/resource/applications', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(injectedBody) });
    assert.equal(injected.status, 403, 'applications cannot be created or priced through the generic route');
    assert.equal(await prisma.application.count({ where: { applicationCode: injectedBody.applicationCode } }), 0, 'no application was created');
    const genericClose = await fetch(base + '/api/resource/applications/' + financeApplication.id, {
      method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(completed),
    });
    assert.equal(genericClose.status, 403);
    assert.equal((await prisma.application.findUniqueOrThrow({ where: { id: financeApplication.id } })).closedAt, null);
    const me = (await (await fetch(base + '/api/auth/me', { headers })).json()) as { user: { id: number } };
    const selfLock = await fetch(base + '/api/admin/users/' + me.user.id, { method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ status: 'DISABLED' }) });
    assert.equal(selfLock.status, 409, 'a CEO cannot deactivate their own account');
    console.log('Application closure rejection checks passed.');

    const interviewPath = `/applications/${financeApplication.id}/interviews`;
    const start = '2026-12-04T18:15:00.000Z';
    const end = '2026-12-05T18:15:00.000Z';
    const listParams = new URLSearchParams({ from: start, to: end, q: financeCandidate.phone, pageSize: '1' });
    const listPath = () => '/interviews?' + listParams.toString();

    await requestInterview(listPath(), 401, { origin });
    // Interview search goes through /interviews; the unused /interview-options route was removed.
    const applicationCode = (await prisma.application.findUniqueOrThrow({ where: { id: financeApplication.id } })).applicationCode;

    await prisma.applicationJobPreference.create({
      data: { applicationId: heldApplication.id, jobPostingId: posting.id, preferenceOrder: 2 },
    });
    const schedule = { jobPostingId: activePosting.id, roundType: 'Employer interview', scheduledAt: start, notes: 'Initial notes' };
    try {
      await requestInterview(interviewPath, 400, staffHeaders, 'POST', { ...schedule, jobPostingId: posting.id });
    } finally {
      await prisma.applicationJobPreference.deleteMany({ where: { applicationId: heldApplication.id, jobPostingId: posting.id } });
    }
    await requestInterview(interviewPath, 400, staffHeaders, 'POST', { ...schedule, scheduledAt: '2026-02-30T10:00:00Z' });
    await requestInterview(interviewPath, 403, { origin, cookie: staffHeaders.cookie }, 'POST', schedule);
    const created = (await requestInterview(interviewPath, 201, staffHeaders, 'POST', { ...schedule, recordedById: ceo.id })).data;
    assert.equal(created.recordedById, staff.id);
    assert.equal(created.result, null);
    assert.equal(created.completedAt, null);

    // The application workspace sends the posting value from a select as a string.
    const later = (await requestInterview(interviewPath, 201, headers, 'POST', {
      ...schedule, jobPostingId: String(activePosting.id), scheduledAt: '2026-12-05T05:00:00+05:45',
    })).data;
    await requestInterview(interviewPath, 201, staffHeaders, 'POST', { ...schedule, scheduledAt: end });

    const firstPage = await requestInterview(listPath(), 200);
    assert.equal(firstPage.total, 2, 'the start is included and the end is excluded');
    assert.equal(firstPage.page, 1);
    assert.equal(firstPage.pageSize, 1);
    assert.equal(firstPage.data[0].id, created.id);
    assert.equal(firstPage.data[0].application.applicationCode, applicationCode);
    assert.equal(firstPage.data[0].jobPosting.demand.link.company.name, activeCompany.name);
    assert.equal('salaryAmount' in firstPage.data[0].jobPosting, false);
    listParams.set('page', '2');
    assert.equal((await requestInterview(listPath(), 200, headers)).data[0].id, later.id);
    listParams.set('page', '1');
    listParams.set('pageSize', '200');
    for (const q of ['finance smoke', applicationCode, jobTitle.name, activeCompany.name, activeAgency.name]) {
      listParams.set('q', q);
      assert.ok((await requestInterview(listPath(), 200)).data.some((row: { id: number }) => row.id === created.id), `calendar search by ${q}`);
    }
    listParams.set('q', 'No such applicant ' + suffix);
    assert.equal((await requestInterview(listPath(), 200)).total, 0);
    listParams.set('to', start);
    await requestInterview(listPath(), 400);

    const updatePath = `/interviews/${created.id}`;
    await requestInterview(updatePath, 400, staffHeaders, 'PATCH', { scheduledAt: 'tomorrow' });
    const rescheduledAt = '2026-12-05T08:00:00.000Z';
    const moved = (await requestInterview(updatePath, 200, staffHeaders, 'PATCH', { scheduledAt: rescheduledAt })).data;
    assert.equal(moved.scheduledAt, rescheduledAt);
    assert.equal(moved.notes, schedule.notes);
    const pending = (await requestInterview(updatePath, 200, staffHeaders, 'PATCH', { result: 'PENDING' })).data;
    assert.ok(pending.completedAt);
    for (const result of ['SELECTED', 'NOT_SELECTED']) {
      const changed = (await requestInterview(updatePath, 200, headers, 'PATCH', { result })).data;
      assert.equal(changed.result, result);
      assert.equal(changed.completedAt, pending.completedAt);
      assert.equal(changed.scheduledAt, rescheduledAt);
    }
    const cleared = (await requestInterview(updatePath, 200, staffHeaders, 'PATCH', { result: null })).data;
    assert.equal(cleared.result, null);
    assert.equal(cleared.completedAt, null);
    const workspace = (await requestInterview(`/applications/${financeApplication.id}`, 200)).data;
    assert.ok(workspace.interviews.some((row: { id: number }) => row.id === created.id));
    const interviewEvents = workspace.timelineEvents.filter((event: { eventType: string }) => event.eventType.startsWith('INTERVIEW_'));
    assert.equal(interviewEvents.filter((event: { eventType: string }) => event.eventType === 'INTERVIEW_SCHEDULED').length, 4);
    assert.equal(interviewEvents.filter((event: { eventType: string }) => event.eventType === 'INTERVIEW_RESCHEDULED').length, 1);
    assert.equal(interviewEvents.filter((event: { eventType: string }) => event.eventType === 'INTERVIEW_RESULT_UPDATED').length, 4);

    const chargeResponse = await fetch(`${base}/api/finance/additional-charges`, { method: 'POST', headers: { ...staffHeaders, 'content-type': 'application/json' }, body: JSON.stringify({ applicationId: financeApplication.id, description: 'Medical processing', amount: 2500, currency: 'NPR', status: 'APPROVED' }) });
    assert.equal(chargeResponse.status, 201, 'staff can add an independent application charge');
    const charge = ((await chargeResponse.json()) as { data: { id: number; status: string } }).data;
    assert.equal(charge.status, 'APPROVED');
    assert.equal(await prisma.companyExpense.count({ where: { applicationId: financeApplication.id } }), 0, 'adding an applicant charge does not create a company expense');
    let summaryResponse = await fetch(`${base}/api/finance/application/${financeApplication.id}`, { headers: staffHeaders });
    let financeSummary = ((await summaryResponse.json()) as { data: Record<string, any> }).data;
    assert.equal(Number(financeSummary.base), 100000, 'application inherits its standard base price');
    assert.equal(Number(financeSummary.totalPayable), 102500, 'approved charges are added to the base price');
    assert.equal(Number(financeSummary.received), 0, 'no payments are shown as received before collection');

    const pay = async (amount: number) => fetch(`${base}/api/finance/payments`, { method: 'POST', headers: { ...staffHeaders, 'content-type': 'application/json' }, body: JSON.stringify({ applicationId: financeApplication.id, amountReceived: amount, currency: 'NPR', receiptFileId: null, allocations: [{ additionalChargeId: charge.id, amount }] }) });
    assert.equal((await pay(1500)).status, 201, 'partial charge payment is recorded');
    assert.equal((await pay(1100)).status, 409, 'allocation beyond the remaining charge balance is rejected');
    assert.equal((await pay(1000)).status, 201, 'remaining charge balance can be paid');
    summaryResponse = await fetch(`${base}/api/finance/application/${financeApplication.id}`, { headers: staffHeaders });
    financeSummary = ((await summaryResponse.json()) as { data: Record<string, any> }).data;
    assert.equal(Number(financeSummary.received), 2500, 'received total follows payment receipts');
    assert.equal(Number(financeSummary.allocated), 2500, 'allocation total follows payment allocations');
    assert.equal(Number(financeSummary.outstanding), 100000, 'unpaid base price remains outstanding without a payment plan');

    const category = await prisma.expenseCategory.create({ data: { name: `Smoke application cost ${randomUUID().slice(0, 8)}`, scope: 'APPLICATION' } });
    finFixture.categoryIds.push(category.id);
    const expenseBody = (extra: Record<string, unknown>) => JSON.stringify({ applicationId: financeApplication.id, expenseCategoryId: category.id, description: 'Medical retest', amount: 200, currency: 'NPR', expenseDate: '2026-12-01', paymentStatus: 'PAID', ...extra });
    const postExpense = (extra: Record<string, unknown>) => fetch(`${base}/api/finance/company-expenses`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: expenseBody(extra) });
    assert.equal((await postExpense({ amount: 0 })).status, 400, 'zero expenses are refused');
    assert.equal((await postExpense({ amount: 10.005 })).status, 400, 'expenses finer than cents are refused');
    const expenseResponse = await postExpense({});
    assert.equal(expenseResponse.status, 201, 'CEO records an application expense');
    const expense = ((await expenseResponse.json()) as { data: { id: number } }).data;
    finFixture.expenseIds.push(expense.id);
    const markPaid = (h: HeaderBag) => fetch(`${base}/api/finance/company-expenses/${expense.id}`, { method: 'PATCH', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ paymentStatus: 'PAID', paidAt: '2026-12-05', paymentMethod: 'Bank transfer', amount: 1 }) });
    assert.equal((await markPaid(staffHeaders)).status, 403, 'STAFF cannot update expense payments');
    assert.equal((await markPaid(headers)).status, 200, 'CEO records an expense payment');
    const paidExpense = await prisma.companyExpense.findUniqueOrThrow({ where: { id: expense.id } });
    assert.equal(paidExpense.paymentMethod, 'Bank transfer');
    assert.equal((await fetch(`${base}/api/finance/company-expenses/${expense.id}`, { method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ paymentStatus: 'paid' }) })).status, 200, 'status-only expense update is accepted');
    assert.equal((await prisma.companyExpense.findUniqueOrThrow({ where: { id: expense.id } })).paymentMethod, 'Bank transfer', 'fields left out of an expense update are kept');
    assert.equal(Number(paidExpense.amount), 200, 'payment update cannot change the expense amount');
    const usdExpense = await prisma.companyExpense.create({ data: { applicationId: financeApplication.id, expenseCategoryId: category.id, description: 'USD cost', amount: 1, currency: 'USD', expenseDate: new Date('2026-12-01'), paymentStatus: 'PAID' } });
    finFixture.expenseIds.push(usdExpense.id);
    const foreignExpense = await prisma.companyExpense.create({ data: { applicationId: heldApplication.id, expenseCategoryId: category.id, description: 'Other application cost', amount: 1, currency: 'NPR', expenseDate: new Date('2026-12-01'), paymentStatus: 'PAID' } });
    finFixture.expenseIds.push(foreignExpense.id);
    const settlementResponse = await fetch(`${base}/api/finance/settlements`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ applicationId: financeApplication.id, reason: 'Cancellation before departure', currency: 'NPR', lines: [{ companyExpenseId: expense.id, deductionType: 'Medical', description: 'Medical processing', retainedAmount: 200 }, { deductionType: 'Documents', description: 'Document processing', retainedAmount: 300 }] }) });
    assert.equal(settlementResponse.status, 201, 'settlement supports multiple itemised lines without a payment plan');
    const settlement = ((await settlementResponse.json()) as { data: { id: number; refundDue: string } }).data;
    assert.equal(Number(settlement.refundDue), 2000, 'refund due equals actual receipts less deductions');
    const createdLines = await prisma.settlementLine.findMany({ where: { settlementId: settlement.id }, orderBy: { id: 'asc' } });
    assert.deepEqual(createdLines.map((line) => line.companyExpenseId), [expense.id, null], 'POST saves the expense link and keeps unlinked lines');
    const draftLines = (companyExpenseId: number | null) => [{ companyExpenseId, deductionType: 'Medical', description: 'Medical processing', retainedAmount: 200 }, { deductionType: 'Documents', description: 'Document processing', retainedAmount: 300 }];
    const putDraft = (companyExpenseId: number | null) => fetch(`${base}/api/finance/settlements/${settlement.id}`, { method: 'PUT', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ reason: 'Cancellation before departure', lines: draftLines(companyExpenseId) }) });
    assert.equal((await putDraft(expense.id)).status, 200, 'a deduction can be linked to its company expense');
    const linkedLines = () => prisma.settlementLine.findMany({ where: { settlementId: settlement.id }, orderBy: { id: 'asc' } });
    assert.equal((await linkedLines()).filter((line) => line.companyExpenseId === expense.id).length, 1, 'the expense link is saved');
    for (const [id, label, reason] of [[foreignExpense.id, 'another application', /different application/], [usdExpense.id, 'a different currency', /different currency/], [999999999, 'a missing expense', /not found/]] as const) {
      const rejected = await putDraft(id);
      assert.equal(rejected.status, 400, `a deduction cannot link to ${label}`);
      assert.match(((await rejected.json()) as { error: string }).error, reason, `refusal explains ${label}`);
    }
    for (const [lines, label] of [[[...draftLines(expense.id), ...draftLines(expense.id)], 'deducted twice'], [[{ ...draftLines(expense.id)[0], retainedAmount: 200.01 }], 'deducted above its cost']] as const)
      assert.equal((await jsonPost(`/api/finance/settlements/${settlement.id}`, { reason: 'Cancellation before departure', lines }, headers, 'PUT')).status, 400, `an expense cannot be ${label}`);
    const afterRejected = await linkedLines();
    assert.equal(afterRejected.length, 2, 'rejected edits leave the draft lines in place');
    assert.equal(afterRejected.filter((line) => line.companyExpenseId === expense.id).length, 1, 'rejected edits keep the existing expense link');
    assert.equal(Number((await prisma.applicationSettlement.findUniqueOrThrow({ where: { id: settlement.id } })).refundDue), 2000, 'linking does not change the refund due');
    assert.equal((await fetch(`${base}/api/finance/settlements/${settlement.id}/approve`, { method: 'POST', headers })).status, 200, 'CEO can approve settlement');
    const lateReceipt = await pay(1);
    assert.equal(lateReceipt.status, 409, 'no receipt after an approved refund calculation');
    assert.match(((await lateReceipt.json()) as { error: string }).error, /refund calculation/, 'late receipt is refused for the approved refund calculation');
    const refund = (amountRefunded: number) => fetch(`${base}/api/finance/refund-payments`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ settlementId: settlement.id, amountRefunded, currency: 'NPR', receiptFileId: null }) });
    assert.equal((await refund(1500)).status, 201, 'partial refund can be recorded');
    assert.equal((await refund(600)).status, 409, 'cumulative refunds cannot exceed approved refund due');
    const unsuccessful = { ...completed, status: 'CLOSED_UNSUCCESSFULLY' };
    const partial = await requestInterview(closingPath, 409, headers, 'PATCH', unsuccessful);
    assert.match(partial.error, /pay any amount still due/);
    assert.equal((await refund(500)).status, 201, 'remaining refund can be recorded');
    const closed = await requestInterview(closingPath, 200, headers, 'PATCH', unsuccessful);
    assert.ok(closed.data.closedAt, 'server records the close time');
    const audit = await prisma.auditLog.findMany({ where: { entityType: 'application', entityId: String(financeApplication.id), action: { startsWith: 'APPLICATION_STATUS_' } } });
    assert.ok(audit.some(row => row.action === 'APPLICATION_STATUS_ATTEMPT'));
    assert.ok(audit.some(row => row.action === 'APPLICATION_STATUS_REJECTED'));
    assert.ok(audit.some(row => row.action === 'APPLICATION_STATUS_CHANGED'));
    const staffDetail = await (await fetch(`${base}/api/intake/applications/${financeApplication.id}`, { headers: staffHeaders })).json() as { data: Record<string, unknown> };
    assert.ok(!('settlement' in staffDetail.data), 'staff application detail omits CEO-only settlement information');
    const staffFinance = ((await (await fetch(`${base}/api/finance/application/${financeApplication.id}`, { headers: staffHeaders })).json()) as { data: Record<string, unknown> }).data;
    assert.ok(!('refundDue' in staffFinance) && !('commissionAgreed' in staffFinance), 'staff finance summary omits settlement and commission amounts');
    // Simple payments: an amount alone creates the plan and fills the oldest amounts due first.
    const simpleTemplate = await prisma.paymentPlanTemplate.create({ data: { name: `Simple pay ${suffix}`, currency: 'XTS', stages: { create: [{ sequenceNumber: 1, milestoneName: 'First', percentage: 40 }, { sequenceNumber: 2, milestoneName: 'Second', percentage: 60 }] } } });
    finFixture.templateIds.push(simpleTemplate.id);
    await prisma.paymentPlanTemplate.update({ where: { id: simpleTemplate.id }, data: { status: 'ACTIVE' } });
    const simpleApp = await prisma.application.create({ data: { candidateId: financeCandidate.id, applicationCode: `PAY-${suffix}`, sourceType: 'DIRECT', status: 'ACTIVE', currency: 'XTS', agreedBaseAmount: 100, agreedTotalSnapshot: 100, additionalCharges: { create: { description: 'Medical', amount: 50, currency: 'XTS', status: 'APPROVED' } } } });
    finFixture.applicationIds.push(simpleApp.id);
    const paySimple = (amountReceived: number) => jsonPost('/api/finance/payments', { applicationId: simpleApp.id, amountReceived, currency: 'XTS' }, staffHeaders);
    const dueNow = async () => ((await (await fetch(`${base}/api/finance/application/${simpleApp.id}`, { headers: staffHeaders })).json()) as { data: { due: { label: string; remaining: string }[] } }).data.due.map((item) => [item.label, Number(item.remaining)]);
    assert.deepEqual(await dueNow(), [['Recruitment price', 100], ['Medical', 50]], 'the full price is due before a plan exists');
    assert.equal((await paySimple(150.01)).status, 409, 'a payment above the balance is refused');
    assert.equal(await prisma.applicationPaymentPlan.count({ where: { applicationId: simpleApp.id } }), 0, 'a refused payment leaves no plan behind');
    assert.equal((await paySimple(45.5)).status, 201, 'staff record a payment with only an amount');
    assert.deepEqual(await dueNow(), [['Second', 54.5], ['Medical', 50]], 'the first stage is filled before the second');
    const accountRow = async (auth: HeaderBag) => ((await (await fetch(`${base}/api/finance/accounts?show=due&q=PAY-${suffix}`, { headers: auth })).json()) as { data: { rows: Record<string, any>[] } }).data.rows[0]!;
    assert.deepEqual([Number((await accountRow(headers)).received), Number((await accountRow(headers)).balance)], [45.5, 104.5], 'the applicant balance follows the payment');
    assert.ok('expenses' in await accountRow(headers) && !('expenses' in await accountRow(staffHeaders)), 'expenses stay CEO-only in the applicant list');
    assert.equal((await paySimple(104.5)).status, 201, 'the remaining balance can be paid at once');
    assert.equal(await accountRow(headers), undefined, 'a fully paid applicant leaves the balance-due list');
    assert.equal((await prisma.applicationAdditionalCharge.findFirstOrThrow({ where: { applicationId: simpleApp.id } })).status, 'PAID');
    const simpleExpense = await prisma.companyExpense.create({ data: { applicationId: simpleApp.id, expenseCategoryId: category.id, description: 'Bus fare', amount: 5, currency: 'XTS', expenseDate: new Date('2026-12-01'), paymentStatus: 'PAID' } });
    finFixture.expenseIds.push(simpleExpense.id);
    const movements = async (auth: HeaderBag) => ((await (await fetch(`${base}/api/finance/transactions?q=PAY-${suffix}`, { headers: auth })).json()) as { data: { rows: { kind: string }[]; total: number } }).data;
    assert.deepEqual((await movements(headers)).rows.map((row) => row.kind), ['PAYMENT', 'PAYMENT', 'EXPENSE'], 'the CEO sees every movement');
    assert.deepEqual((await movements(staffHeaders)).rows.map((row) => row.kind), ['PAYMENT', 'PAYMENT'], 'STAFF see applicant payments only');
    assert.equal((await fetch(`${base}/api/finance/transactions?kind=EXPENSE`, { headers: staffHeaders })).status, 403, 'STAFF cannot ask for expenses');
    console.log('Simple payment, applicant balance and money history checks passed.');

    // One expense form: when the applicant pays it back, it can be paid straight away.
    const addExpense = (extra: object, auth = headers) => jsonPost('/api/finance/company-expenses', { applicationId: simpleApp.id, expenseCategoryId: category.id, description: '=Insurance', amount: 20, currency: 'XTS', expenseDate: '2026-12-02', paymentStatus: 'UNPAID', ...extra }, auth);
    assert.equal((await addExpense({ applicantPays: true }, staffHeaders)).status, 403, 'STAFF cannot record company expenses');
    assert.equal((await addExpense({ applicantPays: true, currency: 'NPR' })).status, 400, 'an expense in another currency cannot be charged');
    assert.equal(await prisma.companyExpense.count({ where: { applicationId: simpleApp.id } }), 1, 'a refused expense is not half saved');
    const charged = await addExpense({ applicantPays: true });
    assert.equal(charged.status, 201);
    const chargedId = ((await charged.json()) as { data: { id: number } }).data.id;
    finFixture.expenseIds.push(chargedId);
    assert.deepEqual(await dueNow(), [['=Insurance', 20]], 'the expense is payable at once');
    const chargeExpense = (id: number, auth = headers) => jsonPost(`/api/finance/company-expenses/${id}/charge`, {}, auth);
    assert.equal((await chargeExpense(chargedId)).status, 409, 'an expense is charged only once');
    assert.equal((await chargeExpense(simpleExpense.id, staffHeaders)).status, 403, 'STAFF cannot charge an expense');
    assert.equal((await chargeExpense(simpleExpense.id)).status, 201, 'an earlier expense can be charged later');
    assert.equal((await paySimple(20)).status, 201, 'the applicant pays the expense back');
    assert.deepEqual(await dueNow(), [['Bus fare', 5]]);

    const report = async (isCeo: boolean, from?: string, to?: string) => Object.fromEntries((await reportSheets(isCeo, from, to)).map((item) => [item.sheet, (item.data as ({ value: unknown } | null)[][]).map((row) => row.map((cell) => cell?.value))]));
    const ceoReport = await report(true, '2026-12-02', '2026-12-02');
    assert.deepEqual(Object.keys(ceoReport), ['Summary', 'Applicants', 'Money history', 'Expenses']);
    const expenseRows = ceoReport.Expenses!.filter((row) => row[2] === simpleApp.applicationCode);
    assert.deepEqual(expenseRows.map((row) => [row[3], row[7], row[8], row[10], row[11]]), [['=Insurance', 20, 'No', 'Yes', 20]], 'the report keeps to its dates and shows what was paid back');
    assert.ok(!ceoReport['Money history']!.some((row) => row[4] === '=Insurance'), 'an unpaid expense is not money out');
    assert.deepEqual(Object.keys(await report(false)), ['Applicants', 'Money history'], 'STAFF reports leave out CEO sheets');
    assert.ok((await report(false))['Money history']!.slice(1).every((row) => row[3] === 'Received from applicant'), 'STAFF reports list applicant payments only');
    const exported = await fetch(`${base}/api/finance/export?from=2026-12-01&to=2026-12-31`, { headers: staffHeaders });
    assert.equal(exported.status, 200);
    assert.equal(Buffer.from(await exported.arrayBuffer()).subarray(0, 2).toString(), 'PK', 'the report is a real Excel file');
    assert.equal((await fetch(`${base}/api/finance/export?from=2026-12-31&to=2026-12-01`, { headers })).status, 400);
    assert.equal((await fetch(`${base}/api/finance/export`)).status, 401, 'the report needs a sign in');
    console.log('Expense repayment and Excel report checks passed.');
    const thirdDemand = await prisma.demand.create({ data: { agencyCompanyLinkId: activeLink.id, demandReference: `FIN-SMOKE-3-${suffix}`, receivedAt: new Date('2026-01-02'), status: 'ACTIVE' } });
    const thirdPosting = await prisma.jobPosting.create({ data: { demandId: thirdDemand.id, jobTitleId: jobTitle.id, vacancies: 5, salaryAmount: 1000, salaryCurrency: 'NPR', status: 'ACTIVE' } });
    gwFixture.demandIds.push(thirdDemand.id);
    gwFixture.postingIds.push(thirdPosting.id);
    const thirdPrice = await prisma.jobPriceVersion.create({ data: { jobPostingId: thirdPosting.id, standardAmount: 90000, currency: 'NPR', effectiveFrom: new Date('2026-01-01') } });
    gwFixture.priceVersionIds.push(thirdPrice.id);
    const attemptCandidate = await prisma.candidate.create({ data: { candidateCode: `ATT-CAND-${suffix}`, firstName: 'Nopassport', lastName: 'Smoke', phone: `att-${suffix}` } });
    const candidateId019 = attemptCandidate.id;
    gwFixture.candidateIds.push(candidateId019);
    const choices = [activePosting.id, secondPosting.id, thirdPosting.id];
    const attempt = (...ids: number[]) => createApplication({
      candidateId: candidateId019, noPassport: true, preferences: ids.map(jobPostingId => ({ jobPostingId })),
    });
    assert.equal((await attempt()).status, 400);
    assert.equal((await attempt(choices[0], choices[0])).status, 400);
    assert.equal((await attempt(...choices, posting.id)).status, 400);
    for (const resource of ['applications', 'preferences']) {
      assert.equal((await jsonPost('/api/resource/' + resource, { candidateId: candidateId019 }, headers)).status, 403);
    }
    const pendingAttempt = await attempt(...choices);
    assert.equal(pendingAttempt.status, 201);
    const attemptId = (await pendingAttempt.json() as { data: { id: number } }).data.id;
    for (const choice of choices) assert.equal((await attempt(choice)).status, 409);
    const selection = await fetch(base + '/api/intake/applications/' + attemptId + '/select-posting', {
      method: 'POST', headers: json, body: JSON.stringify({ jobPostingId: choices[0] }),
    });
    assert.equal(selection.status, 200);
    const history = () => prisma.applicationJobPreference.findMany({
      where: { applicationId: attemptId }, orderBy: { preferenceOrder: 'asc' },
    });
    const profileUrl = base + '/api/files?profileFor=' + candidateId019;
    const photoHeaders = { ...staffHeaders, 'content-type': 'image/png' };
    assert.equal((await fetch(profileUrl, { method: 'POST', headers: photoHeaders, body: 'invalid' })).status, 400);
    const photo = await fetch(profileUrl, { method: 'POST', headers: photoHeaders,
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') });
    assert.equal(photo.status, 201);
    profileId = (await photo.json() as { data: { id: number } }).data.id;
    for (const actor of [headers, staffHeaders]) {
      const detail = await fetch(base + '/api/intake/applications/' + attemptId, { headers: actor });
      const { data } = await detail.json() as { data: { candidate: { documents: unknown[] } } };
      assert.deepEqual(data.candidate.documents, [{ storedFileId: profileId }]);
      assert.equal((await fetch(base + '/api/files/' + profileId, { headers: actor })).status, 200);
    }
    const other = await fetch(base + '/api/resource/candidates/' + emptyCandidate.id, { headers: staffHeaders });
    assert.deepEqual((await other.json() as { data: { documents: unknown[] } }).data.documents, []);
    const recorded = await history();
    assert.deepEqual(recorded.map(row => row.outcome), ['SELECTED', 'NOT_SELECTED', 'NOT_SELECTED']);
    assert.equal((await attempt(activePosting.id)).status, 409);
    assert.equal((await attempt(secondPosting.id)).status, 201);
    assert.equal((await attempt(thirdPosting.id)).status, 201);
    assert.equal((await attempt(thirdPosting.id)).status, 409);
    await prisma.application.update({ where: { id: attemptId }, data: { status: 'CLOSED_UNSUCCESSFULLY', closedAt: new Date() } });
    assert.equal((await attempt(activePosting.id)).status, 201);
    assert.deepEqual(await history(), recorded);
    console.log('GW-REV-019 preference lifecycle and profile photo checks passed.');


    console.log('API smoke checks passed: role controls, component-free price selection, applicant charges and allocations, itemised settlement, partial-refund limits, and private files.');
  } finally {
    await prisma.candidatePayment.deleteMany({ where: { applicationId: { in: finFixture.applicationIds } } }).catch(() => undefined);
    await prisma.settlementLine.updateMany({ where: { companyExpenseId: { in: finFixture.expenseIds } }, data: { companyExpenseId: null } }).catch(() => undefined);
    await prisma.companyExpense.deleteMany({ where: { id: { in: finFixture.expenseIds } } }).catch(() => undefined);
    await prisma.expenseCategory.deleteMany({ where: { id: { in: finFixture.categoryIds } } }).catch(() => undefined);
    await prisma.application.deleteMany({ where: { id: { in: finFixture.applicationIds } } }).catch(() => undefined);
    await prisma.paymentPlanTemplate.updateMany({ where: { id: { in: finFixture.templateIds } }, data: { status: 'DRAFT' } }).catch(() => undefined);
    await prisma.paymentPlanStage.deleteMany({ where: { paymentPlanTemplateId: { in: finFixture.templateIds } } }).catch(() => undefined);
    await prisma.paymentPlanTemplate.deleteMany({ where: { id: { in: finFixture.templateIds } } }).catch(() => undefined);
    await prisma.application.deleteMany({ where: { OR: [{ candidateId: { in: gwFixture.candidateIds } }, { preferences: { some: { jobPostingId: { in: gwFixture.postingIds } } } }] } }).catch(() => undefined);
    await prisma.candidatePassport.deleteMany({ where: { candidateId: { in: gwFixture.candidateIds } } }).catch(() => undefined);
    await prisma.candidate.deleteMany({ where: { id: { in: gwFixture.candidateIds } } }).catch(() => undefined);
    await prisma.jobPriceVersion.deleteMany({ where: { id: { in: gwFixture.priceVersionIds } } }).catch(() => undefined);
    await prisma.jobPosting.deleteMany({ where: { id: { in: gwFixture.postingIds } } }).catch(() => undefined);
    await prisma.demand.deleteMany({ where: { id: { in: gwFixture.demandIds } } }).catch(() => undefined);
    if (linkedCompanyFixture) {
      await prisma.agencyCompanyLink.delete({ where: { id: linkedCompanyFixture.linkId } }).catch(() => undefined);
      await prisma.company.delete({ where: { id: linkedCompanyFixture.companyId } }).catch(() => undefined);
    }
    if (inactiveFixture) {
      await prisma.application.deleteMany({ where: { candidateId: inactiveFixture.candidateId } }).catch(() => undefined);
      await prisma.candidate.delete({ where: { id: inactiveFixture.candidateId } }).catch(() => undefined);
      await prisma.jobPosting.delete({ where: { id: inactiveFixture.jobPostingId } }).catch(() => undefined);
      await prisma.demand.delete({ where: { id: inactiveFixture.demandId } }).catch(() => undefined);
      await prisma.agencyCompanyLink.delete({ where: { id: inactiveFixture.linkId } }).catch(() => undefined);
      await prisma.overseasAgency.delete({ where: { id: inactiveFixture.agencyId } }).catch(() => undefined);
      await prisma.company.delete({ where: { id: inactiveFixture.companyId } }).catch(() => undefined);
    }
    if (financeFixture) {
      await prisma.auditLog.deleteMany({ where: { entityType: "application", entityId: String(financeFixture.applicationId), action: { startsWith: "APPLICATION_STATUS_" } } });
      const settlement = await prisma.applicationSettlement.findUnique({ where: { applicationId: financeFixture.applicationId }, select: { id: true } });
      if (settlement) {
        await prisma.refundPayment.deleteMany({ where: { settlementId: settlement.id } });
        await prisma.settlementLine.deleteMany({ where: { settlementId: settlement.id } });
        await prisma.applicationSettlement.delete({ where: { id: settlement.id } }).catch(() => undefined);
      }
      const payments = await prisma.candidatePayment.findMany({ where: { applicationId: financeFixture.applicationId }, select: { id: true } });
      await prisma.paymentAllocation.deleteMany({ where: { candidatePaymentId: { in: payments.map((item) => item.id) } } }).catch(() => undefined);
      await prisma.candidatePayment.deleteMany({ where: { applicationId: financeFixture.applicationId } }).catch(() => undefined);
      await prisma.applicationAdditionalCharge.deleteMany({ where: { applicationId: financeFixture.applicationId } }).catch(() => undefined);
      await prisma.application.deleteMany({ where: { candidateId: financeFixture.candidateId } }).catch(() => undefined);
      await prisma.candidatePassport.deleteMany({ where: { candidateId: financeFixture.candidateId } }).catch(() => undefined);
      await prisma.candidate.delete({ where: { id: financeFixture.candidateId } }).catch(() => undefined);
      await prisma.priceComponent.deleteMany({ where: { jobPriceVersionId: financeFixture.priceVersionId } }).catch(() => undefined);
      await prisma.jobPriceVersion.delete({ where: { id: financeFixture.priceVersionId } }).catch(() => undefined);
      await prisma.jobPosting.delete({ where: { id: financeFixture.jobPostingId } }).catch(() => undefined);
      await prisma.demand.delete({ where: { id: financeFixture.demandId } }).catch(() => undefined);
      await prisma.agencyCompanyLink.delete({ where: { id: financeFixture.linkId } }).catch(() => undefined);
      await prisma.overseasAgency.delete({ where: { id: financeFixture.agencyId } }).catch(() => undefined);
      await prisma.company.delete({ where: { id: financeFixture.companyId } }).catch(() => undefined);
    }
    if (profileId) {
      const file = await prisma.storedFile.delete({ where: { id: profileId } });
      await unlink(path.resolve(process.cwd(), env.FILES_DIR, file.storageKey));
    }
    if (uploaded) {
      const storedFile = await prisma.storedFile.findUnique({ where: { id: uploaded.id }, select: { storageKey: true } });
      await prisma.storedFile.delete({ where: { id: uploaded.id } }).catch(() => undefined);
      if (storedFile) await unlink(path.resolve(process.cwd(), env.FILES_DIR, storedFile.storageKey)).catch(() => undefined);
    }
    await prisma.session.deleteMany({ where: { userId: { in: [ceo.id, staff.id] } } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: [ceo.id, staff.id] } } }).catch(() => undefined);
    server.close();
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
