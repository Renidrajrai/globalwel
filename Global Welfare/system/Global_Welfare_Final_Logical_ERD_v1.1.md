# Global Welfare — Final Logical ERD v1.1

**Purpose:** A practical database design for the Nepal-based recruitment/manpower business. This document captures the business relationships agreed in discussion. It is a logical ERD and implementation blueprint, not a generated Prisma schema or migration.

**Revision v1.1 — changes from v1.0:** renamed `ForeignEmployer` to `Company`; removed City and passport issuing-country data entry; removed job-posting terms; defined inherited job-posting availability when a demand is inactive; replaced fixed payment milestones with configurable percentage-based payment-plan templates; and added hierarchical company expense categories/subcategories for bookkeeping.

**Design principles**
- Keep business entities separate and connect them with explicit foreign keys and junction tables.
- Preserve historical records. Do not delete old agencies, companies, demands, prices, documents, applications, payments, commissions or deployments merely because they are no longer active.
- Treat each candidate's application as a separate attempt. A candidate can reapply by creating another application.
- Keep standard job-posting prices separate from additional costs incurred by an individual candidate.
- Keep actual expenses separate from amounts charged to candidates.
- Calculate candidate instalments from configurable payment-plan percentages and price ranges; do not hardcode a fixed number of instalments or fixed amounts.
- Organise company operating expenses using parent categories and subcategories so routine and miscellaneous spending can be recorded consistently.
- Record activity history so management can see who did what and when.
- Keep the model extensible; changing a workflow later should normally require a reviewed schema change and a new migration, not a database reset.

---

## 1. Business structure at a glance

```mermaid
flowchart TD
    Country[Country] --> Agency[Overseas Agency]
    Country --> Company[Company]
    Agency --> Link[AgencyCompanyLink]
    Company --> Link
    Link --> Demand[Demand]
    Demand --> Posting[Job Posting]
    Title[Job Title catalogue] --> Posting
    Posting --> Price[Job Price Versions and Components]
    Candidate[Candidate] --> Application[Application / Attempt]
    Referral[Referral Partner] --> Application
    Application --> Preference[Application Job Preferences]
    Preference --> Posting
    Candidate --> Passport[Candidate Passport History]
    Candidate --> CandidateDocs[Candidate Documents]
    Application --> AppDocs[Application Documents]
    Application --> Timeline[Application Timeline]
    Application --> Interview[Interviews]
    Application --> Deployment[Deployment]
    Application --> Finance[Payment Plans, Payments, Costs, Refunds and Commissions]
    ExpenseCategory[Expense Categories and Subcategories] --> CompanyExpense[Company Expense Ledger]
```

### Important terminology

| Term | Meaning in this system |
|---|---|
| Overseas agency | Foreign recruitment agency that communicates demand to the Nepal-based business. |
| Company | The overseas employer that needs workers. In this system, `Company` means the foreign employer, not the Nepal-based manpower business using the system. |
| AgencyCompanyLink | A dated record showing that a particular agency is working with a particular company during a particular period. The same agency/company pair can have an old ended link and a later new link. |
| Demand | An umbrella request received through one AgencyCompanyLink for a particular company. |
| Job title | Reusable occupation catalogue entry, e.g. Electrician, Plumber or Welder. |
| Job posting | A specific occupation requirement under a demand, with its own vacancies, salary, requirements, status and standard price. |
| Candidate | A person whose personal identity information is stored once. |
| Application | One recruitment attempt by a candidate. A candidate can have multiple applications over time. |
| Application preference | A job posting the candidate is willing to be considered for within that application. |
| Selected job posting | The one posting finally selected for that application, if selection happens. It must be one of that application's preferences. |
| Refer / referral partner | A local person who introduces candidates and may receive a separately agreed commission per application. |

---

## 2. Agency, company, demand and job posting ERD

