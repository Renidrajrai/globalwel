# Global Welfare — Finance System Assessment

**Assessment date:** 18 December 2026  
**Repository:** `Renidrajrai/globalwel`  
**Branch reviewed:** `master`  
**Reference commit:** `3f74cbcf0764c7ed9f939c78f269e9bd3f507a06`  
**Active application root:** `manpower-ms/`  
**Scope:** Finance page, application-level finance, API, resource permissions, Prisma models, SQL integrity constraints, tests, Nepal tax and foreign-employment requirements, and comparable finance workflows.

> This is a product and technical assessment, not accounting, tax or legal advice. A Nepal-registered chartered accountant and, where necessary, a foreign-employment legal adviser must confirm the entity's accounting framework, tax treatment, fees and worker/employer charging rules before those rules are automated.

## 1. Executive assessment

Global Welfare already has a useful recruitment-finance foundation. It stores application payment plans, installment obligations, incoming receipts, allocations, application-specific additional charges, company expenses, settlements, refunds, referral commissions and commission payments. PostgreSQL triggers protect several important money constraints, including fully allocated receipts, allocation ceilings, same-application allocation, refund ceilings and commission payout ceilings.

However, the current `/finance` area is **an operational recruitment-finance subledger**, not a complete accounting system. It does not currently maintain a chart of accounts, cash/bank account balances, a general ledger, customer invoices, supplier bills with partial vendor-payment records, or bank reconciliations. Its CEO overview is a small lifetime summary, not a profit-and-loss statement, balance sheet or cash-flow statement.

That distinction matters. A payment received is not automatically revenue; an expense entered is not necessarily cash already paid; an agreed referral commission is not the same as a commission payout; and money collected for statutory or third-party purposes may be a pass-through or liability rather than agency income. The existing figures must not be labelled as profit or cash-on-hand.

### Recommended direction

1. **Stabilise the finance controls already present.** Close the generic-resource write paths that bypass dedicated financial workflows, enforce the intended CEO/STAFF boundary on settings, repair the broken settlement-approval action, and correct finance record status and linking defects.
2. **Make operational finance complete enough for daily recruitment work.** The system should show what is owed, what has actually been received, what is allocated, what remains unallocated, what the agency owes to suppliers/partners, what refunds are due, and which evidence supports each amount.
3. **Add cash/bank account tracking and reconciliation only after confirming how the business receives and pays money.** A payment method text field is not a cashbook or bank ledger.
4. **Do not build a full general ledger by accident.** Decide with the accountant whether Global Welfare should remain an operational subledger and export/integrate with the accountant's bookkeeping system, or whether it is intended to become the official accounting system. Full double-entry accounting is a separate project.
5. **Do not hard-code recruitment fee caps, TDS or VAT rates from media reports.** Track the new supplier-invoice 180-day VAT input-credit timing where relevant, but have the CA confirm application and exceptions. Store effective-dated rules and evidence only after a qualified person confirms the current legal position.

## 2. How the finance system should work

A professional recruitment finance workflow needs to keep the following records connected but distinct.

### 2.1 Commercial agreement and who owes the money

For every selected recruitment opportunity, retain the existing selected job posting and its agreed recruitment-price snapshot. The current distinction is important:

- `JobPosting.salaryAmount` and `salaryCurrency` describe the worker's salary, not the agency's recruitment fee.
- `JobPriceVersion.standardAmount` is the recruitment price for the posting.
- `Application.agreedBaseAmount` / `agreedTotalSnapshot` snapshot the agreed recruitment price when the final posting is selected.
- `ApplicationAdditionalCharge` represents an additional amount charged against a specific application (for example, a repeat medical charge where the contract and rules allow it).
- `CompanyExpense` represents a cost incurred by Global Welfare. It is not automatically the same thing as a charge recoverable from a worker.

Before building invoices or customer balances, the owner must decide who is contractually responsible for the recruitment amount: the Nepali worker, overseas employer/company, overseas agency, or a different party depending on the demand, country and contract. The current system is strongly application/candidate-payment centred and does not model employer receivables.

A demand letter, employment contract or other approved agreement should be the evidence for the payer, promised amount, reimbursable cost, currency, timing and any deductions. The finance system should store the agreement/reference and party rather than infer the payer from a job title or from the fact that an application exists.

### 2.2 Separate agency revenue, pass-through money and operating costs

Use separate categories and reports for:

- **Agency revenue / service charge:** an amount the agency is entitled to retain under the applicable agreement and law.
- **Employer/client receivable:** money an overseas employer or client owes to Global Welfare, if that is part of the business model.
- **Worker/applicant receivable:** money the worker is contractually and legally required to pay.
- **Statutory or third-party pass-through:** for example, insurance, medical testing, orientation, Social Security Fund, Welfare Fund, visa, ticket or other costs collected to pay another party or government-related obligation. Do not automatically count these amounts as agency revenue.
- **Application direct cost:** a genuine cost incurred to process a particular application, such as repeat medical processing, when appropriately supported.
- **Company overhead:** rent, utilities, office salaries, software and other general costs not attributable to a particular application.
- **Referral commission / partner payable:** an amount owed to a referral partner under an agreed commission arrangement. An agreed amount and the cash paid are different values.

One real cost must not be counted twice. For example, a repeat medical can be recorded as a medical-provider expense and, where the agreement/law permits, separately as an approved application charge. The expense is the agency's cost; the charge is the worker/employer's obligation to the agency. The system should link the two records for traceability but must not assume that every expense can be passed on.

### 2.3 Money coming in — expected workflow

