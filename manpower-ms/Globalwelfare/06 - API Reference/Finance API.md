# Finance API

See [[Finance and Payments]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## POST `/api/finance/payment-plan-templates/:id/activate`

Activate a template after checking percentage totals. This is the only way a template becomes `ACTIVE`; the generic resource route accepts `DRAFT` only.

**Access** · CEO (since GW-FIN-001 WP1; STAFF receives 403).

**Prisma delegates directly referenced** · `paymentPlanTemplate`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Payment plan template not found. 400 Active plan stages must total 100 percent.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 48.

## POST `/api/finance/applications/:id/payment-plan`

Snapshot a matching plan and generate installments.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `application`, `applicationPaymentPlan`, `paymentPlanTemplate`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 404 Application not found. 400 Agree a price before creating a payment plan. 409 This application already has a payment plan. 409 No payment plan fits this price. 409 More than one active payment plan matches this price (the request takes no template choice; the CEO must review the template ranges). 409 The matching payment plan does not total 100 percent.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 59.

## POST `/api/finance/installments/:id/trigger`

Record the installment trigger and due information.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `applicationInstallment`, `applicationTimelineEvent`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Installment not found.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 111.

## POST `/api/finance/payments`

Record a receipt and allocate it to obligations. When `allocations` is left out, the payment fills plan stages in order, then approved charges; if the application is priced and has no plan, the matching plan is created in the same transaction.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `applicationId` (int), `amountReceived` (money), `currency` (currency), `paymentMethod` (text · trimmed.max(50) · optional/null), `transactionReference` (text · trimmed.max(100) · optional/null), `receivedAt` (preprocess((value) => value || undefined, timestamp · optional)), `receiptFileId` (preprocess((value) => value || null, int · nullable)), `allocations` (array(allocationBody).min(1).max(50) · optional).

**Prisma delegates directly referenced** · `application`, `applicationInstallment`, `applicationAdditionalCharge`, `paymentAllocation`, `candidatePayment`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Amount received must be greater than zero. 400 Allocations must add up to the amount received. 404 Application not found. 400 Payment currency must match the application. 400 An allocation does not belong to this application. 400 Installment currency must match the payment. 400 Only approved charges can receive payments. 400 Charge currency must match the payment. 409 Payment allocation exceeds the remaining amount due for an obligation. Without `allocations`: 409 when the amount is more than the applicant owes, and the payment-plan 409 errors when no single active plan fits the price.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 146.

## POST `/api/finance/additional-charges`

Add an application charge.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `applicationId` (int), `description` (text · trimmed.min(3).max(500)), `amount` (money), `currency` (currency), `status` (enum(['PENDING', 'APPROVED']).default('PENDING')).

**Prisma delegates directly referenced** · `application`, `applicationAdditionalCharge`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Charge amount must be greater than zero. 404 Application not found. 400 Charge currency must match the application.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 222.

## PATCH `/api/finance/additional-charges/:id`

Change the approval state of a charge.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `status` (enum(['PENDING', 'APPROVED', 'REJECTED'])).

**Prisma delegates directly referenced** · `applicationAdditionalCharge`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Additional charge not found. 409 A charge with recorded payments cannot be moved out of its payable status.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 239.

## POST `/api/finance/settlements`

Draft a settlement with retained amounts.

**Access** · CEO.

**JSON body** · `applicationId` (int), `reason` (text · trimmed.min(3).max(1000)), `currency` (currency), `lines` (list (see nested validator)).

**Prisma delegates directly referenced** · `application`, `applicationSettlement`, `candidatePayment`.

**Success envelope** · `201 {data}`.

**Lines** · each line: `companyExpenseId` (int, optional/null), `deductionType`, `description`, `retainedAmount` (money). A linked expense must exist, belong to the same application and use the settlement currency; the link is saved on the line.

**Handler restrictions** · 404 Application not found. 400 Settlement currency must match the application. 409 A settlement already exists for this application. 400 A linked company expense was not found / belongs to a different application / uses a different currency. 409 Payment history contains a different currency; settlement needs review. 400 Deductions cannot exceed the amount received.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 252.

## PUT `/api/finance/settlements/:id`

Revise an editable settlement draft.

**Access** · CEO.

**JSON body** · `reason` (text · trimmed.min(3).max(1000)), `lines` (list (see nested validator)).

**Prisma delegates directly referenced** · `applicationSettlement`, `candidatePayment`, `settlementLine`.

**Success envelope** · `200 {data}`.

**Lines** · same line shape as POST, including `companyExpenseId`. The request replaces every line, so a line sent without `companyExpenseId` is saved unlinked. Expense links are checked before the old lines are removed; a rejected request leaves the draft unchanged.

**Handler restrictions** · 404 Settlement not found. 409 Only an unapproved settlement draft can be edited. 400 A linked company expense was not found / belongs to a different application / uses a different currency. 409 Payment history contains a different currency; settlement needs review. 400 Deductions cannot exceed the amount received.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 283.

## POST `/api/finance/settlements/:id/approve`

Approve a draft for refund processing.

**Access** · CEO.

**Prisma delegates directly referenced** · `applicationSettlement`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Settlement not found. 409 Only a draft settlement can be approved.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 311.

## POST `/api/finance/refund-payments`

Record a refund against the approved balance.

**Access** · CEO.

**JSON body** · `settlementId` (int), `amountRefunded` (positiveMoney), `currency` (currency), `refundedAt` (preprocess((value) => value || undefined, timestamp · optional)).

**Prisma delegates directly referenced** · `applicationSettlement`, `refundPayment`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 404 Settlement not found. 409 Approve the settlement before recording refunds. 400 Refund currency must match the settlement. 409 Cumulative refunds cannot exceed the approved refund due.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 329.

## POST `/api/finance/commissions`

Record agreed referral commission.

**Access** · CEO.

**JSON body** · `applicationId` (int), `referralPartnerId` (int), `agreedAmount` (money), `currency` (currency), `status` (text · trimmed.max(30).default('PENDING')), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `application`, `partnerCommission`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Commission partner must match the application referral partner.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 360.

## POST `/api/finance/commissions/:id/payments`

Record a payout against a commission.

**Access** · CEO.

**JSON body** · `amountPaid` (greater than zero, at most two decimal places), `currency` (currency), `paymentMethod` (text · trimmed.max(50) · optional/null), `transactionReference` (text · trimmed.max(100) · optional/null), `paidAt` (preprocess((value) => value || undefined, timestamp · optional)).

**Prisma delegates directly referenced** · `partnerCommission`, `commissionPayment`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 404 Commission not found. 400 Payment currency must match the commission.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 377.

## POST `/api/finance/company-expenses`

Record a company or application expense.

**Access** · CEO.

**JSON body** · `applicationId` (preprocess((value) => value || null, int · nullable)), `expenseCategoryId` (int), `description` (text · trimmed.min(3).max(500)), `payee` (text · trimmed.max(200) · optional/null), `amount` (greater than zero, at most two decimal places), `currency` (currency), `expenseDate` (date), `expenseFrequency` (text · trimmed.max(50) · optional/null), `paymentStatus` (text · trimmed.min(2).max(50)), `paidAt` (preprocess((value) => value || null, date · nullable)), `paymentMethod` (text · trimmed.max(50) · optional/null), `reference` (text · trimmed.max(100) · optional/null), `receiptFileId` (preprocess((value) => value || null, int · nullable)).

**Prisma delegates directly referenced** · `expenseCategory`, `companyExpense`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Choose an active expense category. 400 This category requires an application. 400 This category cannot be used for an application.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 401.

The body also takes `applicantPays` (boolean, default false). When true, one approved charge linked by `companyExpenseId` is created in the same transaction, so the expense appears in Record payment.

## POST `/api/finance/company-expenses/:id/charge`

Charge an existing expense to its applicant (full amount, one linked charge per expense).

**Access** · CEO.

**Success envelope** · `201 {data}` (the charge).

**Handler restrictions** · 404 Expense not found. 400 no application, or a currency other than the application's. 409 already charged, application closed, or refund calculation approved.

Handler in `api/src/routes/finance.ts`.

## PATCH `/api/finance/company-expenses/:id`

Record the payment of an existing expense (added in GW-FIN-001 WP1, because generic expense writes were closed).

**Access** · CEO.

**JSON body** · `paymentStatus` (text · 2–50), `paidAt` (date · nullable), `paymentMethod`, `reference` (optional/null), `receiptFileId` (int · nullable). Amount, category and application cannot be changed here. Every call replaces all five payment fields, so omitted optional fields are cleared.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Company expense not found.

Handler in `api/src/routes/finance.ts`.

## GET `/api/finance/application/:id`

Summarize application balances with role-dependent fields. `due` lists unpaid amounts in the order an automatic payment fills them (`Recruitment price` stands for the whole price until a plan exists).

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `application`, `candidatePayment`, `paymentAllocation`, `refundPayment`, `applicationAdditionalCharge`, `applicationSettlement`, `partnerCommission`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Application not found.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 435.

## GET `/api/finance/accounts`

One row per application with price, received, balance and approval flags. Balances are added up in memory for all matching applications.

**Access** · Authenticated CEO or STAFF. `expenses` and `refundToApprove` are sent to the CEO only.

**Query** · `q` (application search), `show` (empty or `due`), `page` (20 rows each).

**Success envelope** · `200 {data: {rows, total, pageSize}}`.

Handler in `api/src/routes/finance.ts`.

## GET `/api/finance/transactions`

Applicant payments, application expenses, agent payouts and refunds in one list, newest first, with what each was for and who recorded it.

**Access** · Authenticated CEO or STAFF. Staff receive applicant payments only.

**Query** · `q`, `kind` (empty, `PAYMENT`, `EXPENSE`, `AGENT`, `REFUND`), `page` (20 rows each).

**Success envelope** · `200 {data: {rows, total, pageSize}}`.

**Handler restrictions** · 403 when Staff ask for a CEO-only kind.

Handler in `api/src/routes/finance.ts`.

## GET `/api/finance/export`

Excel report (`.xlsx`, written with `write-excel-file`). CEO sheets: Summary, Applicants, Money history, Expenses. Staff sheets: Applicants and Money history with applicant payments only. User text is written as text cells, never formulas. Each download is audited as `FINANCE_EXPORTED`.

**Access** · Authenticated CEO or STAFF.

**Query** · `from`, `to` (optional Nepal dates, both included). Applicant balances are always current. Expenses are dated by expense date.

**Handler restrictions** · 400 when `from` is after `to`.

Handler in `api/src/routes/finance.ts`.

## GET `/api/finance/overview`

Load the CEO totals for applications, grouped by currency: `received` = all applicant receipts; `toCollect` = unpaid balances, leaving out closed and stopped applications and approved refund calculations; `expenses` = expenses linked to an application, paid or unpaid; `agentPayments` = payouts made; `refunds` = refund payments made. Company-wide expenses with no application are left out. These are not a cash balance or profit.

**Access** · CEO.

**Prisma delegates directly referenced** · `candidatePayment`, `companyExpense`, `partnerCommission`, `refundPayment`, `applicationSettlement`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/finance/` and `web/src/pages/applications/ApplicationDetailPage.tsx`.

Handler in `api/src/routes/finance.ts`, line 478.

## Source references

[finance.ts](<../../api/src/routes/finance.ts>) · [FinancePage.tsx](<../../web/src/pages/finance/FinancePage.tsx>) · [ApplicationDetailPage.tsx](<../../web/src/pages/applications/ApplicationDetailPage.tsx>)
