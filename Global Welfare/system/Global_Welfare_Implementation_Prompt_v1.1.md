# Global Welfare — Claude Code Implementation Prompt

**Target design:** `Global_Welfare_Final_Logical_ERD_v1.1.md`
**Recommended strategy:** clean Prisma schema and fresh development database, while retaining the existing application and protecting against accidental use of a shared/production database.
**Current stack to verify:** React + TypeScript + Vite, Express + TypeScript, PostgreSQL, Prisma ORM 6.19.3. Do not upgrade major framework/ORM versions as part of this task unless a verified blocker requires it and the user approves.

---

## MASTER PROMPT — COPY FROM HERE INTO CLAUDE CODE

You are working on the **Global Welfare Manpower Management System**, used by a Nepal-based recruitment/manpower business. Your task is to rebuild the database foundation around the approved logical ERD, then adapt the existing backend and frontend to use it. This is a redesign of the data layer and its dependent workflows, **not permission to throw away the entire application or rewrite unrelated features**.

### 0. Source of truth and project location

The approved business design is **Global Welfare Final Logical ERD v1.1**. The user should place the file in the repository at:

`docs/architecture/Global_Welfare_Final_Logical_ERD_v1.1.md`

If it is not there, search the repository for the exact filename. If the document cannot be found, stop before designing the schema and ask the user to add it. Do not silently substitute an earlier ERD version or invent a replacement.

The application has previously been located under:

`Global Welfare/system/manpower-ms/`

Inspect the actual repository structure instead of assuming paths. The API directory has previously been `api/`, and the project has used React + TypeScript + Vite, Express + TypeScript, PostgreSQL and Prisma 6.19.3. Verify the actual package files and versions before changing anything.

**Business context:**
- `OverseasAgency` means the foreign recruitment agency that sends demand to the Nepal-based business.
- `Company` means the foreign employer that needs workers. It does not mean the Nepal-based manpower business that owns this system.
- `AgencyCompanyLink` connects an overseas agency and a foreign employer for a particular period. A relationship can end and start again later; retain each historical link record.
- `Demand` belongs to one specific `AgencyCompanyLink` and is the umbrella request.
- A `Demand` contains multiple `JobPosting` records. Each posting represents one job title/trade, such as Electrician, Plumber or Welder, and has its own vacancies, salary, requirements, status and price history.
- A candidate can have multiple application attempts over time. One application can list multiple job-posting preferences and can eventually select only one of those preferences.
- Candidate passport is candidate-level; PCC, medical, offer letter and work permit are application-level documents.
- Payment plans are configurable percentage-based stages, not permanently fixed to two or three instalments.
- Candidate-specific actual expenses, extra charges, payments, refunds, referral commissions and general company expenses are separate records.
- There are exactly two access levels: `CEO` and `STAFF`. Staff can use recruitment and candidate-level operational features, but must not access the general company-expense ledger or company-wide profit reports. The CEO has full access.

### 1. Critical safety requirements

The user has confirmed that the current database contains only disposable test data and no valuable business records. This authorises a clean development rebuild, **but it does not authorise accidentally dropping an unknown remote/shared/production database**.

Before destructive work:

1. Run `pwd`, `git status --short`, inspect the repository root, and locate `AGENTS.md`, `CLAUDE.md`, `README` files, package manifests, Prisma schema/configuration, `.env.example` and migration directories.
2. Identify the actual API directory and the exact Prisma version. Keep the installed Prisma major version (expected 6.19.3) unless the user explicitly approves an upgrade.
3. Inspect environment variable names and determine which database the current development process targets. You may inspect connection configuration, but **never print, log, paste, or commit credentials, tokens, passwords, or full connection URLs**. When reporting the target, mask credentials and show only a safe host/database identifier.
4. Check whether any existing environment other than this developer's disposable local/test database has applied the current migrations. Inspect documented deployment configuration and repository scripts. Do not assume a migration history is private just because the local database data is disposable.
5. Make a database backup/dump before resetting, even though the user says its contents are test data. Keep the backup outside the active Prisma migration directory and do not commit credentials or data dumps.
6. Prefer creating a separate clean development database with an explicit name such as `globalwelfare_v2_dev`. Point only the local development environment at it. Do not overwrite a hosted database or shared environment.
7. If the existing database is confirmed to be the local disposable test database, it may be dropped/recreated if necessary. Before executing a destructive command, print the sanitized database target and state exactly what will be dropped. Do not use a wildcard or an unverified environment variable.
8. If you cannot reliably prove that the target is the disposable local/test database, **stop before any destructive command**. Prepare the schema and migration files, report the blocker and request the exact target confirmation. Do not guess.
9. Preserve the original schema and migration history in Git history or an archive outside `prisma/migrations/`. Do not leave legacy SQL migration folders inside the active Prisma migrations folder, because Prisma would treat them as active migration history.
10. Never run `git reset --hard`, force-push, delete user changes, or overwrite unrelated files. Keep all pre-existing uncommitted user work intact.