1. Identify the payer and the underlying application, invoice/obligation or advance.
2. Record the actual receipt: amount, currency, date/time, payer, payment method, reference, destination cash/bank account, person recording it and proof/receipt attachment.
3. Generate a unique internal receipt number. If a statutory tax invoice is required, generate it only through a legally approved invoice process; do not label a normal internal receipt as a tax invoice.
4. Allocate the receipt to one or more valid outstanding obligations. Show remaining due on each target and prohibit over-allocation.
5. If there is money received before a final price/payment plan exists, store it as an **unapplied advance / customer credit** only after the owner approves this business rule. Do not invent a dummy installment or force a fake allocation. Later apply all or part of the advance to the correct obligation, preserving the original receipt and recording the allocation date and actor.
6. Calculate balances from immutable receipts and allocation rows. A payment receipt should not be edited to move its application or change its amount after posting; corrections should use a controlled reversal/refund/re-allocation process with an audit reason.

The existing Blocked Task B-001 already asks whether money can be received before a payment plan exists. The recommended operational pattern is to support a genuine advance/unapplied amount, separate from an invoiced obligation, and later apply it to the appropriate obligation. Zoho Books documents this pattern: record a customer advance, then apply its credit to a later invoice. This is a workflow benchmark, not a legal determination that every Global Welfare receipt may be accepted in advance. The owner and accountant must approve the payer, receipt classification and any applicable employment-law restrictions first.

### 2.4 Money going out — expected workflow

For a supplier, medical provider, insurer, orientation provider, airline, visa-service provider or other business payee:

1. Record the bill/expense with supplier, description, expense category, application/demand link if relevant, currency, invoice/reference, date incurred, due date, tax invoice details where applicable, and supporting file.
2. Approve the obligation under an explicit approval rule.
3. Record one or more payments against it. A supplier bill may be unpaid, partially paid or paid; each payout has its own date, account, method, reference, recorder and proof.
4. Compute the remaining payable from the bill amount less all valid payment rows.
5. Preserve the source bill and payment history. Do not overwrite a bill to make an old payment disappear.

The current `CompanyExpense` model contains one `paymentStatus`, one `paidAt`, one method and one reference. It cannot represent a reliable history of multiple partial payments to a supplier. This is a genuine model limitation if Global Welfare pays suppliers in instalments or settles one vendor in multiple transfers.

### 2.5 Referral commissions

A commission should record the agreed amount, partner, currency, application, basis/rule, approval, and the event/date when it becomes payable. Each payout should be a separate payment record. The display state should be derived from the total paid versus the agreed amount:

- Not due / pending approval (if the business rule uses a payable trigger)
- Due / unpaid
- Partially paid
- Paid
- Reversed / cancelled only through a controlled correction

Do not mark an agreed commission as paid just because a commission record exists. Keep the SQL limit that prevents total payouts exceeding the agreed commission. Confirm whether commission is due at application creation, selection, visa issuance, departure, joining or another agreed event before making that rule automatic.

### 2.6 Refunds and application settlement

A refund should be a controlled, itemised settlement process:

1. Identify the application and the amount actually received, with original receipt references.
2. Identify each deduction with a reason, amount, source evidence and (where it represents an actual cost) link to the relevant company expense.
3. Verify that the deduction is permitted by the signed agreement and current rules; do not assume every internal cost is automatically deductible.
4. Calculate the refund due, review and approve it under the CEO control.
5. Record one or more actual refund payouts with method, destination account, date, reference, receipt and recorder.
6. Show the outstanding refund after partial payouts; do not allow cumulative refunds above the approved amount.

A refund calculation is not the same as a refund payment. The user interface should name these separately. Existing SQL refund ceilings are valuable and must remain.

### 2.7 Cash and bank control

Every incoming or outgoing money movement should be attached to a real destination/source account:

- Cash on hand (and optionally cash drawer/branch if needed)
- Each company bank account, with currency
- Other approved accounts (for example, a foreign-currency account)

For each account, track opening balance, account currency, transaction ledger, transfers between accounts, and statement balance. At least monthly, a responsible person should reconcile the statement opening/closing balance against recorded entries, match imported statement lines to receipts/payouts, identify unmatched/duplicate items, document adjustments and obtain review. A reconciled period should be locked from casual edits.

Do not claim that the company has a real bank balance until opening balances, all transactions, transfers and reconciliation are supported. No bank integration or statement import was identified in the current repository; a first implementation can use a manual statement upload/import and matching workflow.

### 2.8 Reporting and dashboard

A CEO dashboard should be period-filtered and currency-separated. Useful measures include:

- Receipts collected during the period (cash received, not automatically income)
- Amount allocated versus unapplied advances/credits
- Outstanding worker/client receivables and aging (not yet due, 1–30 days, 31–60 days, over 60 days)
- Supplier bills/payables due and overdue
- Company expenses incurred versus expenses actually paid
- Referral commissions agreed, due, paid and remaining
- Refunds approved, paid and remaining
- Cash/bank account balances and unreconciled items once account tracking exists
- Applications/demands with incomplete financial records

Show each currency separately. Do not add NPR, EUR, USD, RON or other currencies into one grand total without a documented exchange-rate source, rate date and conversion method.

Do not label `receipts minus all expenses` as profit. Profit requires an agreed revenue-recognition policy, complete expenses, timing/accrual treatment, tax handling and (if statutory books are required) double-entry accounting. Until that exists, call the figures **operational receipts, application balances, payables and expenses**, not profit or a financial statement.

## 3. Existing Global Welfare finance architecture

### 3.1 Current front-end

- `manpower-ms/web/src/pages/finance/FinancePage.tsx` — main `/finance` page; grouped navigation for receipts/payments, application plans, installments, additional charges, company expenses, expense categories, CEO settlement/refund screens, partner-agent payments, templates/stages and overview.
- `manpower-ms/web/src/pages/finance/RecordPaymentDialog.tsx` — allocates a recorded receipt across eligible installments or approved charges.
- `manpower-ms/web/src/pages/finance/RefundCalculationDialog.tsx` — creates/edits an itemised refund settlement draft.
- `manpower-ms/web/src/pages/applications/ApplicationDetailPage.tsx` — per-application Finance tab: payment summary, plan creation, record payment, installments, receipt history, additional charges and CEO settlement/refund/commission details.
- `manpower-ms/web/src/pages/finance/paymentAmounts.ts` — minor money/cents helper.

