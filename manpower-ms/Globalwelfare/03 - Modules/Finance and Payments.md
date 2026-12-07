# Finance and Payments

**Verified implementation.** FinancePage (`/finance`) and ApplicationWorkspacePage (`/applications/:id/stats`) combine resource reads with dedicated finance actions. A plan template has percentage stages. Activation requires a total of 100%. Creating an application's plan requires an agreed amount, exactly one active template matching currency and amount and no existing plan. Installments preserve stage and amount snapshots. A separate trigger records that an installment has become due.

**Receipt workflow.** Staff or CEO record the amount, currency and allocations. An allocation targets an installment or additional charge. The handler validates ownership, currency, approved-charge status, total received and remaining obligation before recording the payment. Over-allocation returns 409. Additional charges have their own approval and payment state. A receipt is an accounting record. No external collection gateway was identified.

**Refund workflow.** CEO creates a settlement against an application, snapshots receipts, subtracts retained line amounts and can edit the draft. Approval precedes refund recording. Currency must match and cumulative refunds cannot exceed the approved amount. Editing an approved settlement or recording an excess refund returns 409.

**Commission and expenses.** CEO records a commission for the application's referral partner and records payouts against it. The database checks cumulative payouts. Expense entry checks an active category and whether its scope requires or prohibits an application. CEO-only summary fields and routes differ from staff-visible application payment information. Check [[Resource Permissions]] for generic endpoints in addition to [[Finance API]].

API smoke includes payment/refund requests and access checks. SQL tests exercise underlying integrity. The presence of these scripts is not a test run.

## Source references

[ops.tsx](<../../web/src/pages/ops.tsx>) · [finance.ts](<../../api/src/routes/finance.ts>) · [resources.ts](<../../api/src/routes/resources.ts>) · [tests.sql](<../../db/tests.sql>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
