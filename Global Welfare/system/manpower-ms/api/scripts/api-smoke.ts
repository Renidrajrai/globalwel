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

  let uploaded: { id: number; storageKey: string } | null = null;
  let inactiveFixture: { agencyId: number; companyId: number; linkId: number; demandId: number; jobPostingId: number; candidateId: number } | null = null;
  let linkedCompanyFixture: { companyId: number; linkId: number } | null = null;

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
    uploaded = ((await upload.json()) as { data: { id: number; storageKey: string } }).data;
    const download = await fetch(`${base}/api/files/${uploaded.id}`, { headers });
    assert.equal(download.status, 200, 'private file download');
    console.log('API smoke checks passed: auth, roles, catalogue, finance, analytics, availability, and private files.');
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
    if (uploaded) {
      await prisma.storedFile.delete({ where: { id: uploaded.id } }).catch(() => undefined);
      await unlink(path.resolve(process.cwd(), env.FILES_DIR, uploaded.storageKey)).catch(() => undefined);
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