The user wants a clean, manageable database foundation. If inspection confirms the existing migrations have only ever been used in the disposable local project and no shared/staging/production environment depends on them, replace the active migration chain with one clean baseline migration for the new schema. If any shared or deployed environment has applied the old chain, do not rewrite that shared history; keep it intact and propose a safe cutover/new-database plan.

### 2. Work in phases

Work in the following order. Keep the phases distinct and report what changed after each phase.

#### Phase A — Repository and database audit

Read the existing application before editing it. Inspect at minimum:

- Current `schema.prisma`, Prisma config and all migrations.
- API routes/controllers/services, validation schemas, auth middleware and error handling.
- Frontend pages, forms, tables, navigation, hooks and API clients that depend on existing models.
- File-upload/storage implementation and environment variables.
- Existing scripts for dev, build, test, Prisma generate/migrate/seed.
- Existing authentication, user roles and sessions.

Prepare a concise dependency map showing which API and UI areas use the old data models. Identify obsolete models, duplicate relationships, schema/migration mismatches, existing functionality that must be preserved, and missing functionality required by ERD v1.1.

Do not change code in this audit phase. Then proceed if the ERD file is present and the destructive database target can be safely identified under Section 1. If a blocker prevents safe destructive work, stop and report it without asking broad questions unrelated to the blocker.

#### Phase B — Finalise the physical Prisma schema

Translate ERD v1.1 into a coherent PostgreSQL/Prisma schema. Keep the approved business meaning and cardinalities. Before coding a special constraint that Prisma cannot represent directly, document the reason and implement it in SQL migration or service validation as appropriate.

Use clear, consistent model names and field names. Use Prisma relations with explicit relation names where multiple relations connect the same models. Use appropriate decimal types for all money values and explicit currencies. Avoid JavaScript floating-point arithmetic for money; use `Prisma.Decimal` or safe decimal arithmetic and serialize money consistently through the API.

Do not add the removed `City` model, passport issuing-country field, or JobPosting terms field. Do not rename `Company` back to `ForeignEmployer`. The agreed join model name is `AgencyCompanyLink`, not `AgencyCompanyRelationship` or `AgencyCompanyEngagement`.

Implement or preserve these model groups and rules:

**A. Countries and business relationships**
- `Country`, `OverseasAgency`, `Company`, `AgencyCompanyLink`, `Demand`, `JobTitle`, `JobPosting`, `JobPriceVersion`, `PriceComponent`.
- Country can have many agencies and companies. Keep destination country at country-level if used; do not introduce City.
- `AgencyCompanyLink` connects one agency and one company for one historical working period. The same pair may have multiple non-overlapping link records over time. Do not impose a global unique constraint on `(agencyId, companyId)` that prevents a later renewed relationship.
- One `Demand` belongs to exactly one `AgencyCompanyLink`. Derive its agency and company from that link; do not duplicate independent agency and company foreign keys on Demand unless there is a well-justified integrity reason.
- One `Demand` has one or more job postings. A posting belongs to one demand and one reusable job title.
- A `JobTitle` catalogue item remains reusable and active even when an individual demand closes.
- Each `JobPosting` has its own price versions and itemised components. Updating a later price must not rewrite prior application price snapshots.
- No City field/entity and no JobPosting terms field. Keep requirements if they are part of v1.1.
- An inactive Demand makes every child JobPosting effectively unavailable for search, new preferences, selection and vacancy checks. Do not automatically deactivate the reusable JobTitle. A child posting can also be independently inactive while the parent demand is active. Prefer a derived effective-availability check (`Demand.status` AND `JobPosting.status`) over mass-updating child rows.
- The Agency profile/overview must query and show current and historic AgencyCompanyLink rows, companies, demands, job postings, applications/candidates and deployment milestones. Do not denormalise these lists into the Agency table or create an artificial dashboard entity.