```mermaid
erDiagram
    COUNTRY ||--o{ OVERSEAS_AGENCY : "agency is based in"
    COUNTRY ||--o{ COMPANY : "company is based in"
    COUNTRY o|--o{ JOB_POSTING : "destination country"

    OVERSEAS_AGENCY ||--o{ AGENCY_COMPANY_LINK : "has dated links"
    COMPANY ||--o{ AGENCY_COMPANY_LINK : "has dated links"

    AGENCY_COMPANY_LINK ||--o{ DEMAND : "is the source for"
    DEMAND ||--|{ JOB_POSTING : "contains"
    JOB_TITLE ||--o{ JOB_POSTING : "classifies"

    JOB_POSTING ||--o{ JOB_PRICE_VERSION : "has price history"
    JOB_PRICE_VERSION ||--o{ PRICE_COMPONENT : "breaks down into"

    COUNTRY {
        int id PK
        string name
        string iso2
        string iso3
        boolean active
    }
    OVERSEAS_AGENCY {
        int id PK
        int countryId FK
        string name
        string contactName
        string phone
        string email
        string address
        string status
    }
    COMPANY {
        int id PK
        int countryId FK
        string name
        string contactName
        string phone
        string email
        string address
        string status
    }
    AGENCY_COMPANY_LINK {
        int id PK
        int agencyId FK
        int companyId FK
        date startedAt
        date endedAt
        string status
        string notes
    }
    DEMAND {
        int id PK
        int agencyCompanyLinkId FK
        string demandReference
        string externalReference
        date receivedAt
        date expiresAt
        string status
        string notes
    }
    JOB_TITLE {
        int id PK
        string name
        string description
        boolean active
    }
    JOB_POSTING {
        int id PK
        int demandId FK
        int jobTitleId FK
        int destinationCountryId FK
        int vacancies
        decimal salaryAmount
        string salaryCurrency
        string requirements
        string status
    }
    JOB_PRICE_VERSION {
        int id PK
        int jobPostingId FK
        decimal standardAmount
        string currency
        date effectiveFrom
        date effectiveTo
        string notes
    }
    PRICE_COMPONENT {
        int id PK
        int jobPriceVersionId FK
        string name
        decimal amount
        string description
    }
```

### How this works

- One country can have multiple overseas agencies and multiple companies.
- One overseas agency can connect to multiple companies; one company can connect to multiple agencies. `AgencyCompanyLink` is the junction/history entity that makes this many-to-many relationship possible.
- `AgencyCompanyLink` is **not a permanent one-time pairing**. It represents a period of working together. If Agency A works with Company X, stops, and returns later, create a second link record with a new start date. Keep the old link and its demands intact.
- Each demand belongs to exactly one `AgencyCompanyLink`. This ensures the demand identifies both the agency and the company.
- One demand contains one or more job postings. For example, one demand may contain Electrician, Plumber and Welder postings.
- `JobTitle` is the reusable occupation catalogue. `JobPosting` is the actual vacancy requirement under a demand. Do not deactivate the reusable JobTitle catalogue entry just because one demand ends; the same title may be used in future demands.
- Each job posting has its own price history. Different postings can have different prices, even when they are under the same demand. Price versions preserve older prices when the standard price changes.
- `JobPosting` has no separate terms field and no city field. The requirements field can hold essential job-specific requirements; use the status field for the posting's own availability state.
- **Demand status controls the effective availability of its job postings.** If a demand becomes inactive, all postings under it must be treated as inactive/unavailable in searches, application creation and vacancy checks, even if an individual posting's own status still says active. The system should calculate effective availability from both `Demand.status` and `JobPosting.status`; it does not need to update every child row when the demand is deactivated. A posting can also be individually made inactive while its parent demand remains active.
- `Country` remains available for agency/company country and job destination country. `City` has deliberately been removed to keep data entry simple.
- The agency profile page should retrieve linked companies, past and active link periods, demands, postings, applications and deployments through these relationships. **Do not store duplicate copies of those lists on the Agency record and do not create a separate dashboard entity just for the overview.**

**Suggested database rule:** allow historical AgencyCompanyLink rows for the same agency/company pair, but prevent two overlapping active link periods for the same pair. This can be enforced with an appropriate PostgreSQL constraint or application validation.

---

## 3. Candidate, application, preference and document ERD