The current design keeps operational payment information beside the application, which is appropriate. The top-level Finance page needs clearer separation between money in, money out, settings and reports without hiding existing records.

### 3.2 Current API

`manpower-ms/api/src/routes/finance.ts` contains dedicated finance routes for:

- Activate payment-plan templates
- Create application payment plans
- Trigger installment due events
- Record candidate payments and allocations
- Create/approve/reject additional charges
- Create/update/approve settlements and record refunds
- Create referral commissions and commission payouts
- Record company expenses
- Calculate an application finance summary
- Return a CEO overview

`manpower-ms/api/src/routes/resources.ts` separately exposes generic resource list/create/update routes. Those generic routes are important: hiding a button in the React UI does not protect a write endpoint.

### 3.3 Existing database records

The active Prisma schema includes:

- `PaymentPlanTemplate`, `PaymentPlanStage`
- `ApplicationPaymentPlan`, `ApplicationInstallment`
- `CandidatePayment`, `PaymentAllocation`
- `ApplicationPriceComponent`, `ApplicationAdditionalCharge`
- `ApplicationSettlement`, `SettlementLine`, `RefundPayment`
- `PartnerCommission`, `CommissionPayment`
- `ExpenseCategory`, `CompanyExpense`

The data model intentionally uses decimal amounts and keeps payment allocations separate from receipts. This is a strong base. There are no discovered models for general invoices, supplier bills/payment rows, bank/cash accounts, bank-statement reconciliation, chart of accounts or general-ledger journal entries.

### 3.4 Existing SQL safeguards to preserve

The active migration set includes constraints/triggers that enforce:

- Exactly one allocation target per allocation row (installment or additional charge)
- Positive allocation amounts and nonnegative money records
- A candidate payment's allocations must equal the receipt amount
- Allocations cannot exceed the target obligation
- Payment allocation must refer to an obligation belonging to the same application
- Refund payments cannot exceed settlement refund due
- Commission payouts cannot exceed agreed commission
- Company expense category scope must match whether an application is attached
- An additional charge linked to a company expense must link to an expense for the same application

Do not remove or weaken these protections when changing the UI or API. Re-check migration history on the intended development DB before relying on installed triggers. Never run a migration or test against production as part of a reconnaissance task.

## 4. Confirmed implementation findings and defects

Reference: GitHub `master` at commit `3f74cbcf0764c7ed9f939c78f269e9bd3f507a06`. Reconfirm each finding against the developer's local checkout before editing; the local tree may differ.

### F-01 — Generic CandidatePayment writes bypass the dedicated receipt workflow

`resources.ts` defines `candidate-payments` with `read: ALL` and `write: ALL` and exposes fields including application, amount, currency, method, reference, time, recorder and receipt file. The dedicated `POST /finance/payments` route performs validations that the generic resource route does not: application ownership of allocation targets, currency consistency, exact allocation totals, positive received amount and excess-allocation checks.

**Risk:** STAFF can access generic create/update paths and can change the parent payment's amount, application or currency without passing through the dedicated payment workflow. SQL allocation triggers help but do not replace full route validation for parent-payment edits. A posted receipt should be treated as immutable. Route all write behaviour through the dedicated finance process and use reversal/correction records rather than direct edits.

**Priority:** Critical.

### F-02 — Payment-plan templates and stages are writable by STAFF through generic resources

`resources.ts` defines `payment-plan-templates` and `payment-plan-stages` with `write: ALL`. The Finance UI groups settings as CEO-only, but the resource guard is the real security boundary.

**Risk:** STAFF can modify templates/stages despite the UI intention. A payment plan can be changed for future applications without the CEO-only settings control.

**Priority:** Critical.

### F-03 — Template activation route lacks an explicit CEO guard

`finance.ts` route `POST /payment-plan-templates/:id/activate` is under router-wide `requireRole('CEO','STAFF')`, and the route itself does not add `requireCeo`.

**Risk:** STAFF can activate a template by calling the API even though the settings UI is CEO-only.

**Priority:** Critical.

### F-04 — Generic write routes also bypass dedicated financial transitions

Settlements, settlement lines, refund payments, commissions and company expenses have CEO-only generic resource writes, but dedicated routes exist to apply lifecycle checks and financial validations. Direct generic writes can create alternate paths around those operations. Examples include changing a settlement status through a generic patch rather than the approval endpoint, or creating a company expense without the active-category/business validation in the dedicated route.

**Recommendation:** Make sensitive financial resources read-only through generic CRUD wherever a dedicated workflow route exists. Route all create/approve/pay/reverse operations through the dedicated validated endpoints. Keep the policy least-privilege and covered by API smoke tests.

**Priority:** High to critical depending on action.

### F-05 — Settlement approval button appears to call the wrong URL

`FinancePage.tsx` settlement row action calls `/finance/refund calculations/${row.id}/approve`, while the actual API route in `finance.ts` is `/settlements/:id/approve` under the finance router.

**Risk:** The Approve action is likely to 404 or hit no route. Confirm in local source and a browser/API test, then align the caller with the registered API path.

**Priority:** High, small repair.

### F-06 — Multiple matching payment-plan templates cannot be selected despite the error message

`POST /finance/applications/:id/payment-plan` auto-finds active templates by currency and min/max amount. If more than one matches, it returns a 409 saying to choose one explicitly. The request body does not accept a template ID, and the current UI has no explicit selection for that endpoint.

**Risk:** A valid application can be blocked even though a user has a template choice in principle. Either enforce non-overlapping template ranges and report which templates overlap, or add an explicit CEO-approved template selection path. Do not leave a 409 that tells the user to do something the UI/API cannot do.

**Priority:** High.

### F-07 — Installment paid state may not reflect allocation totals

