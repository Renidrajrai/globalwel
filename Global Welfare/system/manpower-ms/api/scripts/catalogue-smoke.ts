import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { ROLES } from '../src/rbac/catalog';
import { formatDemandReference, nextDemandReference } from '../src/lib/demandReference';
import { sumComponents } from '../src/lib/catalogueRules';

assert.deepEqual(ROLES.map((role) => role.code), ['CEO', 'STAFF']);
assert.equal(formatDemandReference(2026, 'ABCDEF12'), 'DMD-2026-ABCDEF12');
assert.match(nextDemandReference(), /^DMD-\d{4}-[0-9A-F]{8}$/);
assert.equal(sumComponents([{ amount: new Prisma.Decimal('10.25') }, { amount: new Prisma.Decimal('4.75') }]).toString(), '15');
console.log('Catalogue smoke checks passed: two roles, demand references, and price component totals.');
