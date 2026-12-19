# GW-FIN-001 — Finance Integrity and Workflow

**Status:** WP0 and WP1 done (18 Dec 2026); WP2 partly done; WP2A–WP6 need owner/CA decisions  
**Priority:** Critical  
**Difficulty:** Hard, staged  
**Created:** 18 December 2026  
**Module:** Finance and Payments  
**Repository:** `Renidrajrai/globalwel`  
**Active code root:** `manpower-ms/`  
**Assessment:** [[Global Welfare - Finance System Assessment 2026-12-18]]  
**Related:** B-001, B-002, GW-REV-017

## 1. Objective

Make Global Welfare's recruitment finance reliable, understandable, auditable and aligned with how the agency actually receives money, pays suppliers, manages worker/employer obligations and handles refunds and commissions.

The first priority is not a complete accounting rewrite. It is to close verified financial-control gaps and make existing amounts/statuses trustworthy. New schema and accounting features require owner/CA decisions first.

## 2. Business boundary

Global Welfare currently has an application-level finance subledger. It does not yet have a general ledger, bank reconciliation, full sales invoice/receivables model, supplier bills with multiple payment rows or cash/bank account balances.

Do not describe existing lifetime figures as profit, company cash or statutory financial statements.

## 3. WP0 — Mandatory read-only reconnaissance

- Inspect branch, status, local uncommitted changes and latest commit.
- Compare local FinancePage, finance routes, resource registry, Prisma schema, active SQL, API smoke tests and Obsidian docs against this assessment.
- Trace every financial UI action to its exact API route and resource permission.
- Verify CandidatePayment generic CRUD, template/stage generic CRUD, activation endpoint, settlement/refund/commission/expense generic CRUD, and STAFF access.
- Confirm installment and commission status after partial/full payouts using controlled development fixtures or read-only inspection; do not print real user financial data.
- Confirm the refund approval URL and SettlementLine companyExpenseId persistence path.
- Inspect the payment-template multi-match contract and B-001.
- Confirm active database migration status only against a known development DB; do not change data.
- Return findings with file paths, line references, exact current behaviour, test coverage and discrepancies.
- Stop. Do not edit any code or Obsidian file during WP0.

## 4. Implementation packages (only after explicit approval)

| WP | Work | Gate |
|---|---|---|
| WP1 | Close generic financial write bypasses; enforce CEO-only template/stage settings and activation; repair settlement-approval route; add role/API tests | Can begin after WP0 review; minimise schema work |
| WP2 | Correct financial statuses, expense/settlement linking, charge approval and payment-plan template selection contract | Requires local proof and owner approval for approval policy |
| WP2A | If VAT-registered, add CA-reviewed supplier tax-invoice ageing/report support for VAT Ordinance 2083 section 17(9) | Requires CA confirmation of scope, effective date, partial payments and exception logic |
| WP3 | Reporting accuracy: date range, currency separation, paid vs incurred, agreed vs paid commission, clear operational metrics | Preserve existing calculations; no profit claims |
| WP4 | Design owner-approved advances/unapplied receipts, payer model, accounts and vendor partial payments | Requires FIN-D1–D7 decisions; schema migration likely |
| WP5 | Cash/bank accounts, statement import/matching, monthly reconciliation and ageing | Requires account list, CA process and access policy |
| WP6 | Tax invoice/VAT/TDS and accounting-system integration or general ledger | Requires CA/legal confirmation; separate project if full GL |

Never implement all WPs in one run. Stop and report after each authorised WP.

## 5. Initial high-priority acceptance criteria

- [ ] STAFF cannot create or mutate posted CandidatePayment records through generic resource endpoints.
- [ ] STAFF cannot create/update payment-plan templates or stages if CEO-only settings remain the policy.
- [ ] STAFF cannot activate a payment-plan template through the dedicated endpoint.
- [ ] All financial lifecycle mutations use dedicated validated routes; generic resource CRUD cannot bypass them.
- [ ] The FinancePage settlement approval action calls the actual registered route and succeeds in browser/API verification.
- [ ] Multiple matching payment-plan templates are either prevented through an explicit non-overlap rule or can be explicitly selected through a real endpoint/UI contract; no impossible “choose explicitly” 409 remains.
- [ ] Installment display state reflects allocated amount: unpaid, partially paid, paid; due/trigger state remains distinct from paid state.
- [ ] Commission display state reflects payouts: unpaid, partially paid, paid; SQL payout ceiling remains.
- [ ] SettlementLine companyExpenseId is retained if the approved workflow uses it; do not infer deduction eligibility from the relation alone.
- [ ] Additional-charge approval rights are explicit and tested.
- [ ] Company expense amount must be positive and payment states are controlled/consistent.
- [ ] Existing SQL payment allocation, same-application, refund and commission protections remain intact.
- [ ] Existing CEO-only access remains protected by API tests.
- [ ] Web build, API typecheck, API smoke and SQL tests pass, or every NOT RUN is explained.
- [ ] Obsidian Finance module/API/resource permissions/development history are updated to reflect verified behaviour.

