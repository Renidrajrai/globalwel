# Schema Inventory

Companion to [[Database Relationships]]. The active Prisma schema declares 39 models. A unique foreign key limits the related row to one. Junction models express many-to-many associations. Additional SQL-only constraints live in the baseline migration.

**Declared enums**

- `Role` · CEO, STAFF
- `UserStatus` · ACTIVE, DISABLED
- `ExpenseCategoryScope` · COMPANY, APPLICATION, BOTH

Application, interview and document status fields also use strings; inspect the relevant handler for its accepted values.

| Model | Primary key | Local foreign key → referenced key | Declared unique fields and indexes |
| --- | --- | --- | --- |
| `User` | id | — | `email unique` |
| `Session` | id | userId → User(id) | `tokenHash unique`<br>`@@index([userId])` |
| `AuditLog` | id | userId → User(id) optional | `@@index([occurredAt])`<br>`@@index([userId])` |
| `Country` | id | — | `name unique`<br>`iso2 unique`<br>`iso3 unique` |
| `OverseasAgency` | id | countryId → Country(id) | `@@index([countryId])` |
| `Company` | id | countryId → Country(id) | `@@index([countryId])` |
| `AgencyCompanyLink` | id | agencyId → OverseasAgency(id)<br>companyId → Company(id) | `@@index([agencyId, companyId, startedAt])`<br>`@@index([status])` |
| `Demand` | id | agencyCompanyLinkId → AgencyCompanyLink(id) | `demandReference unique`<br>`@@index([status])` |
| `JobTitle` | id | — | `name unique` |
| `JobPosting` | id | demandId → Demand(id)<br>jobTitleId → JobTitle(id)<br>destinationCountryId → Country(id) optional | `@@index([demandId])`<br>`@@index([jobTitleId])` |
| `JobPriceVersion` | id | jobPostingId → JobPosting(id) | `@@index([jobPostingId, effectiveFrom])` |
| `PriceComponent` | id | jobPriceVersionId → JobPriceVersion(id) | `@@index([jobPriceVersionId])` |
| `Candidate` | id | — | `candidateCode unique`<br>`@@index([phone])` |
| `ReferralPartner` | id | — | — |
| `StoredFile` | id | uploadedById → User(id) | `storageKey unique` |
| `CandidatePassport` | id | candidateId → Candidate(id)<br>storedFileId → StoredFile(id) | `passportLookupHash unique`<br>`@@unique([id, candidateId])`<br>`@@index([candidateId])` |
| `CandidateDocument` | id | candidateId → Candidate(id)<br>storedFileId → StoredFile(id) | `@@index([candidateId, documentType])` |
| `ApplicationCandidateDocument` | @@id([applicationId, candidateDocumentId]) | applicationId → Application(id)<br>candidateDocumentId → CandidateDocument(id)<br>candidateId → Candidate(id) optional | — |
| `Application` | id | candidateId → Candidate(id)<br>referralPartnerId → ReferralPartner(id) optional<br>usedPassportId, candidateId → CandidatePassport(id, candidateId) optional<br>selectedJobPostingId → JobPosting(id) optional<br>priceVersionId → JobPriceVersion(id) optional<br>id, selectedJobPostingId → ApplicationJobPreference(applicationId, jobPostingId) optional | `applicationCode unique`<br>`@@unique([id, selectedJobPostingId])`<br>`@@unique([id, candidateId])`<br>`@@unique([id, referralPartnerId])`<br>`@@index([candidateId])`<br>`@@index([status])` |
| `ApplicationJobPreference` | @@id([applicationId, jobPostingId]) | applicationId → Application(id)<br>jobPostingId → JobPosting(id) | `@@index([jobPostingId])` |
| `ApplicationDocument` | id | applicationId → Application(id)<br>storedFileId → StoredFile(id) | `@@index([applicationId, documentType])` |
| `ApplicationTimelineEvent` | id | applicationId → Application(id)<br>performedById → User(id) optional | `@@index([applicationId, occurredAt])` |
| `ApplicationInterview` | id | applicationId → Application(id)<br>jobPostingId → JobPosting(id) optional<br>recordedById → User(id) optional | `@@index([applicationId])` |
| `ApplicationDeployment` | id | applicationId → Application(id)<br>updatedById → User(id) optional | `applicationId unique` |
| `PaymentPlanTemplate` | id | — | `@@index([status])` |
| `PaymentPlanStage` | id | paymentPlanTemplateId → PaymentPlanTemplate(id) | `@@unique([paymentPlanTemplateId, sequenceNumber])` |
| `ApplicationPaymentPlan` | id | applicationId → Application(id)<br>paymentPlanTemplateId → PaymentPlanTemplate(id) | `applicationId unique` |
| `ApplicationInstallment` | id | applicationPaymentPlanId → ApplicationPaymentPlan(id) | `@@unique([applicationPaymentPlanId, sequenceNumber])` |
| `CandidatePayment` | id | applicationId → Application(id)<br>receivedById → User(id) optional<br>receiptFileId → StoredFile(id) optional | `@@index([applicationId])` |
| `PaymentAllocation` | id | candidatePaymentId → CandidatePayment(id)<br>installmentId → ApplicationInstallment(id) optional<br>additionalChargeId → ApplicationAdditionalCharge(id) optional | `@@index([candidatePaymentId])`<br>`@@index([installmentId])`<br>`@@index([additionalChargeId])` |
| `ApplicationPriceComponent` | id | applicationId → Application(id) | `@@index([applicationId])` |
| `ApplicationAdditionalCharge` | id | applicationId → Application(id)<br>companyExpenseId → CompanyExpense(id) optional | `@@index([applicationId])`<br>`@@index([companyExpenseId])` |
| `ApplicationSettlement` | id | applicationId → Application(id)<br>recordedById → User(id) optional | `applicationId unique` |
| `SettlementLine` | id | settlementId → ApplicationSettlement(id)<br>companyExpenseId → CompanyExpense(id) optional | `@@index([settlementId])`<br>`@@index([companyExpenseId])` |
| `RefundPayment` | id | settlementId → ApplicationSettlement(id)<br>paidById → User(id) optional<br>receiptFileId → StoredFile(id) optional | `@@index([settlementId])` |
| `PartnerCommission` | id | applicationId, referralPartnerId → Application(id, referralPartnerId)<br>referralPartnerId → ReferralPartner(id) | `applicationId unique`<br>`@@unique([applicationId, referralPartnerId])` |
| `CommissionPayment` | id | commissionId → PartnerCommission(id)<br>paidById → User(id) optional | `@@index([commissionId])` |
| `ExpenseCategory` | id | parentCategoryId → ExpenseCategory(id) optional | `@@unique([parentCategoryId, name])`<br>`@@index([parentCategoryId])` |
| `CompanyExpense` | id | applicationId → Application(id) optional<br>expenseCategoryId → ExpenseCategory(id)<br>receiptFileId → StoredFile(id) optional<br>recordedById → User(id) optional | `@@index([applicationId])`<br>`@@index([expenseDate])` |

## Source references

[schema.prisma](<../../api/prisma/schema.prisma>) · [migration.sql](<../../api/prisma/migrations/20261127_init_v1_1/migration.sql>)