```mermaid
erDiagram
    CANDIDATE ||--o{ APPLICATION : "makes attempts"
    REFERRAL_PARTNER o|--o{ APPLICATION : "is credited for"

    CANDIDATE ||--o{ CANDIDATE_PASSPORT : "has passport history"
    CANDIDATE ||--o{ CANDIDATE_DOCUMENT : "has personal documents"
    STORED_FILE ||--o{ CANDIDATE_DOCUMENT : "stores file"
    APPLICATION ||--o{ APPLICATION_CANDIDATE_DOCUMENT : "includes candidate files"
    CANDIDATE_DOCUMENT ||--o{ APPLICATION_CANDIDATE_DOCUMENT : "is included in attempts"
    STORED_FILE ||--o{ CANDIDATE_PASSPORT : "stores passport scan"

    CANDIDATE_PASSPORT o|--o{ APPLICATION : "passport used for"
    JOB_PRICE_VERSION o|--o{ APPLICATION : "price version captured by"

    APPLICATION ||--o{ APPLICATION_JOB_PREFERENCE : "lists preferences"
    JOB_POSTING ||--o{ APPLICATION_JOB_PREFERENCE : "is preferred in"
    JOB_POSTING o|--o{ APPLICATION : "is finally selected for"

    APPLICATION ||--o{ APPLICATION_DOCUMENT : "has document history"
    STORED_FILE ||--o{ APPLICATION_DOCUMENT : "stores file"

    APPLICATION ||--o{ APPLICATION_TIMELINE_EVENT : "has timeline"
    APPLICATION ||--o{ APPLICATION_INTERVIEW : "has interviews"
    JOB_POSTING o|--o{ APPLICATION_INTERVIEW : "interview is for"

    CANDIDATE {
        int id PK
        string candidateCode
        string firstName
        string lastName
        date dateOfBirth
        string phone
        string email
        string address
        string status
        datetime createdAt
    }
    REFERRAL_PARTNER {
        int id PK
        string name
        string phone
        string address
        string status
    }
    CANDIDATE_PASSPORT {
        int id PK
        int candidateId FK
        int storedFileId FK
        string passportNumberCipher
        string passportLookupHash
        date issueDate
        date expiryDate
        boolean isCurrent
    }
    CANDIDATE_DOCUMENT {
        int id PK
        int candidateId FK
        int storedFileId FK
        string documentType
        int versionNumber
        boolean isCurrent
        datetime uploadedAt
    }
    APPLICATION_CANDIDATE_DOCUMENT {
        int applicationId PK, FK
        int candidateDocumentId PK, FK
        string purpose
        datetime includedAt
    }
    APPLICATION {
        int id PK
        int candidateId FK
        int referralPartnerId FK
        int usedPassportId FK
        int selectedJobPostingId FK
        int priceVersionId FK
        string applicationCode
        string sourceType
        string status
        string holdReason
        decimal agreedBaseAmount
        decimal agreedTotalSnapshot
        string currency
        datetime appliedAt
        datetime closedAt
    }
    APPLICATION_JOB_PREFERENCE {
        int applicationId PK, FK
        int jobPostingId PK, FK
        int preferenceOrder
        string outcome
        datetime addedAt
    }
    APPLICATION_DOCUMENT {
        int id PK
        int applicationId FK
        int storedFileId FK
        string documentType
        string documentNumber
        date issueDate
        date expiryDate
        string verificationStatus
        int versionNumber
        boolean isCurrent
        datetime uploadedAt
    }
    STORED_FILE {
        int id PK
        string storageKey
        string originalFileName
        string mimeType
        bigint fileSize
        string checksum
        int uploadedById FK
        datetime uploadedAt
    }
    APPLICATION_TIMELINE_EVENT {
        int id PK
        int applicationId FK
        int performedById FK
        string eventType
        string title
        string description
        string fromStatus
        string toStatus
        datetime occurredAt
    }
    APPLICATION_INTERVIEW {
        int id PK
        int applicationId FK
        int jobPostingId FK
        string roundType
        datetime scheduledAt
        datetime completedAt
        string result
        string notes
        int recordedById FK
    }
```

### Candidate and application rules

- A candidate is stored once. One candidate can have many applications, because a failed or stopped candidate may apply again later.
- Each application is one attempt. Do not overwrite an old failed application when the candidate reapplies.
- One application can list multiple job postings through `ApplicationJobPreference` (many-to-many). Store the preference order and the result for each preference.
- An application can have zero or one final selected job posting. It must be one of the job postings already listed in that application's preferences. Validate this in the service/database layer.
- A job posting can be preferred by many applications and can ultimately be selected for many applicants, up to its vacancy capacity.
- `ReferralPartner` is attached to the application so the source and commission can be recorded for each application attempt. The referral partner is optional for direct applicants.

### Passport and documents

- Passport belongs to the candidate, not to one application. Keep passport history in `CandidatePassport`; retain previous passport details rather than overwriting them. The issuing-country field is intentionally omitted to avoid unnecessary data entry; it is not needed for the agreed recruitment workflow.
- `Application.usedPassportId` records which passport was used for that application. It can be empty while the application is on hold. Once a passport is submitted and accepted, link the relevant passport record and allow the workflow to proceed.
- Candidate photo and other personal identity files belong in `CandidateDocument`. The passport scan is attached to its `CandidatePassport` record.
- `ApplicationCandidateDocument` records which candidate-level documents were included in a particular application pack. This lets the application show the photo/other personal documents used for that attempt without copying the underlying file. The same candidate document can be included in multiple application attempts. Validate that the candidate document and application belong to the same candidate.
- PCC, medical, offer letter and work permit belong to a particular application and are stored in `ApplicationDocument`.
- Keep document versions. For example, if a medical examination is repeated, create a new medical document record and mark the earlier one as no longer current. Do not overwrite the old record.
- Store the **actual** issue and expiry dates on each document. Do not permanently assume that PCC is always valid for six months or that every medical certificate has the same validity period. Expiry can be determined from the document's recorded expiry date and applicable rules. Offer-letter expiry should be optional where the document has no explicit expiry date.
- Use private file storage. `StoredFile` stores metadata and a storage key, not the actual binary contents in the relational database. Do not expose passport scans or medical/PCC files through public URLs.

