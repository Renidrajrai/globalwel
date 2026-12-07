# Resource Permissions

**Verified implementation.** The generic /api/resource/:name router looks up the registry entry, applies its read/write roles, filters incoming fields and coerces declared integer and boolean fields. GET supports individual and paginated collection reads. POST creates and PATCH updates. A missing write role produces 403. Resource guards and dedicated workflow guards must both be considered when reviewing access. These are registry permissions; endpoint-specific checks and database constraints still apply. See [[Resource API]].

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
| `applications` | `application` | CEO, STAFF | CEO, STAFF | candidateId, referralPartnerId, selectedJobPostingId, status | candidateId, referralPartnerId, usedPassportId, selectedJobPostingId, priceVersionId, applicationCode, sourceType, status, holdReason, agreedBaseAmount, agreedTotalSnapshot, currency, appliedAt, closedAt | status, holdReason, closedAt |
| `preferences` | `applicationJobPreference` | CEO, STAFF | CEO, STAFF | applicationId, jobPostingId | applicationId, jobPostingId, preferenceOrder, outcome | same as create |
| `application-documents` | `applicationDocument` | CEO, STAFF | — | applicationId, documentType, isCurrent | — | — |
| `timeline-events` | `applicationTimelineEvent` | CEO, STAFF | — | applicationId, eventType | — | — |
| `interviews` | `applicationInterview` | CEO, STAFF | CEO, STAFF | applicationId, jobPostingId | applicationId, jobPostingId, roundType, scheduledAt, completedAt, result, notes, recordedById | same as create |
| `deployment` | `applicationDeployment` | CEO, STAFF | CEO, STAFF | status | applicationId, status, sentToCompanyAt, sentTo, departedNepalAt, flightReference, arrivedAt, joinedCompanyAt, notes, updatedById | same as create |
| `payment-plan-templates` | `paymentPlanTemplate` | CEO, STAFF | CEO, STAFF | status | name, minTotalAmount, maxTotalAmount, currency, status | same as create |
| `payment-plan-stages` | `paymentPlanStage` | CEO, STAFF | CEO, STAFF | paymentPlanTemplateId | paymentPlanTemplateId, sequenceNumber, milestoneName, triggerEvent, percentage | same as create |
| `application-payment-plans` | `applicationPaymentPlan` | CEO, STAFF | — | applicationId | — | — |
| `installments` | `applicationInstallment` | CEO, STAFF | — | status | — | — |
| `candidate-payments` | `candidatePayment` | CEO, STAFF | CEO, STAFF | applicationId, currency | applicationId, amountReceived, currency, paymentMethod, transactionReference, receivedAt, receivedById, receiptFileId | same as create |
| `payment-allocations` | `paymentAllocation` | CEO, STAFF | — | candidatePaymentId, installmentId, additionalChargeId | — | — |
| `application-price-components` | `applicationPriceComponent` | CEO, STAFF | — | applicationId | — | — |
| `additional-charges` | `applicationAdditionalCharge` | CEO, STAFF | — | applicationId, status | — | — |
| `settlements` | `applicationSettlement` | CEO | CEO | applicationId, status | applicationId, reason, totalReceivedSnapshot, totalDeductions, refundDue, currency, status, calculatedAt, recordedById | same as create |
| `settlement-lines` | `settlementLine` | CEO | CEO | settlementId | settlementId, companyExpenseId, deductionType, description, retainedAmount, currency | same as create |
| `refund-payments` | `refundPayment` | CEO | CEO | settlementId | settlementId, amountRefunded, currency, paymentMethod, transactionReference, refundedAt, paidById, receiptFileId | same as create |
| `partner-commissions` | `partnerCommission` | CEO | CEO | applicationId, referralPartnerId, status | applicationId, referralPartnerId, agreedAmount, currency, status, notes, setAt | same as create |
| `commission-payments` | `commissionPayment` | CEO | CEO | commissionId | commissionId, amountPaid, currency, paymentMethod, transactionReference, paidAt, paidById | same as create |
| `expense-categories` | `expenseCategory` | CEO, STAFF | CEO | parentCategoryId, scope, active | parentCategoryId, name, scope, description, active | same as create |
| `company-expenses` | `companyExpense` | CEO | CEO | applicationId, expenseCategoryId, paymentStatus | applicationId, expenseCategoryId, description, payee, amount, currency, expenseDate, expenseFrequency, paymentStatus, paidAt, paymentMethod, reference, receiptFileId, recordedById | same as create |
| `files` | `storedFile` | CEO, STAFF | — | — | — | — |
| `audit-logs` | `auditLog` | CEO | — | userId, entityType | — | — |

## Source references

[resources.ts](<../../api/src/routes/resources.ts>) · [engines.tsx](<../../web/src/components/engines.tsx>)
