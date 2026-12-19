# Finance owner decisions — 18 December 2026

These decisions are required before implementing schema-level finance features. An AI coding agent must not answer them on behalf of the owner or accountant.

| ID | Decision | Recommended starting point |
|---|---|---|
| FIN-D1 | Who is the contractual payer for the recruitment amount: worker, overseas employer/client, overseas agency, or varies? | Store payer per agreement/application. Do not infer from applicant alone. |
| FIN-D2 | Can money be received before final job/payment plan? | If contractually/legal, support an unapplied advance/customer credit and later allocation. Do not make dummy installments. This is the B-001 decision. |
| FIN-D3 | Which statutory/third-party costs are paid by employer, worker or agency? | Track each separately with payer, beneficiary, purpose and evidence. |
| FIN-D4 | Are supplier expenses often paid in multiple transfers? | If yes, use bill + separate supplier-payment records. |
| FIN-D5 | Who may approve a new additional charge to an applicant? | Staff may prepare; CEO approval is safer default. |
| FIN-D6 | Which office cash and bank accounts exist, in what currencies? | One record per actual account; no online banking credentials stored. |
| FIN-D7 | Is the app the official accounting book or does the CA maintain another system? | Operational subledger + export/integration is the safer default until confirmed. |
| FIN-D8 | Is the company VAT registered, and is the current invoicing software/format approved by IRD? | Do not issue tax invoices until checked. |
| FIN-D9 | What TDS/VAT rules and rates apply to each fee, supplier and commission? | CA supplies current category-specific treatment and effective dates. |
| FIN-D10 | When is a referral commission considered due? | Agree the event (selection, visa, departure, joining, etc.) before automation. |
| FIN-D11 | Does the existing CEO-only visibility policy remain for company expenses, commissions, refunds, settlement and overview? | Preserve unless owner explicitly changes it. |
| FIN-D12 | What currencies are used for worker receipts, employer receipts and supplier payments? | Store original currency; convert only with explicit FX source/date/rate. |

| FIN-D13 | Is Global Welfare VAT-registered, and does it claim input VAT on supplier purchases? | If yes, supplier tax invoices need aged-payables monitoring for the 180-day input-credit rule added by Finance Ordinance 2083 section 17(9), with CA-reviewed exceptions. |

## Legal update to note

The Labour/Foreign Employment related Ordinance 2083 was issued on 8 December 2026 and took immediate effect. The Foreign Employment Act amendment in that ordinance adds authority for the Ministry to issue directives, procedures and standards. Separate media-reported proposals about recruitment cost allocation should not be treated as the current operative fee schedule. Have the CA/legal adviser review the Gazette and any later directives before fee logic is built.

## New VAT amendment to review with the CA

Finance Ordinance 2083, Ordinance No. 21, was authenticated on 23 Mangsir 2083 / 9 December 2026 and came into force immediately. Its section 2(2) inserted VAT Act section 17(9): where a registered purchaser does not pay a supplier the amount stated on a tax invoice within 180 days, input VAT credit on the supply is restricted/adjusted, subject to a proviso for special payment terms agreed in writing in advance and paid within the agreed period. The exact application, treatment of partial payments, prior invoices and any related return adjustments must be reviewed by the company CA. Do not build a tax calculation from this note alone.

Official ordinance: https://nepal.gov.np/api/updates/0c7868e4-5268-4373-b42a-e745f7d47c04/attachments/d454952d-60a9-46b6-be84-643569076111