### Application status and timeline

- `Application.status` stores the current status for fast filtering (for example, ON_HOLD, IN_PROGRESS, SELECTED, STOPPED, REJECTED, COMPLETED).
- `ApplicationTimelineEvent` stores a chronological record of important actions and status changes, with the staff user and timestamp. Create timeline entries automatically when documents are uploaded/verified/rejected, interviews are recorded, payments are received, extra costs are added, deployment milestones are recorded, or an application changes status.
- The timeline is a history/read view; the document, payment, interview and deployment tables remain the authoritative records for their own data. Avoid asking staff to enter the same event twice.
- A missing passport should put an application ON_HOLD through application workflow validation. Do not make a passport foreign key mandatory at application creation.
- Interview records should identify the job posting being assessed when the interview is role-specific. If an interview is general and not tied to a specific preference, the posting reference may be empty.

---

## 4. Deployment / candidate journey ERD

```mermaid
erDiagram
    APPLICATION ||--o| APPLICATION_DEPLOYMENT : "may proceed to"
    APPLICATION_DEPLOYMENT {
        int id PK
        int applicationId FK
        string status
        datetime sentToCompanyAt
        string sentTo
        datetime departedNepalAt
        string flightReference
        datetime arrivedAt
        datetime joinedCompanyAt
        string notes
        int updatedById FK
        datetime updatedAt
    }
```

### Deployment milestones

Track these as distinct milestones, not as one vague `SENT` status:

1. Candidate applied.
2. Candidate selected for a particular job posting.
3. Required documents completed.
4. Candidate details/documents sent to the company or agency for processing/evaluation (`sentToCompanyAt`).
5. Candidate departed Nepal (`departedNepalAt`).
6. Candidate arrived in the destination country (`arrivedAt`).
7. Candidate joined the company (`joinedCompanyAt`).

The timestamps can be empty until each milestone occurs. The deployment status is a convenient current-stage field; the milestone dates preserve the actual history. Each milestone update should also create an application timeline event.

---

## 5. Pricing, payment plans, candidate costs, refunds, referral commissions and company expenses