The payment route creates `PaymentAllocation` rows but does not update the installment's stored status. The inspected SQL triggers enforce totals and caps; no automatic installment-status update was found in the inspected active migrations. The application Finance UI displays `item.status` in the installments table.

**Risk:** An installment may remain `TRIGGERED` or `PENDING` after it has been fully paid, or may not show a partial payment state. This must be confirmed against the local source and dev fixtures before implementation. Prefer deriving payment state from the sum of allocations versus amount due (and deriving overdue from due date) rather than maintaining a second status that can drift. Keep “triggered/due” separate from “unpaid/partially paid/paid”.

**Priority:** High; verify first.

### F-08 — Commission status may not reflect its payout history

`POST /finance/commissions/:id/payments` adds a `CommissionPayment` and the SQL trigger prevents cumulative payouts from exceeding the agreement. The inspected route does not update `PartnerCommission.status` after a partial or final payout. The model has an explicit status field.

**Risk:** The status badge may remain PENDING even after some or all of the commission is paid. Derive display state from agreed amount and total payouts, or update state inside the same validated transaction with clear rules. Do not duplicate totals inconsistently.

**Priority:** High; verify status consumers.

### F-09 — Company expenses cannot represent multiple/partial vendor payments

`CompanyExpense` stores one `paymentStatus`, one `paidAt`, one payment method and one reference. The expense form has a free-text payment status. There is no separate company-expense payment table in the inspected schema.

**Risk:** A supplier bill of NPR 30,000 paid in NPR 10,000 + NPR 20,000 transfers cannot be represented accurately as two independently evidenced payouts. A text field also permits misspellings and contradictory combinations such as PAID with no paid date or UNPAID with a paid date.

**Recommendation:** If suppliers are commonly paid in parts, introduce a dedicated bill/payment lifecycle rather than trying to stretch one status/date field. Keep a simple expense entry for small cash expenses if that is genuinely how the business operates, but still require amount greater than zero and use controlled statuses.

**Priority:** High if partial supplier payments occur; confirm owner workflow. The new VAT Ordinance 2083 adds a 180-day input-tax-credit timing condition for VAT-registered buyers, making aged supplier tax invoices and actual payment evidence more important.

### F-10 — Settlement line accepts CompanyExpense ID but does not persist it

`POST /finance/settlements` parses `companyExpenseId` inside each line, but the nested create mapping currently omits it. `PUT /finance/settlements/:id` line validator/mapping also does not preserve this association. `RefundCalculationDialog.tsx` does not offer selecting the source expense.

**Risk:** The database relation exists but the workflow does not retain the traceability expected from the accepted field. A deduction may be described as an expense without linking to its evidence.

**Recommendation:** Decide which costs are legally/contractually eligible to retain. Where an eligible deduction is tied to a recorded expense, persist and show the relation. Never assume a company expense is automatically deductible from a worker refund.

**Priority:** High.

### F-11 — STAFF can approve additional application charges

The dedicated `POST /finance/additional-charges` route allows CEO and STAFF and accepts status `PENDING` or `APPROVED`. This means a staff member can create a new payable charge already approved. The charge changes what the applicant owes.

**Recommendation:** Consider allowing STAFF to prepare a PENDING charge and requiring CEO approval before it increases the payable balance. If the owner intentionally delegates this approval, document the policy and keep an audit event. This is an owner permission decision, not a silent code change.

**Priority:** High; owner decision.

### F-12 — CEO overview is not period-based and mixes different financial measures

`GET /finance/overview` returns unfiltered lifetime totals by currency:

- `received`: total CandidatePayment receipts (actual incoming receipts)
- `expenses`: all CompanyExpense amounts regardless of whether they have actually been paid
- `commissions`: agreed PartnerCommission amounts (not commission payouts)
- `refunds`: actual refund-payment amounts
- `settlements`: settlement count

The UI labels commissions as agreed, which is helpful. The overview still has no reporting period. “Expenses” is a total expense amount, not necessarily cash paid. These values cannot safely be subtracted to report profit or cash-flow.

**Recommendation:** Add date range filters and explicitly label incurred expenses separately from paid expenses; show agreed commissions separately from commission payouts and remaining payable; keep currencies separate. Do not add a “Net Profit” card until the system has a valid revenue/expense accounting basis.

**Priority:** High.

### F-13 — The application summary is useful but is not a ledger or bank balance

`GET /finance/application/:id` calculates received, approved/paid additional charges, base agreed amount, total payable, allocated and outstanding. This is useful as an application collection summary. It does not store the financial account where each receipt was deposited, prove the bank balance, or model a formal customer invoice/credit balance.

**Recommendation:** Preserve it as the operational application statement. Do not rename the calculated outstanding amount as a bank/cash balance.

### F-14 — No real cash/bank accounts or reconciliation were identified

CandidatePayment and CompanyExpense carry method/reference text but not the account through which money moved. No `FinanceAccount`, bank statement, bank statement line, reconciliation period or opening balance models were found in the active schema/routes.

**Risk:** The system can tell the user that money was recorded, but cannot confirm what should be in the office cash drawer or bank account.

**Recommendation:** If the system is expected to be the cashbook, add named cash/bank accounts with currency, opening balances, immutable money movements, transfers, statement import and monthly reconciliation. Do not store online bank credentials. Manual statement import and matching is a reasonable first step.

**Priority:** Phase 2, after account/use decisions.

### F-15 — No formal sales invoice / employer receivable model was identified

The application agreed amount and payment plan are operational obligations; there is no dedicated invoice/customer ledger record. The current incoming payment route requires an application and a fully allocated target.

**Risk:** The system cannot represent a bill sent to an overseas employer, a customer advance, a formal invoice status, or an invoice-level ageing report. The current system does not reveal whether the worker or overseas employer is the contractual payer.

