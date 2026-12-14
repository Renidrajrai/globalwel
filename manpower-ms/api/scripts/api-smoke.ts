import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import 'dotenv/config';
import { app } from '../src/app';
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

  let uploaded: { id: number } | null = null;
  let inactiveFixture: { agencyId: number; companyId: number; linkId: number; demandId: number; jobPostingId: number; candidateId: number } | null = null;
  let linkedCompanyFixture: { companyId: number; linkId: number } | null = null;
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
    const financeCandidate = await prisma.candidate.create({ data: { candidateCode: `FIN-CAND-${suffix}`, firstName: 'Finance', lastName: 'Smoke', phone: `fin-${suffix}` } });
    const currentPassportNumber = `NP${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    await prisma.candidatePassport.create({ data: { candidateId: financeCandidate.id, storedFileId: uploaded.id, passportNumberCipher: encryptPassport(currentPassportNumber), passportLookupHash: passportHmac(currentPassportNumber), issueDate: new Date('2024-01-01'), expiryDate: new Date('2034-01-01'), isCurrent: true } });
    const appCreate = await fetch(`${base}/api/intake/applications`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ candidateId: financeCandidate.id, currency: 'NPR', preferences: [{ jobPostingId: activePosting.id }] }) });
    assert.equal(appCreate.status, 201, 'finance smoke application creation');
    const financeApplication = ((await appCreate.json()) as { data: { id: number } }).data;
    const explicitNoPassport = await fetch(`${base}/api/intake/applications`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ candidateId: financeCandidate.id, currency: 'NPR', usedPassportId: null, noPassport: true, preferences: [{ jobPostingId: activePosting.id }] }) });
    assert.equal(explicitNoPassport.status, 201, 'explicit no-passport selection is accepted despite a current passport');
    const heldApplication = ((await explicitNoPassport.json()) as { data: { id: number; status: string; holdReason: string | null; usedPassportId: number | null } }).data;
    assert.equal(heldApplication.status, 'ON_HOLD', 'explicit no-passport application is held');
    assert.equal(heldApplication.holdReason, 'No passport on file', 'hold reason is recorded');
    assert.equal(heldApplication.usedPassportId, null, 'current passport is not silently attached');
    const contradictoryNoPassport = await fetch(`${base}/api/intake/applications`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ candidateId: financeCandidate.id, currency: 'NPR', usedPassportId: 1, noPassport: true, preferences: [{ jobPostingId: activePosting.id }] }) });
    assert.equal(contradictoryNoPassport.status, 400, 'contradictory passport selection is rejected');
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
    const batchWhere = { applicationId: { in: applicationIds }, scheduledAt: new Date(batch.scheduledAt) };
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
    const genericClose = await fetch(base + '/api/resource/applications/' + financeApplication.id, {
      method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(completed),
    });
    assert.equal(genericClose.status, 403);
    assert.equal((await prisma.application.findUniqueOrThrow({ where: { id: financeApplication.id } })).closedAt, null);
    console.log('Application closure rejection checks passed.');

    const interviewPath = `/applications/${financeApplication.id}/interviews`;
    const start = '2026-12-04T18:15:00.000Z';
    const end = '2026-12-05T18:15:00.000Z';
    const listParams = new URLSearchParams({ from: start, to: end, q: financeCandidate.phone, pageSize: '1' });
    const listPath = () => '/interviews?' + listParams.toString();

    await requestInterview(listPath(), 401, { origin });
    const options = await requestInterview('/interview-options?q=' + encodeURIComponent(financeCandidate.phone), 200, headers);
    assert.deepEqual(options.data.map((option: { id: number }) => option.id), [heldApplication.id, financeApplication.id]);
    const option = options.data[1];
    assert.equal(option.status, (await prisma.application.findUniqueOrThrow({ where: { id: financeApplication.id } })).status);
    assert.equal(option.selectedJobPostingId, activePosting.id);
    assert.equal(option.candidate.id, financeCandidate.id);
    assert.equal(option.candidate.phone, financeCandidate.phone);
    assert.equal('currency' in option, false);
    assert.deepEqual(option.preferences, [{
      jobPostingId: activePosting.id, preferenceOrder: 1,
      jobPosting: {
        id: activePosting.id, jobTitle: { name: jobTitle.name },
        demand: { demandReference: activeDemand.demandReference, link: { company: { name: activeCompany.name }, agency: { name: activeAgency.name } } },
      },
    }]);
    const applicationCode = option.applicationCode as string;
    assert.equal((await requestInterview('/interview-options?q=' + encodeURIComponent(applicationCode), 200)).data[0].id, financeApplication.id);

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

    const settlementResponse = await fetch(`${base}/api/finance/settlements`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ applicationId: financeApplication.id, reason: 'Cancellation before departure', currency: 'NPR', lines: [{ deductionType: 'Medical', description: 'Medical processing', retainedAmount: 200 }, { deductionType: 'Documents', description: 'Document processing', retainedAmount: 300 }] }) });
    assert.equal(settlementResponse.status, 201, 'settlement supports multiple itemised lines without a payment plan');
    const settlement = ((await settlementResponse.json()) as { data: { id: number; refundDue: string } }).data;
    assert.equal(Number(settlement.refundDue), 2000, 'refund due equals actual receipts less deductions');
    assert.equal((await fetch(`${base}/api/finance/settlements/${settlement.id}/approve`, { method: 'POST', headers })).status, 200, 'CEO can approve settlement');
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
    console.log('API smoke checks passed: role controls, component-free price selection, applicant charges and allocations, itemised settlement, partial-refund limits, and private files.');
  } finally {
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