```mermaid
erDiagram
    APPLICATION ||--o{ APPLICATION_PRICE_COMPONENT : "snapshots price breakdown"
    JOB_PRICE_VERSION ||--o{ PRICE_COMPONENT : "defines standard price components"

    PAYMENT_PLAN_TEMPLATE ||--o{ PAYMENT_PLAN_STAGE : "defines stages"
    PAYMENT_PLAN_TEMPLATE ||--o{ APPLICATION_PAYMENT_PLAN : "may be selected for"
    APPLICATION ||--o| APPLICATION_PAYMENT_PLAN : "has a payment plan"
    APPLICATION_PAYMENT_PLAN ||--|{ APPLICATION_INSTALLMENT : "creates amount-based stages"
    APPLICATION ||--o{ CANDIDATE_PAYMENT : "receives candidate payments"
    APPLICATION_INSTALLMENT ||--o{ CANDIDATE_PAYMENT : "can receive partial payments"
    APPLICATION_ADDITIONAL_CHARGE o|--o{ CANDIDATE_PAYMENT : "can also receive payment"

    STORED_FILE o|--o{ CANDIDATE_PAYMENT : "payment receipt"
    STORED_FILE o|--o{ REFUND_PAYMENT : "refund receipt"
    STORED_FILE o|--o{ COMPANY_EXPENSE : "expense receipt"
    STORED_FILE o|--o{ APPLICATION_EXPENSE : "candidate cost receipt"

    APPLICATION ||--o{ APPLICATION_EXPENSE : "incurs actual candidate costs"
    APPLICATION_EXPENSE o|--o{ APPLICATION_ADDITIONAL_CHARGE : "may be charged on"
    APPLICATION ||--o{ APPLICATION_ADDITIONAL_CHARGE : "has extra charges"

    APPLICATION ||--o| APPLICATION_SETTLEMENT : "may need settlement"
    APPLICATION_SETTLEMENT ||--o{ SETTLEMENT_LINE : "contains deductions"
    APPLICATION_SETTLEMENT ||--o{ REFUND_PAYMENT : "returns money through"
    APPLICATION_EXPENSE o|--o{ SETTLEMENT_LINE : "may support deduction"

    APPLICATION ||--o| PARTNER_COMMISSION : "may generate commission"
    REFERRAL_PARTNER ||--o{ PARTNER_COMMISSION : "earns"
    PARTNER_COMMISSION ||--o{ COMMISSION_PAYMENT : "paid through"

    EXPENSE_CATEGORY o|--o{ EXPENSE_CATEGORY : "has subcategories"
    EXPENSE_CATEGORY ||--o{ COMPANY_EXPENSE : "categorises"
    EXPENSE_CATEGORY ||--o{ APPLICATION_EXPENSE : "categorises candidate cost"

    PAYMENT_PLAN_TEMPLATE {
        int id PK
        string name
        decimal minTotalAmount
        decimal maxTotalAmount
        string currency
        boolean active
    }
    PAYMENT_PLAN_STAGE {
        int id PK
        int paymentPlanTemplateId FK
        int sequenceNumber
        string milestoneName
        string triggerEvent
        decimal percentage
    }
    APPLICATION_PAYMENT_PLAN {
        int id PK
        int applicationId FK
        int paymentPlanTemplateId FK
        decimal agreedAmountSnapshot
        string currency
        datetime createdAt
    }
    APPLICATION_INSTALLMENT {
        int id PK
        int applicationPaymentPlanId FK
        int sequenceNumber
        string milestoneNameSnapshot
        string triggerEventSnapshot
        decimal percentageSnapshot
        decimal amountDue
        datetime triggeredAt
        date dueDate
        string status
    }
    CANDIDATE_PAYMENT {
        int id PK
        int applicationId FK
        int installmentId FK "nullable; exactly one payment target required"
        int additionalChargeId FK "nullable; exactly one payment target required"
        decimal amountReceived
        string currency
        string paymentMethod
        string transactionReference
        datetime receivedAt
        int receivedById FK
        int receiptFileId FK
    }
    APPLICATION_PRICE_COMPONENT {
        int id PK
        int applicationId FK
        string componentName
        decimal amount
        string currency
    }
    APPLICATION_EXPENSE {
        int id PK
        int applicationId FK
        int expenseCategoryId FK
        string description
        decimal amount
        string currency
        date incurredAt
        int recordedById FK
        int receiptFileId FK
    }
    APPLICATION_ADDITIONAL_CHARGE {
        int id PK
        int applicationId FK
        int applicationExpenseId FK
        string description
        decimal amount
        string currency
        string status
        datetime chargedAt
    }
    APPLICATION_SETTLEMENT {
        int id PK
        int applicationId FK
        string reason
        decimal totalReceivedSnapshot
        decimal totalDeductions
        decimal refundDue
        string currency
        string status
        datetime calculatedAt
        int recordedById FK
    }
    SETTLEMENT_LINE {
        int id PK
        int settlementId FK
        int applicationExpenseId FK
        string deductionType
        string description
        decimal retainedAmount
        string currency
    }
    REFUND_PAYMENT {
        int id PK
        int settlementId FK
        decimal amountRefunded
        string currency
        string paymentMethod
        string transactionReference
        datetime refundedAt
        int paidById FK
        int receiptFileId FK
    }
    PARTNER_COMMISSION {
        int id PK
        int applicationId FK
        int referralPartnerId FK
        decimal agreedAmount
        string currency
        string status
        string notes
        datetime setAt
    }
    COMMISSION_PAYMENT {
        int id PK
        int commissionId FK
        decimal amountPaid
        string currency
        string paymentMethod
        string transactionReference
        datetime paidAt
        int paidById FK
    }
    EXPENSE_CATEGORY {
        int id PK
        int parentCategoryId FK
        string name
        string scope
        string description
        boolean active
    }
    COMPANY_EXPENSE {
        int id PK
        int expenseCategoryId FK
        string description
        string payee
        decimal amount
        string currency
        date expenseDate
        string expenseFrequency
        string paymentStatus
        date paidAt
        string paymentMethod
        string reference
        int receiptFileId FK
        int recordedById FK
    }
```

### Pricing rules

- The standard price belongs to the individual `JobPosting`, not to the overall `Demand`.
- A job posting can have multiple historical `JobPriceVersion` records. Each version can contain multiple `PriceComponent` rows, allowing the standard price to be itemised.
- When an application is created/agreed, snapshot the applicable price version and its breakdown into the application (`agreedBaseAmount`, `agreedTotalSnapshot`, currency and `ApplicationPriceComponent` records). Later changes to the job posting's standard price must not rewrite an existing candidate's agreed price.
- Extra work for one candidate is not a reason to change the standard price for every applicant on the same posting.

### Configurable percentage-based payment plans