**Recommendation:** Decide the payer model first. Add invoices/receivables only for the party Global Welfare actually bills. A tax invoice is a regulated document; do not print one from this app and label it a legal tax invoice until the company and software meet applicable IRD requirements.

**Priority:** Owner decision before schema design.

### F-16 — B-001 is a real policy gap, not merely a dialog problem

The payment API requires at least one allocation to an installment or approved additional charge. It does not permit an unallocated receipt. The B-001 task asks whether a receipt can be recorded before the payment plan exists.

**Recommendation:** The normal accounting pattern is a separately recorded customer advance/unapplied receipt that can later be applied to an invoice/obligation. This is better than inventing an installment. The accountant and owner must confirm who the payer is, when an advance may legally be collected and whether it is held as a customer credit/liability until applied. If approved, it needs an explicit unapplied-balance model and audit trail. Do not weaken the existing 100%-allocation trigger casually.

**Priority:** Owner decision then Phase 2.

## 5. Recommended finance page structure

Do not expose every database table as an equal top-level tab. Organise by the business action.

### CEO Finance workspace

**Overview**
- Reporting period, currency selector and clear “as of” time
- Receipts actually collected
- Unapplied advances/customer credits (when implemented)
- Outstanding receivables and overdue age bands
- Expenses incurred vs expenses paid
- Supplier payables outstanding and overdue (when vendor payments exist)
- Referral commissions agreed / due / paid / remaining
- Refunds approved / paid / remaining
- Cash/bank account totals and reconciliation status (only when account ledger exists)
- No premature profit metric

**Money In**
- Applicant/employer receivables or application obligations, depending on payer decision
- Payment plans and installments
- Receipts and allocation history
- Advances/unapplied receipts (when approved)
- Application additional charges

**Money Out**
- Company expenses/supplier bills
- Supplier payments
- Referral commissions and payouts
- Settlements and refund payments

**Reports**
- Collections by date/method/account/currency
- Outstanding application statements and ageing
- Costs by category/application/demand
- Referral-partner ledger
- Refund register
- Cash/bank reconciliation
- Revenue/profit reports only after accounting policies and complete records exist

**Settings (CEO only)**
- Payment plan templates and stages
- Expense categories
- Cash/bank accounts and payment methods
- Approval thresholds and receipt/voucher numbering
- Tax configuration only after accountant confirmation

### STAFF workspace

Staff need access to the operational parts required for their jobs, such as the application payment summary, issuing/recording authorised receipts and preparing expense/charge records if delegated. STAFF should not see company-wide profit, cash/bank balances, general overhead, CEO settlements/refunds, referral commissions or sensitive owner-only financial reports unless the owner deliberately changes that policy.

The existing CEO-only checks for company expenses, settlement/refund, commission and Finance overview should be preserved and tested. The defect is that some generic write paths and one activation route do not enforce the same boundary as the UI.

## 6. Recommended data model evolution (do not implement until WP0 and owner decisions)

Avoid a large schema rewrite in the first fix. The following are logical capabilities, not a command to create all tables at once.

### 6.1 Immediate, likely no schema change

- Make payment receipts immutable through generic resource CRUD.
- Restrict payment-plan template/stage writes and template activation to CEO.
- Route all sensitive create/approve/pay actions through dedicated validators.
- Repair settlement approval endpoint path.
- Resolve payment-plan template overlap behavior.
- Compute installment and commission display states from allocations/payouts.
- Preserve settlement expense IDs and improve controlled expense/charge approval.
- Add overview date/currency filters with accurately named measures.

### 6.2 Operational finance expansion (schema likely needed)

- **Finance accounts:** cash/bank account, currency, opening balance, active status, account identifier and statement/reconciliation settings. Do not save online banking passwords or credentials.
- **Money receipt / receipt allocation:** payer, candidate/application or employer reference, amount/currency, receipt number, date, payment method, account, proof file, recorder, posted/reversed status, and one-to-many allocation rows. Must support an unapplied balance if approved.
- **Supplier bill / expense payment:** supplier/payee, invoice reference, expense category, application/demand link, tax invoice attachment/details, incurred date, due date, approval state, bill amount, one-to-many partial payment rows, paid-through account and proof.
- **Transfers and reconciliation:** transfer between own accounts must not count as income or expense; statement lines must match internal transactions; a reconciled period should be protected.
- **Financial party model:** confirm whether suppliers and customers can be represented by current Agency/Company/ReferralPartner records or whether a dedicated finance counterparty model is necessary. Do not treat an overseas recruitment Company as a supplier simply because it is a Company.

### 6.3 Full accounting capability — separate decision

A true general ledger normally requires a chart of accounts, journal entry header/lines, account balances, period close, trial balance, profit and loss, balance sheet and cash-flow reporting, plus controlled opening balances and correction journals. All financial source records would post to balanced debit/credit entries. This is a major accounting project with accountant sign-off, not a small FinancePage redesign.

**Recommended business choice:** keep Global Welfare as the recruitment operational finance system and integrate/export to the accountant's current accounting system unless the owner specifically wants the app to become the legal books of record. If they choose a full GL, scope it as its own project with an accounting professional.

## 7. Nepal compliance and policy notes (checked 18 December 2026)

### 7.1 Foreign-employment finance requirements are changing

- DoFE's currently published FAQ describes online FEIMS labour-approval application, PDOT and medical testing, age-dependent insurance payments, Social Security Fund and Welfare Fund payments, and documents including passport validity over 90 days, valid visa and employment agreement. The exact values and workflow should be refreshed from official notices before they are turned into rules.
- Nepal's President's Office announced issuance of the Labour/Foreign Employment related ordinance on 8 December 2026 under Constitution Article 114(1), with immediate commencement. The official ordinance text reviewed here adds section 65A to the Foreign Employment Act, empowering the Ministry to issue directives, procedures and standards. The ordinance should not be mistaken for a published detailed fee schedule.
- News reports on 14 December 2026 described separate proposed changes to recruitment costs and payer responsibilities. A reported proposal is not itself proof that every described fee change is already in force. The finance system must use only the operative law, Gazette notices, official directives and accountant/legal advice. Do not hard-code a fee cap from a newspaper article.
- Because employer/worker payment responsibilities can depend on destination, demand letter and agreement, each cost should have payer, beneficiary/payee, purpose, evidence, effective policy reference, reimbursable status and application/demand link.