**B. Candidate, passport, documents and applications**
- `Candidate`, `ReferralPartner`, `CandidatePassport`, `CandidateDocument`, `StoredFile`, `ApplicationCandidateDocument`, `Application`, `ApplicationJobPreference`, `ApplicationDocument`, `ApplicationTimelineEvent`, `ApplicationInterview`.
- One candidate can have multiple application attempts. A reapplication creates a new Application; do not overwrite or reopen a historical failed/stopped attempt just to reuse its row.
- An application can have multiple `ApplicationJobPreference` records. Keep preference order and per-preference outcome. A final selected posting is optional and must be one of that application's preferences. Validate this in the service layer and, where practical, with a database constraint.
- Only final selected applicants count against a JobPosting's vacancy capacity; preference records alone do not consume vacancies. Enforce vacancy capacity transactionally to prevent concurrent over-selection.
- `ReferralPartner` is linked to an Application so the source can be recorded per application attempt. A candidate may be referred on one attempt and direct on another if business data says so.
- Passport belongs to Candidate and has history. Omit issuing country. Keep at most one current passport per candidate, while retaining previous passport records. `Application.usedPassportId` is optional when the application is first created and records which passport was used for that attempt. Validate that the passport belongs to the same candidate as the application.
- Candidate photo/personal documents are candidate-level and can be attached to an application pack through `ApplicationCandidateDocument`. Validate that the document and application belong to the same candidate.
- PCC, medical, offer letter and work permit are application-level documents. Store document type, document/certificate reference where applicable, issue date, optional expiry date, verification status, current/version information and private StoredFile reference. Store actual expiry dates; do not hardcode PCC as exactly six months or impose a universal medical validity period. Offer-letter expiry can be null.
- Repeated medical/PCC uploads create new document records and preserve old versions. Enforce no more than one current document version for a document type/application combination.
- File metadata belongs in `StoredFile`; actual binaries remain in private storage. Do not expose identity/medical documents with public URLs. Validate file type and size, authorise downloads on the server, and do not use client-supplied storage paths as trusted locations.
- A missing passport is allowed at application creation and places the application `ON_HOLD` with an explicit reason. Do not fake a passport record or mark it verified.
- `ApplicationTimelineEvent` records status changes and important business events automatically. It should be a history/read surface, not a second manually maintained source for payments/documents/interviews. Record actor and timestamp. Do not duplicate event entry manually when the source operation can emit the timeline event itself.
- Interviews can be multiple rounds and optionally linked to the specific preferred JobPosting being assessed. General interviews may have no posting link.

**C. Deployment milestones**
- Implement `ApplicationDeployment` as optional per Application initially, following v1.1.
- Track distinct milestones: sent to employer/agency for evaluation/processing, departed Nepal, arrived in destination country, joined employer. Keep timestamps and actor/notes/reference information where useful.
- Selection is not the same as being sent; being sent is not the same as departing; departure is not arrival; arrival is not joining.
- Each milestone update must also add a timeline event. Do not mark all milestones as complete when one is updated.

**D. Price snapshots and configurable payment plans**
- Keep standard price on each JobPosting's `JobPriceVersion`, with `PriceComponent` breakdown.
- When an Application's agreed price is set, snapshot the applicable price version, total, currency and components. Later price edits must not mutate existing application agreements.
- Implement configurable `PaymentPlanTemplate` and `PaymentPlanStage`, including price ranges (when configured), currency, stage order, trigger/milestone and percentage. The stage percentages of an enabled template must total exactly 100. Handle decimal precision deliberately and ensure final calculated stages sum exactly to the agreed base amount; apply any rounding remainder deterministically to the last stage.
- Do not hardcode two or three stages or fixed amounts. The examples Offer Letter, Work Permit and Flight are editable trigger names, not permanent mandatory stages.
- An Application may receive one selected payment-plan snapshot (`ApplicationPaymentPlan`) containing the agreed amount and currency. Create application-specific `ApplicationInstallment` snapshots from the template. Later template edits must not rewrite existing plans/installments.
- Support configurable amount ranges so the correct payment plan can be selected based on the agreed price. If no single matching active template exists or ranges overlap ambiguously, do not silently choose one: require an explicit selection and show a clear validation message.
- Trigger a stage idempotently when the corresponding milestone occurs. The same milestone must not create duplicate installments or trigger the same stage twice. Provide a way for an authorised user to correct/cancel a mistaken trigger with audit history.
- Support partial payments. One payment allocation must target exactly one installment OR one additional charge. Enforce this invariant in the database (PostgreSQL CHECK constraint if supported in the target table design) and API. If one bank/cash receipt covers multiple obligations, store separate allocations sharing one transaction/receipt reference and ensure allocations sum to the receipt total. Do not over-allocate an installment or charge.
- Outstanding balances and paid/partially-paid status should be derived from valid payment allocations, not manually edited counters.
- Extra application charges created later must not silently change the original percentage-based payment schedule. They are separately payable obligations.

