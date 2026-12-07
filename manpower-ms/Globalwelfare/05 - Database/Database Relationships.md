# Database Relationships

Prisma maps domain models to PostgreSQL tables. Use [[Schema Inventory]] for the complete model list, keys, foreign keys and indexes. The following diagram shows the recruiting backbone. Each demand points to one agency/company link. The schema permits multiple postings even though the normal creation route takes one.

```mermaid
erDiagram
    OverseasAgency ||--o{ AgencyCompanyLink : represents
    Company ||--o{ AgencyCompanyLink : employs
    AgencyCompanyLink ||--o{ Demand : receives
    Demand ||--o{ JobPosting : contains
    Candidate ||--o{ Application : submits
    Application ||--o{ ApplicationJobPreference : ranks
    JobPosting ||--o{ ApplicationJobPreference : appears_in
    Application ||--o{ ApplicationInterview : records
    JobPosting o|--o{ ApplicationInterview : concerns
    Application ||--o| ApplicationDeployment : tracks
```

ApplicationCandidateDocument links a reusable candidate document to a specific application. ApplicationDocument instead belongs directly to an application. At selection, the application references both the posting and its effective JobPriceVersion; component values are copied into ApplicationPriceComponent. ApplicationPaymentPlan owns installments; PaymentAllocation distributes one CandidatePayment across installment or additional-charge obligations. ApplicationSettlement owns retained lines and refund records. PartnerCommission owns commission payouts.

**Active SQL.** The v1.1 baseline creates the tables and adds rules Prisma types alone cannot express, including period exclusions, current-version uniqueness, allocation balancing, snapshot totals, and refund/commission ceilings. The separate trigger-variable migration replaces five finance functions. Its directory name sorts before the baseline under the shared date prefix. Fresh deployment and actual applied history are unverified. Inspect migration status on the intended development database before reasoning about installed functions. The ten SQL migrations under legacy-v0.3 belong to an archived schema.

See [[Agencies and Demands]], [[Finance and Payments]] and [[Local Operations]].

## Source references

[schema.prisma](<../../api/prisma/schema.prisma>) · [migration.sql](<../../api/prisma/migrations/20261127_init_v1_1/migration.sql>) · [migration.sql](<../../api/prisma/migrations/20261127_fix_trigger_variables/migration.sql>) · [schema.prisma](<../../api/prisma/legacy-v0.3/schema.prisma>) · [tests.sql](<../../db/tests.sql>)