### 7.2 VAT, supplier bills, invoices and records

A material change was identified in the Finance Ordinance 2083 (Ordinance No. 21), authenticated on 23 Mangsir 2083 / 9 December 2026 and effective immediately. It amended the VAT Act 2052 by inserting section 17(9). In summary, a VAT-registered purchaser that does not pay the amount on a supplier's tax invoice within 180 days of its issue date is not entitled to claim input VAT credit on the relevant supply if it has not yet claimed it; if the credit was already claimed, it must be adjusted in the tax return for the tax period after the 180-day period ends. The inserted proviso provides an exception where the supplier and recipient made an advance written agreement specifying special payment terms and the recipient pays within that agreed period. The Ordinance also amends the Schedule 2 service-export provision and billing-software rules.

**Finance-system implication:** if Global Welfare is VAT-registered and buys VAT-taxable services/goods, supplier invoices need an issue date, gross/taxable amount, VAT amount where relevant, supplier identity/registration details, outstanding balance, payment history and evidence of any special written payment terms agreed before supply. A report should flag relevant unpaid supplier tax invoices approaching the 180-day mark and those beyond it for CA review. Do not automatically calculate or reverse input VAT based on an AI's interpretation; confirm scope, effective-date treatment, partial-payment handling and the qualifying written-agreement exception with the company's CA. This is a strong reason to have supplier bills and partial-payment records rather than a single free-text expense status.

The Ordinance also changes Schedule 2 treatment for services supplied to a person outside Nepal in foreign currency. Whether a Global Welfare recruitment/placement service qualifies for that treatment depends on the actual service, contract, recipient and currency. Do not automatically zero-rate every foreign employer invoice; ask the CA.

IRD materials state that registered persons must issue invoices where required and keep cash receipt/payment, sales/purchase, tax-invoice and adjustment records. IRD FAQ material says issued computer-generated invoices should not be deleted; corrections should use debit/credit notes. It also says a VAT-approved account should be retained for six years. Confirm the applicable current version and scope with the accountant.

Do not simply add a “Tax Invoice” PDF button and assume compliance. The Finance Ordinance's e-billing amendment and IRD guidance refer to departmental listing/approval for computer-generated tax invoices. A normal internal receipt/voucher should be labelled as such until the company and software satisfy the applicable requirements.

### 7.3 TDS and withholding

The Income Tax Act material contains withholding rules for certain service charges and other payment types, but the exact current rate, exemptions and classification are transaction-specific and subject to amendments. Do not hard-code a blanket 15% TDS on all commissions or service fees. Make withholding configurable only after the CA identifies the applicable sections, payee categories and current rate. Store gross amount, withheld amount, net payout, tax deposit reference and certificate/evidence if required.

### 7.4 Accounting framework

The IFRS Foundation's Nepal jurisdiction profile says ASB Nepal issued NFRS 2024, replacing NFRS 2018, and describes different frameworks for public-accountability entities, SMEs and micro entities. The correct framework for Global Welfare depends on its legal entity classification and size. Ask its accountant; do not choose NFRS 2024 just because the app is financial software.

## 8. Benchmark practices from other systems

Public product documentation was reviewed, not live-tested product functionality.

- **Manpower Expresso** markets a Nepal-focused overseas recruitment system for Gulf and Europe, connecting candidate records, employer demands, interviews, document checklists and payment records; it describes candidate payment accountability and accounts-team access. This supports the principle that payment records belong in a candidate/application context but should have role-limited access.
- **WebsNP manpower software** advertises tracking candidate money collected/paid, sub-agent payments, demand quota, medical, visa, documents and flight through an event/history-based candidate record. This is a useful vertical benchmark, not a proof of compliance or quality.
- **Zoho Books** documents customer advances that are later applied as credits to invoices; vendor bills can receive partial payments; bank-statement entries can be matched/categorised and reconciled to a zero difference. These are useful standard workflow patterns for unapplied receipts, partial payables and account reconciliation.

The most valuable benchmark is not copying a UI. It is ensuring every money movement has a party, purpose, account, date, amount, evidence, allocation, approval and audit trail.

## 9. Priority roadmap

### P0 — Financial integrity and access (first implementation task)

1. Reconfirm permission definitions and all financial generic-resource routes in the local tree.
2. Restrict generic CandidatePayment creates/updates so receipts cannot bypass `/finance/payments`.
3. Restrict generic PaymentPlanTemplate and PaymentPlanStage writes to CEO; protect activation with explicit CEO middleware.
4. Route settlements, refund payments, commissions and company expense mutations through their dedicated workflows rather than generic writes that bypass validations.
5. Repair and browser-test the settlement approval URL.
6. Fix/resolve multiple matching payment-plan templates (explicit chooser or non-overlapping ranges, with a clear API contract).
7. Verify installment and commission states after partial/full payment; derive display state from allocation/payout totals where possible.
8. Preserve and extend API smoke tests for role bypass, direct generic writes, allocation limits, refunds and commissions.

### P1 — Application finance correctness

1. Preserve CompanyExpense ID when used in settlement lines, subject to the owner-approved deduction policy.
2. Make additional-charge approval policy explicit; staff preparation and CEO approval is the recommended default if the charge increases the applicant's payable balance.
3. Replace free-text CompanyExpense payment status with a controlled lifecycle and clear date/method validation.
4. Distinguish incurred expenses from cash paid in overview and reports.
5. Add date range and currency filters to CEO overview.
6. Add clear payment status: due, partially paid, paid, overdue, rejected/voided as applicable; keep trigger/due state separate from paid status.