**E. Candidate expenses, additional charges, settlement/refunds and commissions**
- `ApplicationExpense` records what the business actually spent for a candidate/application, e.g. repeated medical, extra document work or candidate transport.
- `ApplicationAdditionalCharge` records an independently agreed amount charged to that candidate. It may refer to an ApplicationExpense, but the amount may differ. Do not automatically pass every expense to the candidate.
- When an application is stopped and a refund is needed, preserve all original payments. Create one `ApplicationSettlement` with itemised `SettlementLine` deductions and a calculated refund due. The refund is based on actual received payments less agreed retained amounts and any other explicitly approved adjustments. Do not automatically deduct every expense. Validate total retained deductions and refund due; no negative refund and no refund greater than net funds received.
- `RefundPayment` records actual refund transactions, supporting partial/multiple refunds. Cumulative refunds cannot exceed the refund due. A refund is a new outflow record, never a deletion/edit of the original CandidatePayment.
- `PartnerCommission` is agreed individually per referred Application and records its own amount/currency/status. Do not hardcode NPR 50,000. It may vary with the candidate and JobPosting. `CommissionPayment` supports partial/multiple commission payments; cumulative payments cannot exceed the agreed commission unless an authorised adjustment workflow exists.
- Keep the application-level Refer attribution and commission tied together. Validate that the commission's referral partner matches the application referral partner.

**F. General company bookkeeping and expenses**
- `ExpenseCategory` is hierarchical through `parentCategoryId`, and scope distinguishes `COMPANY`, `APPLICATION` or `BOTH` categories.
- `CompanyExpense` is the general company cashbook/expense ledger: office rent, food/refreshments, water, electricity, internet, stationery, transport, bus fares, taxi, courier, small purchases and miscellaneous daily expenses.
- Provide parent categories and editable subcategories. Examples: `Office & Utilities -> Rent / Electricity / Water / Internet`; `Food & Refreshments -> Meals / Drinking Water`; `Transport -> Bus Fare / Taxi`; `Miscellaneous -> Bus Fare / Courier / Small Purchases / Other`. These are examples/seed categories, not hardcoded unchangeable lists. An authorised user should be able to add or deactivate categories. Preserve categories already used by historical expense rows.
- Record each general company expense as a dated ledger row with category/subcategory, description, amount, currency, payee, one-time/recurring label, payment status, paid date/method, optional reference/receipt and recorded-by user. Do not auto-create recurring expense payments without user review; each real expense period should be recorded as its own ledger transaction.
- `ApplicationExpense` remains separate and records candidate-specific processing outflows. It can use categories whose scope permits APPLICATION or BOTH.
- Do not also record a commission payment as CompanyExpense. Do not duplicate an application expense in the general company-expense ledger.
- CEO profit/management summary is a practical cash-basis management view: include candidate money actually received as inflow; subtract actual company operating expenses paid, candidate-processing expenses paid by the business, commissions actually paid and refunds actually paid. Do not count unpaid additional charges as income. Avoid double-counting an expense because it also supports a settlement deduction. Distinguish paid vs unpaid obligations and cash received vs amounts due. Label this as a management summary, not statutory accounting/tax profit.

