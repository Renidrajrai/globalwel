import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { ROLES } from '../src/rbac/catalog';
import { formatDemandReference, nextDemandReference } from '../src/lib/demandReference';
import { demandBody, priceInput } from '../src/routes/catalogue';

assert.deepEqual(ROLES.map((role) => role.code), ['CEO', 'STAFF']);
assert.equal(formatDemandReference(2026, 'ABCDEF12'), 'DMD-2026-ABCDEF12');
assert.match(nextDemandReference(), /^DMD-\d{4}-[0-9A-F]{8}$/);
const price = { standardAmount: 100, currency: 'NPR', effectiveFrom: '2026-01-01', effectiveTo: null, notes: null };
assert.equal(priceInput.safeParse(price).success, true, 'Prices can be created without components.');
assert.equal(priceInput.safeParse({ ...price, standardAmount: -1 }).success, false, 'Prices cannot be negative.');
const demand = { linkId: 1, receivedAt: '2026-01-01', expiresAt: null, status: 'ACTIVE', postings: [{ jobTitleId: 1, destinationCountryId: null, vacancies: 1, salaryAmount: 0, salaryCurrency: 'NPR', price }] };
assert.equal(demandBody.safeParse(demand).success, true, 'One job posting is accepted per demand.');
assert.equal(demandBody.safeParse({ ...demand, postings: [...demand.postings, ...demand.postings] }).success, false, 'Multiple postings are rejected.');
console.log('Catalogue smoke checks passed: roles, demand references, one posting per demand, and component-free price validation.');