### P2 — Owner-approved operational finance expansion

1. Resolve B-001 and payer/party model.
2. Add advance/unapplied receipts and later allocations (only after approval).
3. Add cash/bank accounts with transaction account selection and opening balances.
4. Add supplier bills/expense payment rows supporting partial payouts.
5. Add transfer and statement import/matching/reconciliation.
6. Add receivable/payable ageing and partner ledgers.

### P3 — Accounting, tax and integration decision

1. Obtain CA confirmation of accounting framework and tax-invoice status.
2. Decide whether to integrate/export to an external accounting product or build a double-entry general ledger.
3. If approved, add chart of accounts, balanced journal entries, accounting periods, statements, bank reconciliation and controlled opening balances as a separate project.
4. Add VAT/TDS computation only from confirmed current rules, with effective dates and auditable configuration.

## 10. Owner decisions required before major schema changes

| ID | Question | Recommended default / reason |
|---|---|---|
| FIN-D1 | Who is the legal payer for JobPriceVersion.standardAmount: worker, overseas employer, overseas agency, or varies by demand/country? | Support payer per application/agreement; do not infer the payer. |
| FIN-D2 | Can staff accept money before final posting/payment plan is selected? | Prefer an advance/unapplied receipt that is not allocated/revenue until applied, subject to contract and legal approval. This resolves B-001 safely. |
| FIN-D3 | Which statutory/third-party costs can be collected from the worker, paid by the employer, or borne by Global Welfare? | Maintain separate pass-through categories and payer/payee records; confirm from current law and signed terms. |
| FIN-D4 | Does Global Welfare pay suppliers in partial transfers? Who are the common payees (medical, insurer, orientation, airline, visa, government, others)? | If yes, build supplier bills plus separate payment rows rather than one paidAt field. |
| FIN-D5 | Who can approve an additional application charge that increases what the applicant owes? | Staff may prepare; CEO approves by default. |
| FIN-D6 | What cash and bank accounts exist, in which currencies, and who is allowed to record/reconcile each? | Model one real account per cash/bank source; no passwords/API credentials. |
| FIN-D7 | Is Global Welfare the official accounting/bookkeeping record, or does the CA use a separate product? | Prefer operational finance + export/integration until the owner confirms a full GL is needed. |
| FIN-D8 | Is the company VAT-registered and does it have IRD-approved/registered electronic invoice software authority? | Do not issue tax invoices from this app until verified. |
| FIN-D9 | What TDS categories and rates apply to supplier payments, service fees and commissions for this company? | CA provides rules/effective dates; do not hard-code from generic examples. |
| FIN-D10 | At what event does referral commission become payable? | Record agreement separately from due trigger and payment; owner defines the trigger. |
| FIN-D11 | Do CEO-only restrictions in the current system remain the intended policy for expenses, commissions, settlements/refunds, plan configuration and company-wide reporting? | Preserve current policy unless the owner explicitly changes it. |
| FIN-D12 | Which transaction currency is expected for each type of receipt, expense, employer payment and supplier payment? | Preserve source currency and report separately; FX conversion needs rate/date/source. |

## 11. Acceptance criteria for the Finance system

### Integrity and permissions
- STAFF cannot create/update posted CandidatePayment through generic resource endpoints.
- STAFF cannot create/update/activate payment plan templates or stages if these settings remain CEO-only.
- The settlement approval action calls the actual registered route and works in a browser test.
- Settlement/refund/commission/expense lifecycle changes cannot bypass dedicated validators via generic CRUD.
- A payment receipt's amount, payer/application, currency and allocations cannot be silently edited after posting; corrections are auditable.
- CEO-only financial visibility remains enforced by API tests, not just hidden UI.

### Balances and statuses
- Receipt total always equals the sum of its allocations, unless an explicitly approved unapplied-advance design supersedes this with a separate unallocated balance and new invariants.
- No allocation exceeds the remaining obligation; allocations always point to a valid target for the same application/payer.
- Installments and commissions show unpaid/part-paid/paid state consistently with their underlying allocation/payment records.
- Additional charges cannot be paid before approval and cannot be marked paid until fully covered.
- Expenses distinguish incurred amount from amount paid; partial supplier payment history is retained if required by the owner.
- Settlement lines retain their evidence links; deductions are not assumed eligible without approved policy.

### Reporting
- All overview reports include a defined time period and selected currency.
- NPR, EUR, RON, USD and other currencies are not combined without an explicit FX conversion.
- Receipts, revenue, incurred expenses, cash paid, commissions agreed/paid and refunds due/paid are clearly distinguished.
- No profit/cash balance claim is displayed until the records and accounting rules support it.

### Operations and audit
- Every posted receipt, payout, refund, charge approval, settlement approval and reversal has actor, timestamp, reason/reference and evidence where applicable.
- Issued financial documents are not deleted/rewritten; corrections use controlled reversal/credit/debit note workflows where required.
- Tests run against a confirmed development DB only. No live records are modified as part of an audit.

## 12. Scope restrictions

- Work only under `manpower-ms/`; never edit `Global Welfare/system/manpower-ms/`.
- Do not change Job Order creation, demand cardinality, job-price resolution or salary/recruitment-price meaning in this finance task.
- Do not change passport, applicant, interview or recruitment workflow unless a finance API contract requires an explicit dependency and it is approved.
- Preserve existing PostgreSQL allocation/refund/commission/expense constraints.
- No production DB access, reset, seed, truncate, destructive migration or data cleanup.
- Never commit database dumps, storage files, passport IDs, bank credentials or environment secrets.
- Do not implement tax rates or legal payer rules from unverified media summaries.
- Do not start a general-ledger rewrite without owner and CA approval.
- Preserve dirty local work; no reset/clean/stash/branch switching to make a task easier.

## 13. Source register