**G. Users, security and audit**
- Implement exactly two roles: `CEO` and `STAFF`. Prefer the simple role model in ERD v1.1 unless an existing architecture imposes a compatible reason to retain an internal permission abstraction. Do not keep a confusing three-tier access system.
- CEO: full access to all operations, general company expenses, confidential profit/financial summaries and user/system administration.
- STAFF: full recruitment operations and candidate-level operational workflow, including candidate payment collection/status and candidate-specific processing costs needed for applications. Staff must not access the general `CompanyExpense` ledger, company-wide operating expense totals, profit dashboard or confidential company financial summaries. Apply these restrictions in backend authorization and queries, not only by hiding frontend menu items.
- Candidate-related payment/refund/commission functions should follow the approved operational screen access. Do not reveal CompanyExpense or profit data in general list endpoints, exports, dashboard aggregates, error messages or API payloads to staff.
- Preserve secure authentication and password hashing. Do not seed a publicly known default password. If a seed CEO user is needed, use an environment-provided secret or a safe setup flow and never commit credentials.
- Keep audit history for important financial and administrative changes. The application timeline and general AuditLog serve different purposes: timeline = candidate-facing business story; audit log = system accountability.

### 3. Database and migration rebuild strategy

After Phase A establishes the actual environment and migration usage:

1. Preserve the old Prisma schema and migration chain in Git history or an archive folder outside the active `prisma/migrations` path.
2. If no shared/staging/production database depends on the old migration history, create a clean active migration directory containing one initial baseline migration generated from the final schema. Use Prisma 6.19.3 commands and verify the result. Keep all custom SQL constraints/indexes in that baseline migration.
3. Create/use the fresh development database identified in Phase A. Apply the new migration history there, generate Prisma Client and run the seed script.
4. Never use `prisma db push` as the long-term migration strategy. The committed migration SQL is the source of truth for future environments.
5. Do not run a reset command against any unverified or shared DB. Prisma `migrate reset` is development-only. Use the appropriate Prisma 6 migration workflow for the exact environment.
6. Keep future schema changes as new timestamped migrations. Never edit a migration after it has been applied to a shared environment.
7. Verify the active migrations folder contains only the new baseline and migration lock file after the clean rebaseline. Verify the database `_prisma_migrations` table agrees with the active migration history.
8. Update `.env.example` with variable names/placeholders only. Do not commit real `.env`, secrets, dumps or uploaded identity files.

Keep Prisma pinned to the version currently used by this project (expected `6.19.3`). Consult Prisma ORM v6 documentation for command behaviour; do not accidentally apply Prisma 7 configuration or command changes.

### 4. Backend implementation

Adapt the existing Express/TypeScript API rather than creating a parallel API with duplicate logic.

