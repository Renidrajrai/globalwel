# Finance and Payments — Assessment Addendum

This addendum records the current-state review and proposed direction. Keep the existing main module note; merge verified findings into it only after WP0 confirms the local checkout.

## Current classification

The existing Finance module is a recruitment operational subledger. It is not currently a full double-entry accounting system: the active schema contains application payment plans, installments, candidate receipts/allocations, additional charges, settlements/refunds, commissions/payouts and company expenses, but no chart of accounts, journal ledger, cash/bank accounts, statement reconciliation, customer invoice/receivables model or supplier-bill/payment history.

## Immediate defects to verify locally

- Generic `candidate-payments` resource writes allow CEO/STAFF to bypass the dedicated `/finance/payments` allocation workflow.
- Generic `payment-plan-templates` and `payment-plan-stages` writes are CEO/STAFF, although UI settings are intended CEO-only.
- `/payment-plan-templates/:id/activate` is under a CEO/STAFF router guard without an explicit CEO route guard.
- Settlement approval action in FinancePage appears to call a route different from the actual `/finance/settlements/:id/approve` API route.
- A 409 for multiple matching payment plan templates says to choose one explicitly, but the endpoint does not accept a selected template ID.
- Installment and commission status may not reflect partial/full allocation/payment totals.
- CompanyExpense supports only one paymentStatus/paidAt/method/reference; no separate partial payment history.
- Settlement line schema/API accepts companyExpenseId, but nested create/update mapping does not appear to preserve the link.
- STAFF can create an additional charge already APPROVED; confirm whether this is intended.
- CEO overview is a lifetime total by currency, not period-filtered; expenses include paid and unpaid entries; commissions represent agreed value, not cash paid.

## New Nepal VAT control to verify

Finance Ordinance 2083 (Ordinance No. 21), effective 9 December 2026, inserted VAT Act section 17(9). For a VAT-registered purchaser, a supplier tax invoice unpaid after 180 days can affect input VAT credit; an advance written agreement with special payment terms has a stated exception if payment is made within the agreed period. If Global Welfare is VAT-registered, supplier tax-invoice issue dates, balances, payment history and pre-agreed written credit terms should be available for CA review and 180-day ageing alerts. Do not automate tax-credit disallowance/reversal without CA-approved rules. See the [[Global Welfare - Finance System Assessment 2026-12-18]] source register.

## Recommended operating principles

- Distinguish worker/applicant money, employer/client receivables, agency revenue, statutory pass-through, application direct cost and company overhead.
- Store receipts separately from their allocations. If advance receipts before a plan are approved, store them as unapplied/customer credits, then apply later; do not invent a fake installment.
- Store supplier bills separately from the payments made against them if partial payments happen.
- Keep commission agreed/due/paid/remaining separate.
- Keep refund calculation, approval and actual refund payout distinct.
- Attach every payment to a real account before claiming bank/cash balances; reconcile statements monthly.
- Never call receipt-minus-expense totals profit. Multi-currency totals must remain separate unless converted with recorded rate/date/source.
- Tax invoices, VAT/TDS and foreign-employment fee rules require CA/legal review before automation.

See [[Global Welfare - Finance System Assessment 2026-12-18]] and [[GW-FIN-001 - Finance Integrity and Workflow]].