- Do not hardcode exactly two or three instalments, fixed NPR amounts, or a permanent sequence of milestones.
- `PaymentPlanTemplate` stores a reusable payment arrangement. It can have an optional minimum and maximum agreed-price range, so the appropriate plan can be selected according to the application's agreed price. Templates can be made active/inactive and changed for future applications without rewriting an existing application plan.
- `PaymentPlanStage` defines the stages for a template: sequence, milestone/trigger name and percentage of the agreed application amount. Example only: 15%, 35% and 50%. The actual percentages must be configurable by the business, and the percentages for a template must add up to 100%.
- Milestones such as Offer Letter Received, Work Permit Received and Flight can be configured as trigger events. The template can contain two, three or another number of stages as required.
- `ApplicationPaymentPlan` records the template selected and snapshots the agreed amount for that particular application. `ApplicationInstallment` stores the calculated percentage and resulting amount for each stage. Later changes to a template or job posting price must not alter an existing application's agreed payment schedule.
- The application payment plan is calculated from the agreed base/standard amount captured for that application. Additional charges arising later from candidate-specific work are recorded separately and are not silently folded into the original percentage schedule.
- Allow partial payments: multiple `CandidatePayment` records can be recorded against an installment. A payment can also be associated with an individual `ApplicationAdditionalCharge`. A database check must ensure a payment is allocated to exactly one of those obligations. If one receipt covers more than one obligation, record separate payment allocations that share the same receipt/transaction reference; the allocated amounts must add up to the actual receipt total.
- Store the percentage, amount due, currency, triggered date, due date and status as snapshots. Outstanding balance and paid/partially-paid status should be calculated from the payments received.

### Candidate-specific expenses and additional charges

- `ApplicationExpense` records what the company actually spent for one candidate/application (for example, a second medical examination or additional document processing).
- `ApplicationAdditionalCharge` records what amount the company decides to add to that particular candidate's payable amount. It can refer to the expense that motivated it, but it is a separate amount because the cost and the amount charged may differ.
- Do not automatically charge every internal expense to the candidate.

### Stopped applications and refunds

- A stopped application can have one `ApplicationSettlement` summarising the settlement calculation.
- `SettlementLine` records each itemised amount retained for work/cost already completed. It can optionally refer to an `ApplicationExpense` where relevant.
- Calculate the refundable amount from the actual amount received and the agreed itemised deductions. Preserve the calculation and who recorded it.
- `RefundPayment` records the amount actually returned. It supports partial refunds or multiple refund transactions.
- Do not delete candidate payments when refunding. A refund is a separate financial event.
- A settlement/deduction is a business decision; do not automatically treat all internal expenses as allowable deductions.

### Referral commission rules

- A `PartnerCommission` is set per referred application, not as one fixed rate for every candidate.
- Store the agreed commission amount and currency on each commission record. It can vary by candidate and job posting.
- `CommissionPayment` records actual payments to the Refer and supports partial payments.
- A commission is not automatically fixed at NPR 50,000; that was an example amount, not a system-wide rate.

### Company bookkeeping, expense categories and profit

- `CompanyExpense` is the general company bookkeeping ledger for operating and miscellaneous expenses. Examples include office rent, food/refreshments, water, electricity, internet, stationery, transport and small day-to-day purchases.
- `ExpenseCategory` is hierarchical through `parentCategoryId`. Its `scope` should identify whether the category is for `COMPANY` expenses, `APPLICATION` costs or `BOTH`. A top-level category can have subcategories. For example, `Miscellaneous` can contain `Bus Fare`, `Courier`, `Small Purchases` and other subcategories as the business needs them. Other examples include `Office & Utilities → Rent / Electricity / Water / Internet` and `Transport → Bus Fare / Taxi`.
- Each company expense should be recorded as its own dated ledger entry with category, description, amount, currency, payee, payment status, payment method, receipt/reference where available, and the user who recorded it. Recurring expenses such as rent or electricity should be entered for each applicable period; `expenseFrequency` can label recurring versus one-time entries but should not automatically create financial records without review.
- `ApplicationExpense` remains separate for costs that belong to a particular candidate/application. Both general company expenses and candidate-related expenses can use the expense-category hierarchy, with the category scope distinguishing where each category can be used.
- Referral commissions remain in their own records and should not be entered a second time as `CompanyExpense`.
- The CEO's profit/management summary should include collected candidate payments as inflows and subtract recorded company operating expenses, candidate-processing costs actually borne by the business, commissions paid and refunds paid. Do not subtract an expense twice because it is also referenced as a settlement deduction. Do not count an additional charge as collected income until payment is received.
- The dashboard calculation should clearly distinguish cash received/paid from unpaid amounts. It is a practical management summary; formal accounting profit, tax treatment and accrual rules should be confirmed with the business's accountant before representing it as statutory financial reporting.

---

## 6. Users, access levels and audit history

```mermaid
erDiagram
    USER ||--o{ APPLICATION_TIMELINE_EVENT : "performs"
    USER ||--o{ STORED_FILE : "uploads"
    USER ||--o{ CANDIDATE_PAYMENT : "records"
    USER ||--o{ APPLICATION_EXPENSE : "records"
    USER ||--o{ COMPANY_EXPENSE : "records"
    USER ||--o{ REFUND_PAYMENT : "records"
    USER ||--o{ COMMISSION_PAYMENT : "records"
    USER ||--o{ AUDIT_LOG : "is actor"

    USER {
        int id PK
        string fullName
        string email
        string passwordHash
        string role
        string status
        datetime createdAt
        datetime lastLoginAt
    }
    AUDIT_LOG {
        int id PK
        int userId FK
        string action
        string entityType
        string entityId
        json beforeData
        json afterData
        datetime occurredAt
    }
```

