# Finance and Payments

**Verified implementation.** FinancePage (`/finance`) and ApplicationWorkspacePage (`/applications/:id/stats`) combine resource reads with dedicated finance actions. Every finance record is written only through the dedicated [[Finance API]] routes; the generic resource router reads them (GW-FIN-001 WP1). A plan template has percentage stages. Templates and stages are CEO-only settings; a template is saved as a draft and becomes active only through the CEO Activate action, which requires a total of 100%. Creating an application's plan requires an agreed amount, exactly one active template matching currency and amount and no existing plan. Installments preserve stage and amount snapshots. A separate trigger records that an installment has become due. If more than one active template matches, plan creation is refused with a request for the CEO to review template ranges; there is no template choice yet. Screens show a payment part's milestone status (pending/triggered) and, separately, its payment progress (Unpaid, Partly paid, Paid, Nothing due, or Review when more than due), calculated from allocations. The stored status is not changed by payments.

**Receipt workflow.** Staff or CEO record the amount, currency and allocations. An allocation targets an installment or additional charge. The handler validates ownership, currency, approved-charge status, total received and remaining obligation before recording the payment. Over-allocation returns 409. Additional charges have their own approval and payment state. A receipt is an accounting record. No external collection gateway was identified.

**Refund workflow.** CEO creates a settlement against an application, snapshots receipts, subtracts retained line amounts and can edit the draft. A deduction line can keep a link to the same-application, same-currency company expense it recovers (API only; no picker on screen yet). Approval precedes refund recording. Currency must match and cumulative refunds cannot exceed the approved amount. Editing an approved settlement or recording an excess refund returns 409.

**Commission and expenses.** CEO records a commission for the application's referral partner and records payouts against it. Payouts and new expenses must be greater than zero with at most two decimals. The CEO records a later expense payment (status, date, method, reference, receipt) through `PATCH /api/finance/company-expenses/:id` (Record payment row action on Company expenses; fields not sent are kept). Templates can be archived; stages of an active template cannot be changed until it is returned to draft. The database checks cumulative payouts. Screens show agreed, paid and remaining commission from payout records; the stored commission status is unchanged. The CEO totals cover applications only and are not a cash balance or profit. Expense entry checks an active category and whether its scope requires or prohibits an application. CEO-only summary fields and routes differ from staff-visible application payment information. Check [[Resource Permissions]] for generic endpoints in addition to [[Finance API]].

Not yet supported (owner/accountant decisions in [[Finance-owner-decisions-2026-12-18]]): money received before any obligation exists (B-001), payer per agreement, supplier bills paid in parts, cash and bank accounts and reconciliation, tax invoices, and who approves additional charges (Staff can currently create approved charges).

API smoke includes payment/refund requests and access checks. SQL tests exercise underlying integrity. The presence of these scripts is not a test run.

## Source references

[FinancePage.tsx](<../../web/src/pages/finance/FinancePage.tsx>) · [paymentAmounts.ts](<../../web/src/pages/finance/paymentAmounts.ts>) · [finance.ts](<../../api/src/routes/finance.ts>) · [resources.ts](<../../api/src/routes/resources.ts>) · [tests.sql](<../../db/tests.sql>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)

## 2026-12-19 · GW-REV-019

The Finance tab groups totals, plan setup, parts, receipts and additional charges. Settlement and partner payments remain CEO only. Unpriced attempts show a prompt to select a job. The global finance module is unchanged. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].

## 2026-12-23 · Finance page review

- Page layout: Overview (CEO) · Transactions · Payment plans · Company & partners, with sub-tabs; staff visibility unchanged.
- Templates gain Return to draft, Archive and Edit (draft only); stages and expense categories gain Edit. An empty optional number in any form is now sent as null, not 0 (a blank template maximum used to save 0 and match nothing).
- Currency and payment method are dropdowns on finance forms (UI guidance only; the supported currency list is still FIN-D12). Expense payment status accepts only UNPAID or PAID.
- Receipts are refused once the application's refund calculation is approved; approval is refused if receipts changed since the draft was calculated.
- Agent-payment overpayment returns 409 before the database trigger; agreed agent amounts, receipts, allocations, charges, refunds and deduction lines must have at most two decimals.
- Record refund lists approved refund calculations only.
- Migration order fixed 2026-12-23: the trigger fix is now `20261128_fix_trigger_variables`, so it runs after `20261127_init_v1_1` on an empty database (verified with `prisma migrate deploy` on a scratch database). The dev database's `_prisma_migrations` row was renamed to match; other existing databases need the same one-row rename before their next deploy.
- Still not supported: reversal of a posted payment, refund or agent payment; cancelling an approved refund calculation; numbered printable money receipts; settlement expense picker on screen.
- Code review 2026-12-23: payments and additional charges are refused on closed applications; Staff can no longer download expense or refund receipt files (CEO-only, like the records).

## 2026-12-25 · Simpler finance page

Supersedes the page layout described on 2026-12-23. The owner decided the Finance page covers application money only, not overall company costs.

- Three tabs: Applicants (balance per application, Record payment, Add expense), Money history (every movement, what it was for and who recorded it) and Settings (CEO: plans, stages, expense categories). Staff see the first two, without expenses, agent payments or refunds.
- Recording a payment needs only an amount. It fills plan stages in order, then approved charges, and the form shows the split before saving. Staff can instead choose one stage or charge. A priced application without a plan gets the matching plan with its first payment.
- Charges, stage triggers, refund calculations, refunds and agent payments are managed on the application's Finance tab, which now also lists its expenses for the CEO.
- Company-wide expenses already recorded stay in the database but no screen shows them. The API still accepts them.
- B-001 is unchanged: money cannot be recorded before the final job sets a price, unless an approved charge exists.

### One expense, two records

- Screens show one Expenses list. Underneath, `company_expense` is what the company spent and a linked `application_additional_charge` is what the applicant pays back. The CEO answers "Does the applicant pay this back?" when adding an expense, or uses Charge applicant later. Existing records were not changed or linked.
- Staff add an expense the applicant pays (a charge) and do not see company costs. Staff can still approve charges; FIN-D5 remains open.
- A charge cannot be approved on a closed application or after an approved refund calculation. A refund calculation cannot deduct the same linked expense twice or for more than its cost.
- Export to Excel is on the Finance page for a chosen period. See [[Finance API]].
- Finance tables fit their space without sideways scrolling and become cards on narrow screens (`data-table-fit`).
