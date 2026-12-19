# Resource Permissions

**Verified implementation.** The generic /api/resource/:name router looks up the registry entry, applies its read/write roles, filters incoming fields and coerces declared integer and boolean fields. GET supports individual and paginated collection reads. POST creates and PATCH updates. A missing write role produces 403. Resource guards and dedicated workflow guards must both be considered when reviewing access. These are registry permissions; endpoint-specific checks and database constraints still apply. See [[Resource API]].

**Finance records (GW-FIN-001 WP1, 18 Dec 2026).** Receipts, settlements, settlement lines, refunds, commissions, commission payouts and company expenses are read-only here. They change only through the dedicated [[Finance API]] routes. Payment-plan templates and stages are CEO-only settings. The router refuses, with 400, a template `status` other than `DRAFT` or `ARCHIVED` (activation uses the dedicated route); with 409, any stage create or update on an `ACTIVE` template (return it to draft first); a change to a stage's `paymentPlanTemplateId`, and an application's `selectedJobPostingId`, `priceVersionId`, `agreedBaseAmount` or `agreedTotalSnapshot` (set only by selecting the final job).

| Resource | Prisma delegate | Read | Write | Filters | Create fields | Update fields |
| --- | --- | --- | --- | --- | --- | --- |
| `countries` | `country` | CEO, STAFF | CEO, STAFF | active | name, iso2, iso3, active | same as create |
| `agencies` | `overseasAgency` | CEO, STAFF | CEO, STAFF | countryId, status | countryId, name, contactName, phone, email, address, status | same as create |
| `companies` | `company` | CEO, STAFF | CEO, STAFF | countryId, status | countryId, name, contactName, phone, email, address, status | same as create |
| `links` | `agencyCompanyLink` | CEO, STAFF | CEO, STAFF | agencyId, companyId, status | agencyId, companyId, startedAt, endedAt, status, notes | same as create |
| `demands` | `demand` | CEO, STAFF | CEO, STAFF | agencyCompanyLinkId, status | agencyCompanyLinkId, demandReference, externalReference, receivedAt, expiresAt, notes | same as create |
| `job-titles` | `jobTitle` | CEO, STAFF | CEO, STAFF | active | name, description, active | same as create |
| `postings` | `jobPosting` | CEO, STAFF | CEO, STAFF | demandId, jobTitleId, destinationCountryId, status | demandId, jobTitleId, destinationCountryId, vacancies, salaryAmount, salaryCurrency, requirements, status | same as create |
| `price-versions` | `jobPriceVersion` | CEO, STAFF | CEO, STAFF | jobPostingId | jobPostingId, standardAmount, currency, effectiveFrom, effectiveTo, notes | same as create |
| `price-components` | `priceComponent` | CEO, STAFF | CEO, STAFF | jobPriceVersionId | jobPriceVersionId, name, amount, description | same as create |
| `referral-partners` | `referralPartner` | CEO, STAFF | CEO, STAFF | status | name, phone, address, status | same as create |
| `candidates` | `candidate` | CEO, STAFF | CEO, STAFF | status | candidateCode, firstName, lastName, dateOfBirth, phone, email, address, status | same as create |
| `candidate-passports` | `candidatePassport` | CEO, STAFF | — | candidateId, isCurrent | — | — |
| `candidate-documents` | `candidateDocument` | CEO, STAFF | — | candidateId, documentType, isCurrent | — | — |
| `applications` | `application` | CEO, STAFF | CEO, STAFF | candidateId, referralPartnerId, selectedJobPostingId, status, sourceType | candidateId, referralPartnerId, usedPassportId, applicationCode, sourceType, holdReason, currency, appliedAt (price fields refused; status/closedAt refused with 403) | none (status/closedAt refused with 403) |
| `preferences` | `applicationJobPreference` | CEO, STAFF | CEO, STAFF | applicationId, jobPostingId | applicationId, jobPostingId, preferenceOrder, outcome | same as create |
| `application-documents` | `applicationDocument` | CEO, STAFF | — | applicationId, documentType, isCurrent | — | — |
| `timeline-events` | `applicationTimelineEvent` | CEO, STAFF | — | applicationId, eventType | — | — |
| `interviews` | `applicationInterview` | CEO, STAFF | CEO, STAFF | applicationId, jobPostingId | applicationId, jobPostingId, roundType, scheduledAt, completedAt, result, notes, recordedById | same as create |
| `deployment` | `applicationDeployment` | CEO, STAFF | CEO, STAFF | status | applicationId, status, sentToCompanyAt, sentTo, departedNepalAt, flightReference, arrivedAt, joinedCompanyAt, notes, updatedById | same as create |
| `payment-plan-templates` | `paymentPlanTemplate` | CEO, STAFF | CEO | status | name, minTotalAmount, maxTotalAmount, currency, status (`DRAFT` or `ARCHIVED`) | same as create |
| `payment-plan-stages` | `paymentPlanStage` | CEO, STAFF | CEO | paymentPlanTemplateId | paymentPlanTemplateId, sequenceNumber, milestoneName, triggerEvent, percentage | sequenceNumber, milestoneName, triggerEvent, percentage |
| `application-payment-plans` | `applicationPaymentPlan` | CEO, STAFF | — | applicationId | — | — |
| `installments` | `applicationInstallment` | CEO, STAFF | — | status | — | — |
| `candidate-payments` | `candidatePayment` | CEO, STAFF | — | applicationId, currency | — | — |
| `payment-allocations` | `paymentAllocation` | CEO, STAFF | — | candidatePaymentId, installmentId, additionalChargeId | — | — |
| `application-price-components` | `applicationPriceComponent` | CEO, STAFF | — | applicationId | — | — |
| `additional-charges` | `applicationAdditionalCharge` | CEO, STAFF | — | applicationId, status | — | — |
| `settlements` | `applicationSettlement` | CEO | — | applicationId, status | — | — |
| `settlement-lines` | `settlementLine` | CEO | — | settlementId | — | — |
| `refund-payments` | `refundPayment` | CEO | — | settlementId | — | — |
| `partner-commissions` | `partnerCommission` | CEO | — | applicationId, referralPartnerId, status | — | — |
| `commission-payments` | `commissionPayment` | CEO | — | commissionId | — | — |
| `expense-categories` | `expenseCategory` | CEO, STAFF | CEO | parentCategoryId, scope, active | parentCategoryId, name, scope, description, active | same as create |
| `company-expenses` | `companyExpense` | CEO | — | applicationId, expenseCategoryId, paymentStatus | — | — |
| `files` | `storedFile` | CEO, STAFF | — | — | — | — |
| `audit-logs` | `auditLog` | CEO | — | userId, entityType | — | — |

## Source references

[resources.ts](<../../api/src/routes/resources.ts>) · [engines.tsx](<../../web/src/components/engines.tsx>)