- Use service/repository boundaries consistent with the existing project. Keep Prisma access out of unrelated route handlers where that matches the current architecture.
- Add request validation (use the project's existing validation library if present) for all create/update operations.
- Use database transactions for multi-row operations: creating a candidate plus application/preferences; selecting a candidate while checking vacancies; snapshotting price/payment plan; recording payment allocations; creating settlements/refunds; creating commissions/payments; and updating deployment milestone plus timeline event.
- Add centralized server-side authorization middleware/policies for CEO-only CompanyExpense and profit data.
- Ensure all queries, search, pagination, filters and aggregates are scoped to the user's permissions.
- Implement effective JobPosting availability using both demand and posting status consistently across list/detail/search/application-preference/selection endpoints.
- Add endpoints/services for agency profile/overview data, joining current and historic company links, demands, postings, applications and deployment progress.
- Ensure application reapplication creates a new attempt and does not duplicate/overwrite candidate identity information.
- Ensure file upload/download authorization and private file storage rules.
- Do not expose Prisma errors, SQL details, passwords, secrets or document storage keys to the client. Keep useful server-side logs with request IDs.
- Add consistent error responses and handle unique/FK/check constraint violations in a user-friendly way.

### 5. Frontend implementation

Preserve the current React + TypeScript + Vite architecture and the established design language unless there is a verified usability issue. Do not redesign unrelated pages as part of this task.

Implement or update the interfaces needed to exercise the new data model:

1. **Agency directory and Agency Overview:** search agency; show contact/country/status; current and historical AgencyCompanyLink periods; linked companies; demands; job postings; applicant/application counts; selected/sent/departed/arrived/joined candidates. Use filters and linked tables. Do not create duplicate data storage for this overview.
2. **Company and agency links:** create/end a link period; create a new period when the pair starts working together again; preserve history.
3. **Demand and JobPosting:** create a demand under one AgencyCompanyLink; add multiple job postings with reusable JobTitle; maintain individual vacancy, salary, requirements, status and price versions. Show inherited unavailability when a demand is inactive.
4. **Candidate intake:** create candidate, optional passport, referral attribution and one application with one or more job preferences; show ON_HOLD when passport is missing.
5. **Documents:** candidate personal documents and per-application PCC/medical/offer letter/work permit, with issue/expiry dates, verification state and version history.
6. **Application workspace:** selected job posting, preference outcomes, status, interviews, application timeline and document checklist.
7. **Deployment:** record sent to employer/agency, departure, arrival and joining separately.
8. **Payment-plan configuration:** CEO/admin workflow to configure price ranges, percentage stages and trigger events. Validate percentages sum to 100 and price ranges are unambiguous.
9. **Application payment view:** display generated installments, trigger states, partial payments, amounts due and paid balances. Additional candidate charges must appear separately.
10. **Settlement/refund:** record stop reason, itemised deductions and actual refund transactions. Do not erase payment history.
11. **Referral commission:** enter individual commission amount per application and record partial payments.
12. **Company bookkeeping:** CEO-only expense ledger, category/subcategory management, date filters and paid/unpaid status. Include editable Miscellaneous subcategories.
13. **Profit summary:** CEO-only practical cash-basis summary with visible inflow/outflow breakdown and no double counting.
14. **Users:** CEO and Staff roles only. Ensure staff cannot reach restricted screens or data through direct URL/API requests.

Use proper loading, empty, error and success states. Do not use fake hardcoded records in production screens. Use seeded development data only in development/test environments.

### 6. Seed data

Create a repeatable seed script with modest, clearly fictional development data only:
- A small set of countries, agencies and companies.
- A few AgencyCompanyLink historical/current examples for the same pair (to test end-and-return behaviour).
- Several demands and job postings with reusable job titles.
- Sample candidates, preferences, documents/statuses and deployment milestones.
- At least two payment-plan templates with different price bands/stage percentages; all stage percentages must total 100.
- Expense categories and sample subcategories including Office & Utilities, Food, Transport and Miscellaneous.
- Candidate-level sample expenses/charges, payments, commission and a stopped-application settlement/refund.

Do not insert real personal information. Make the seed idempotent where practical. Do not automatically create a production CEO password. Document a secure first-CEO setup process.

### 7. Tests and verification

Add/update tests for business invariants, not just happy-path rendering. At minimum verify:

**Business relationships**
- Same agency/company can have a completed historical link and a new active link.
- A demand cannot be created without a valid AgencyCompanyLink.
- Demand and JobPosting/company/agency views resolve through the correct link.
- Inactive demand makes postings unavailable for new applications and selection; reusable JobTitle stays active.

**Applications**
- Candidate can have a later new application after a previous attempt is stopped/rejected.
- One application can have multiple preferences.
- Selected posting must be one of its preferences.
- Missing passport leads to ON_HOLD and can be completed later.
- Passport/document from another candidate cannot be attached to an application.
- Only selected applications consume vacancies; race/concurrency checks prevent exceeding vacancies.

**Documents/timeline/deployment**
- Document versions preserve old records and only one current version is allowed per type/application.
- A repeated medical document does not overwrite its prior version.
- Upload/verify/reject/status/deployment/payment events appear in the application timeline once, not twice.
- Sent, departed, arrived and joined are separate milestones.

**Prices and payments**
- Existing application price snapshot does not change when JobPosting price changes.
- Valid percentage plan adds to exactly 100%; invalid totals are rejected.
- Price-range selection is deterministic and rejects ambiguous overlapping plans.
- Milestone trigger creates the correct installment once (idempotent).
- Partial payments correctly recalculate balances.
- A payment allocation cannot target both/neither installment and additional charge.
- Payment allocation cannot exceed outstanding balance.
- Additional charges do not rewrite original installment amounts.

**Refunds and commissions**
- Settlement retains original payments and creates itemised deductions.
- Refund due cannot be negative or exceed net funds received.
- Cumulative refunds cannot exceed refund due.
- Commission varies per application and is not fixed at NPR 50,000.
- Partial commission payments cannot exceed agreed commission.

**Bookkeeping and security**
- Company expense categories support parent/child categories and Miscellaneous subcategories.
- A used category cannot be hard-deleted in a way that breaks historic records.
- Staff API requests cannot read CompanyExpense, company-wide expense aggregates or profit reports.
- CEO can access those records.
- Profit calculations do not double-count application expenses, settlement deductions, refunds or commissions.
- Sensitive documents cannot be downloaded by unauthorised users.

Run the project's formatter, linter, type-check, unit/integration tests, Prisma validate, Prisma generate, migration status and production build. Fix failures caused by your work. Clearly identify any pre-existing failures that cannot reasonably be fixed within scope.

### 8. Documentation and handover

Update project documentation with:
- New model/relationship overview and ERD v1.1 reference.
- How to configure the local development database.
- How to run Prisma migrations and generate the client.
- How to seed development data.
- How to create the first CEO securely.
- CEO vs STAFF permissions.
- How percentage payment plans and trigger events work.
- How to add expense categories/subcategories.
- How to create future migrations safely.
- How to run tests and start the app.

At completion, provide a clear report containing:
1. What you inspected.
2. Whether a clean baseline was safe and which database was used (sanitized host/database only).
3. Which old schema/migration files were archived or retained.
4. New Prisma models and important constraints added.
5. API routes/services changed.
6. Frontend pages/components changed.
7. Tests/build/migration commands run and their results.
8. Any known limitation or business rule still awaiting confirmation.
9. Exact local run commands.

### 9. Definition of done

The task is complete only when:
- The active Prisma schema represents ERD v1.1 without the explicitly removed fields/models.
- A clean development PostgreSQL database can be created from the new baseline migration alone.
- The app can start against the new database.
- Candidate, agency, demand, job posting, application, document, timeline and deployment flows work against real API/database records.
- Configurable payment stages, partial collections, extra charges, settlements/refunds, per-application referral commissions and company expense bookkeeping work end-to-end.
- CEO/STAFF restrictions are enforced on the backend.
- Agency Overview combines linked data without duplicated tables/records.
- Tests for the critical invariants pass.
- No destructive command has targeted an unverified/shared/production database.
- A clear implementation report is delivered.

**Work carefully and completely. Do not merely generate a schema and stop. Also do not make speculative business decisions where ERD v1.1 intentionally leaves something configurable. If a technical conflict or unresolved business rule blocks a safe implementation, explain the exact issue and present the smallest set of options instead of silently choosing.**

---

## Suggested project-level instructions for `CLAUDE.md`

Add this to the existing `CLAUDE.md` (merge it with current instructions; do not replace unrelated guidance):

```md
## Global Welfare database rules
- Treat `docs/architecture/Global_Welfare_Final_Logical_ERD_v1.1.md` as the approved logical database reference.
- Stack baseline: preserve the repository's existing versions; the API has used PostgreSQL and Prisma ORM 6.19.3. Do not major-upgrade dependencies without approval.
- Keep `Company` as the foreign employer model and `AgencyCompanyLink` as the dated agency/company junction. A pair can have multiple historical non-overlapping link periods.
- A Demand belongs to one AgencyCompanyLink and contains JobPostings. JobPosting effective availability depends on both its own status and its Demand status.
- Candidate is separate from Application. Reapplication creates a new Application. Applications may have multiple preferences but at most one selected posting, which must be a preference.
- Passport is candidate-level; PCC, medical, offer letter and work permit are application-level. Preserve document versions and private files.
- Payment plans are configurable percentage stages and snapshotted per application. Do not hardcode instalment count, milestone names, prices or commission amounts.
- Keep actual candidate expenses separate from candidate additional charges. Keep CompanyExpense separate from ApplicationExpense, refunds and commissions.
- Exactly two roles: CEO and STAFF. Enforce confidential company expense/profit restrictions server-side.
- Never reset/drop a database until its target is verified as disposable local/test. Never expose secrets. Preserve user changes and legacy migration references.
- Keep money as decimal values; never calculate currency using binary floating-point.
- Any new schema change requires a reviewed Prisma migration and tests. Do not edit an already-applied migration.
```

## Implementation references

Use Prisma ORM **v6** documentation matching the project's installed version:
- [Prisma v6 — Development and production migration workflows](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/development-and-production)
- [Prisma v6 — Migration histories and why applied migrations should not be edited/deleted](https://www.prisma.io/docs/orm/v6/prisma-migrate/understanding-prisma-migrate/migration-histories)

The key operational distinction is: `migrate dev` is for development; `migrate deploy` applies already-created migrations in test/production deployment workflows; `migrate reset` is development-only and must never be used against a production database.