### Project sources (GitHub master, reviewed 18 December 2026)
- [FinancePage.tsx](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/web/src/pages/finance/FinancePage.tsx)
- [RecordPaymentDialog.tsx](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/web/src/pages/finance/RecordPaymentDialog.tsx)
- [RefundCalculationDialog.tsx](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/web/src/pages/finance/RefundCalculationDialog.tsx)
- [ApplicationDetailPage.tsx](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/web/src/pages/applications/ApplicationDetailPage.tsx)
- [finance.ts](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/src/routes/finance.ts)
- [resources.ts](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/src/routes/resources.ts)
- [schema.prisma](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/prisma/schema.prisma)
- [initial v1.1 migration](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/prisma/migrations/20261127_init_v1_1/migration.sql)
- [trigger variable migration](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/prisma/migrations/20261128_fix_trigger_variables/migration.sql)
- [API smoke](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/api/scripts/api-smoke.ts)
- [SQL tests](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/db/tests.sql)
- [Finance module note](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/Globalwelfare/03%20-%20Modules/Finance%20and%20Payments.md)
- [Resource permissions note](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/Globalwelfare/06%20-%20API%20Reference/Resource%20Permissions.md)
- [B-001 blocked task](https://github.com/Renidrajrai/globalwel/blob/master/manpower-ms/Globalwelfare/11%20-%20Development%20Tasks/Blocked%20Tasks/B-001%20-%20Recording%20Money%20Before%20A%20Payment%20Plan%20Exists.mdUntitled.md)

### External research sources (accessed 18 December 2026)
- [DoFE Nepal — official FAQ](https://dofe.gov.np/faq/) — current labour approval steps, PDOT, medical, statutory contributions and supporting documents.
- [Nepal Government National Portal — Labour/Foreign Employment Amendment Ordinance 2083](https://nepal.gov.np/api/updates/5b6254eb-9392-48f2-bd1e-2f5da971b532/attachments/d43084bd-b1f1-4b1c-9242-6e2a8aabee9e) — promulgated 8 December 2026, immediate commencement; includes the amendment adding section 65A to the Foreign Employment Act.
- [Office of the President — Ordinances issued, 8 December 2026](https://president.gov.np/%E0%A4%85%E0%A4%A7%E0%A5%8D%E0%A4%AF%E0%A4%BE%E0%A4%A6%E0%A5%87%E0%A4%B6%E0%A4%B9%E0%A4%B0%E0%A5%82-%E0%A4%9C%E0%A4%BE%E0%A4%B0%E0%A5%80-5/) — official confirmation of issuance.
- [Kathmandu Post — proposed foreign-employment fee changes, 14 December 2026](https://kathmandupost.com/national/2026/12/14/bill-proposes-allowing-agencies-to-charge-workers-recruitment-costs-if-employers-refuse-to-pay) — proposal reported in media; not treated as an operative fee schedule by this assessment.
- [Nepal Government National Portal — Finance Ordinance 2083, Ordinance No. 21](https://nepal.gov.np/api/updates/0c7868e4-5268-4373-b42a-e745f7d47c04/attachments/d454952d-60a9-46b6-be84-643569076111) — issued 9 December 2026; inserts VAT Act section 17(9) and amends VAT billing/export-service provisions.
- [Nepal Law Commission — Finance Ordinance 2083](https://lawcommission.gov.np/content/13645/ordinance-to-amend-certain2083/) — official ordinance page.
- [IRD Nepal — current VAT Act publication](https://ird.gov.np/content/13407/value-added-tax-act--2052--as-amended/) — official current Act landing page.
- [IRD Nepal — VAT invoice/record-keeping FAQ](https://ird.gov.np/faq/?gid=98) — records, invoice corrections, retention, and e-invoicing guidance.
- [U.R.P. & Associates — Finance Ordinance 2083 VAT analysis](https://www.urpca.com.np/our-thinking/finance-ordinance-2083-vat/) — secondary professional analysis of the 180-day input-credit rule and amended export-service provision; confirm details with Global Welfare CA.
- [IRD Nepal — Income Tax Act PDF](https://www.ird.gov.np/public/pdf/116345766.pdf) — statutory withholding provisions; accountant must confirm applicable section/rate for each payment type and current amendments.
- [IFRS Foundation — Nepal jurisdiction profile](https://www.ifrs.org/use-around-the-world/use-of-ifrs-standards-by-jurisdiction/view-jurisdiction/nepal/) — NFRS 2024 and categories of entity applicability.
- [ICAN — NFRS 2024 pronouncement](https://en.ican.org.np/_uploads/_downloads/_files/3/ac27cc7294eb7999e7ace349648c0bf1.pdf) — mandatory application date for annual periods beginning on/after 16 July 2025.
- [Manpower Expresso — features](https://manpowerexpresso.com/features) — public Nepal manpower software feature benchmark.
- [WebsNP — Nepal manpower recruitment software](https://www.websnp.com/software/recruitment-manpower-software) — public feature benchmark for candidate money, agency/sub-agent payments and pipeline history.
- [Zoho Books — customer advance payments](https://www.zoho.com/qa/books/kb/payments/record-advance-payment.html) — advance receipt and later credit application workflow.
- [Zoho Books — vendor bills and partial payments](https://www.zoho.com/us/books/help/bills/basic-functions.html) — supplier bill and partial payout workflow.
- [Zoho Books — matching/categorising bank transactions](https://www.zoho.com/us/books/help/banking/matching-transactions.html) — manual statement matching.
- [Zoho Books — bank reconciliation](https://www.zoho.com/uk/books/help/banking/reconciliation.html) — reconciliation periods and zero-difference requirement.

---

## Assessment status

This document is a reviewed product/technical recommendation. It is not an implementation report. No code, database record, Git branch or existing Obsidian file was modified by this assessment. The first permitted coding step should be a read-only local reconnaissance (WP0), followed by owner decisions and one approved package at a time.
