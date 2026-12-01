import assert from 'node:assert/strict';
import { candidateSearchWhere } from '../src/lib/candidateSearch';
import { decryptPassport } from '../src/lib/passport';

const permitted = candidateSearchWhere('AB123456', true, ['NP', 'IN', 'PH']);
assert.ok(permitted);
const terms = (permitted as { OR: Array<Record<string, unknown>> }).OR;
assert.ok(terms.some((term) => term.candidateCode !== undefined), 'candidate code search is included');
const passport = terms.find((term) => term.passports !== undefined) as { passports: { some: { passportLookupHash: { in: string[] } } } } | undefined;
assert.equal(passport?.passports.some.passportLookupHash.in.length, 3, 'passport lookup checks each configured issuing country hash');

const withoutPermission = candidateSearchWhere('AB123456', false, ['NP', 'IN']);
assert.ok(withoutPermission);
assert.ok(!(withoutPermission as { OR: Array<Record<string, unknown>> }).OR.some((term) => term.passports !== undefined), 'passport lookup remains permission-gated');

const name = candidateSearchWhere('Mina Gurung', false);
assert.ok(name);
assert.ok(JSON.stringify(name).includes('mina') && JSON.stringify(name).includes('gurung'), 'multiword name searches include every name word');
assert.equal(decryptPassport('DEMO-CIPHERTEXT-001'), null, 'legacy placeholder ciphertext returns null instead of throwing');
console.log('Candidate search smoke checks passed: names, codes, multi-country passport hashes, CEO gating, and safe decryption.');