## 6. Owner decisions

Track FIN-D1 to FIN-D12 in [[Finance owner decisions - 2026-12-18]]. In particular, B-001 (advance receipts before plan creation) remains blocked until the owner/accountant confirms payer, legal basis and handling as unapplied customer credit.

## 7. Safety and scope restrictions

- Work only in `manpower-ms/`; never edit `Global Welfare/system/manpower-ms/`.
- No production database access, reset, seed, truncate or historical record cleanup.
- Do not weaken active SQL constraints.
- Do not modify Job Order price calculation, `JobPriceVersion` snapshots, worker salary, recruitment price semantics, or global finance data without an approved finance package.
- Do not hard-code statutory fee caps, TDS or VAT from news reports. The VAT Ordinance 2083 section 17(9) may require a supplier tax-invoice 180-day ageing control if the company is VAT-registered; verify with the CA before implementation.
- Do not issue statutory tax invoices until the accountant confirms legal status and IRD software approval requirements.
- Preserve dirty working-tree changes. Never reset, clean, stash or switch branches destructively.
- No full double-entry ledger without owner and CA approval.
- Never commit database dumps, uploads, passport numbers, bank credentials or secrets.

## 8. Completion record

- Verification status: WP0 read-only audit done 18 Dec 2026 against the local working tree, cross-checked in two Codex review rounds. All 14 assessment findings confirmed except as noted below. Additional findings: generic application create accepted price snapshot fields; a stage could be moved out of an active template (the SQL total check only covers the new template); two inactive wrong outer URLs on FinancePage (forms used the correct path).
- WPs completed: WP1 in full; from WP2 only items needing no owner decision (settlement expense link, positive amounts, derived payment progress display, accurate multiple-template message). Overview relabelled (WP3 wording only, no calculation change).
- Files changed: `api/src/routes/resources.ts`, `api/src/routes/finance.ts`, `api/scripts/api-smoke.ts`, `web/src/pages/finance/FinancePage.tsx`, `web/src/pages/finance/RefundCalculationDialog.tsx`, `web/src/pages/finance/paymentAmounts.ts`, `web/src/pages/applications/ApplicationDetailPage.tsx`.
- API/security changes: generic writes removed from candidate-payments, settlements, settlement-lines, refund-payments, partner-commissions, commission-payments, company-expenses; templates and stages CEO-only; template status other than DRAFT refused on the generic route; stage template reassignment refused; generic application create refuses selectedJobPostingId, priceVersionId, agreedBaseAmount, agreedTotalSnapshot; activation requires CEO; commission payouts and new company expenses must be > 0 with at most two decimals; settlement lines save a validated `companyExpenseId` (same application and currency), checked before draft lines are replaced.
- Database/migration changes: none. No data changed.
- Tests run: `npm run test:api` PASS (new GW-FIN-001 checks included); `npm run db:test` PASS; API `tsc --noEmit` PASS; web `npm run build` PASS. Browser verification: NOT RUN.
- Obsidian notes updated: Finance and Payments, Finance API, Resource Permissions, Development History, this note, B-001.
- Not changed on purpose: STAFF may still create approved additional charges (FIN-D5 open; existing smoke test expects it); stored installment and commission status values (display derives progress only); expense `paymentStatus` stays free text; migration order concern (FIN-15) untouched; overlapping templates still refused without a choice (selection policy open).
- Review rounds: Codex review of the implementation found float-based cent validation (fixed with exact decimal checks and a DECIMAL(14,2) range limit), mixed-currency commission display (now shows Review required) and weak tests (strengthened). `/code-review` found: templates could no longer be archived (ARCHIVED now allowed), no way to record an expense payment after generic writes closed (added CEO-only `PATCH /api/finance/company-expenses/:id`, payment fields only), and stage edits on an active template failed as a server error (now a clear 409). Not changed: editing min/max of an active template is still allowed (pre-existing; can create overlaps); commission status and settlement cancellation have no update route (FIN-D10 / no existing workflow).
- Remaining risks and owner decisions: FIN-D1–D13 all open. B-001 stays blocked. Settlement PUT replaces all lines, so an older client that omits `companyExpenseId` unlinks it. Two `api-smoke-` users created 18 Dec 07:50 UTC by an earlier run remain in the development database.
