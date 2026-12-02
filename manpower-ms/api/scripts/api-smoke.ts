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

    for (const endpoint of ['/api/auth/me', '/api/resource/countries?pageSize=1', '/api/catalogue/options', '/api/finance/overview', '/api/analytics/summary', '/api/analytics/application-performance', '/api/analytics/applications?q=smoke']) {
      const response = await fetch(`${base}${endpoint}`, { headers });
      assert.equal(response.status, 200, `CEO GET ${endpoint}`);
    }

    assert.equal((await fetch(`${base}/api/resource/countries?pageSize=1`, { headers: staffHeaders })).status, 200, 'STAFF ordinary resource read');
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
    const selected = await fetch(`${base}/api/intake/applications/${financeApplication.id}/select-posting`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ jobPostingId: activePosting.id }) });
    assert.equal(selected.status, 200, 'component-free standard price can be selected');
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