### Exactly two access levels

| Access area | CEO | Staff |
|---|---:|---:|
| Agencies, companies, demands and postings | Full | Full operational access |
| Candidates, applications, documents, interviews and timeline | Full | Full operational access |
| Deployment milestones | Full | Full operational access |
| Candidate instalments and payment collection status | Full | Operational access |
| Candidate-specific additional charges and refund processing | Full | Operational access, subject to business policy |
| Candidate-specific processing cost records | Full | Operational access to the entries needed for the application; confirm whether staff may see cost amounts |
| Referral commission records and payments | Full | Operational access, subject to business policy |
| General company expense ledger | Full | No access |
| Company-wide profit and confidential financial reports | Full | No access |
| User and system administration | Full | No access unless explicitly delegated later |

**Security implementation:** use a simple `User.role` enum with `CEO` and `STAFF` for the two agreed levels. Enforce access in backend API authorization as well as the frontend. Hiding a navigation item is not security. The CEO-only restrictions for company expenses and profit reporting must be enforced server-side.

The exact visibility of individual commission/refund amounts can be refined with the business. The table above assumes staff can carry out operational commission/refund work, while the company-wide expense ledger and profit reports stay CEO-only.

`AuditLog` records important create/update/delete actions and who performed them. It is not a substitute for the application timeline: AuditLog is for accountability across the system; ApplicationTimelineEvent is the business-facing chronological story of a candidate's application.

---

## 7. Key relationship/cardinality checklist

| From | To | Relationship |
|---|---|---|
| Country | OverseasAgency | 1 to many |
| Country | Company | 1 to many |
| Country | JobPosting | zero or one destination country per posting |
| OverseasAgency | AgencyCompanyLink | 1 to many over time |
| Company | AgencyCompanyLink | 1 to many over time |
| AgencyCompanyLink | Demand | 1 to many |
| Demand | JobPosting | 1 to many |
| JobTitle | JobPosting | 1 to many |
| JobPosting | JobPriceVersion | 1 to many over time |
| JobPriceVersion | PriceComponent | 1 to many |
| Candidate | Application | 1 to many attempts |
| Candidate | CandidatePassport | 1 to many historical passports |
| Candidate | CandidateDocument | 1 to many |
| Application | CandidateDocument | many to many through ApplicationCandidateDocument |
| CandidatePassport | Application | one passport can be used by many applications; an application uses zero or one passport |
| Application | JobPosting | many to many through ApplicationJobPreference |
| Application | JobPosting (selected) | an application selects zero or one; a posting can be selected by many applications |
| Application | ApplicationDocument | 1 to many versions/documents |
| Application | ApplicationTimelineEvent | 1 to many |
| Application | ApplicationInterview | 1 to many |
| Application | ApplicationDeployment | zero or one deployment record per application in the initial model |
| Application | ApplicationPaymentPlan | zero or one |
| PaymentPlanTemplate | PaymentPlanStage | 1 to many |
| PaymentPlanTemplate | ApplicationPaymentPlan | 1 to many |
| ApplicationPaymentPlan | ApplicationInstallment | 1 to many |
| ApplicationInstallment | CandidatePayment | 1 to many partial payments |
| ApplicationAdditionalCharge | CandidatePayment | 1 to many partial payments |
| Application | ApplicationExpense | 1 to many |
| Application | ApplicationAdditionalCharge | 1 to many |
| Application | ApplicationSettlement | zero or one settlement in the initial model |
| ApplicationSettlement | SettlementLine | 1 to many |
| ApplicationSettlement | RefundPayment | 1 to many refund transactions |
| ReferralPartner | PartnerCommission | 1 to many |
| Application | PartnerCommission | zero or one commission in the initial model |
| PartnerCommission | CommissionPayment | 1 to many partial payments |
| ExpenseCategory | ExpenseCategory | one parent category can have many subcategories |
| ExpenseCategory | CompanyExpense | 1 to many; categories can also have child subcategories |

---

## 8. Important validation and integrity rules

These rules should be enforced in the final database/API design, not just described in the UI:

1. A demand must reference one valid `AgencyCompanyLink`; its agency and company are obtained through that link.
2. Historical AgencyCompanyLink records must remain available after a relationship ends. A later renewed relationship gets a new record.
3. A job posting belongs to one demand and one reusable job title. The posting has no city or terms field.
4. Vacancies, price amounts, payment amounts, commission amounts and expense amounts must be non-negative; amounts should use appropriate decimal precision and an explicit currency.
5. A demand marked inactive makes every job posting beneath it unavailable, regardless of the posting-level status. Do not deactivate the reusable JobTitle catalogue entry as a side effect.
6. Each active payment-plan template must have a valid price range (where configured), and its stage percentages must add up to 100%. The application-specific plan and calculated instalments must preserve snapshots.
7. Company expense categories may have parent categories and subcategories; an expense should normally be assigned to a leaf/subcategory.
8. A job posting's price versions should not have overlapping effective periods where the business expects only one applicable current price.
9. An application may have multiple preferences, but its selected job posting must be among those preferences.
10. Only one current passport should exist for a candidate at a time; older passport rows remain for history.
11. Only one current version of a given application document type should be marked current at a time; previous versions remain stored.
12. A missing passport is allowed at application creation and should place the application on hold. The system must not silently treat it as verified.
13. A candidate reapplication creates a new Application. Do not re-open or overwrite a previous failed attempt as a shortcut.
14. Application-specific extra costs must not change the standard JobPosting price for other candidates.
15. An actual expense and a candidate additional charge are different records and may have different amounts.
16. A refund is a new transaction; it must not delete or rewrite the payments that were originally received.
17. A commission is individually agreed per application; do not hardcode a universal amount.
18. A candidate deployment is distinct from selection. Selected, sent to employer, departed Nepal, arrived and joined are separate milestones.
19. Staff/CEO permissions must be checked by backend endpoints for every sensitive operation.
20. Important actions must have user/time audit information and, where relevant, an application timeline event.
---

## 9. Decisions already reflected and points intentionally left configurable

### Reflected in this ERD

- Country has many overseas agencies.
- One agency can work with multiple companies, and one company can work with multiple agencies.
- Agency/company links can end and later recur; retain historical periods.
- Demands belong to a specific agency/company link.
- A demand can contain multiple job postings.
- Each job posting has its own standard price and price history. Job postings have no City or terms field; an inactive demand makes its child postings unavailable.
- One candidate can have multiple application attempts.
- One application can include multiple job-posting preferences and can eventually select one of them.
- Passport belongs to the candidate; the application records which passport was used.
- PCC, medical, offer letter and work permit are application-level documents with dates and version history.
- Application timeline records the events throughout processing.
- Track sending candidate details to employer/agency, departure, arrival and joining separately.
- Use configurable payment-plan templates with percentage-based stages and optional price ranges; offer letter, work permit and flight are examples of trigger milestones, not hardcoded fixed instalments.
- Record candidate-specific extra costs, additional charges, refunds and itemised settlement deductions.
- Record individually agreed referral commissions and actual commission payments.
- Record general company expenses separately from candidate-specific processing costs, with hierarchical expense categories and miscellaneous subcategories for bookkeeping.
- Two access levels only: CEO and Staff; company-wide expenses and profit reports are CEO-only.
- Agency overview is a query/reporting view over existing related entities, not duplicated Agency columns or a separate business entity.

### Kept configurable because the exact operational rule has not been fully confirmed

- The actual payment-plan templates, price bands, percentages and milestone triggers. The design supports any number of stages; Offer Letter, Work Permit and Flight are example triggers, not a fixed schedule.
- Whether staff can see individual commission/refund amounts or only carry out their operational processing. The current proposal grants operational access but keeps company-wide expenses and profit reports CEO-only.
- The precise rules for when a commission becomes payable.
- Whether a job posting destination country can differ from the company's country; only country-level destination data is included.
- Whether more than one deployment attempt can occur for a single application. The initial model uses zero-or-one deployment record per application; if repeat dispatches are needed, expand to deployment records plus deployment events.
- Any formal accounting/tax treatment of profit. The proposed report is a practical management summary, not a substitute for a full accounting ledger.

---

## 10. Migration and redesign approach (no implementation prompt yet)

The business design can be restarted cleanly without immediately destroying the current database.

1. Preserve the current repository and existing migration history as a reference until the new model is approved and tested.
2. Inspect the current development database and migration status. Establish whether it contains any data that must be kept and whether the existing migration chain has been shared/deployed.
3. Create a separate development database for the redesigned schema. Build and test the new Prisma schema and baseline migration there.
4. If the old database is genuinely disposable and the old migrations were never used outside local development, a fresh baseline can be adopted after explicit verification.
5. If any environment contains important data or has applied migrations, migrate forward with reviewed migrations and data mapping. Do not delete or edit applied migrations to make the history look tidy.
6. Do not reset, drop or overwrite any database until the target database, backup and data-retention decision are explicit.

**No code, schema, database or migrations were changed as part of preparing this ERD v1.1.** The next step after the user approves the model is to prepare a separate implementation prompt and migration plan.
