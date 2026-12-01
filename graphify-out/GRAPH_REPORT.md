# Graph Report - system  (2026-11-26)

## Corpus Check
- Corpus is ~43,761 words - fits in a single context window. You may not need a graph.

## Summary
- 705 nodes · 1594 edges · 35 communities (28 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 78 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- React UI Shell and Pages
- API Business Rules
- SRS Domain Entities
- Web Build Configuration
- Passport Intake DB Rules
- API Package Tooling
- Express Runtime Wiring
- Core Finance Migrations
- Auth and CSRF
- Generic Resource Workflow
- Web TS Config
- Hosting Security Notes
- Demand Geography Migrations
- Commission Refund Caps
- Settlement DB Tests
- Jobs Pricing Migrations
- Seed RBAC Passwords
- Application Candidate Migrations
- Expense Allocations
- Smoke Tests and Origin
- Catalogue Lookup Helpers
- Docker Compose DB
- Document Privacy Controls
- Catalogue Pricing UI
- API TS Config
- Prisma and Admin Wiring
- Approval Audit Controls
- Design Constraints Stack
- City Country Model
- Employer Submission Documents
- Workflow Lifecycle States
- Theme Initialization

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 33 edges
2. `Button()` - 31 edges
3. `ListPage()` - 30 edges
4. `api()` - 28 edges
5. `DemandDetailPage()` - 25 edges
6. `"application"` - 23 edges
7. `HttpError` - 23 edges
8. `pg_temp.must_fail()` - 23 edges
9. `App()` - 21 edges
10. `react` - 18 edges

## Surprising Connections (you probably didn't know these)
- `Application mount point` --semantically_similar_to--> `Recommended application stack`  [INFERRED] [semantically similar]
  manpower-ms/web/index.html → manpower-ms/Manpower_Management_System_SRS_ERD_Database_Model_v0.2.pdf
- `uq_one_open_unassigned_application` --indexes--> `"application"`  [EXTRACTED]
  manpower-ms/api/prisma/migrations/20261124022726_candidate_search_db_rules/migration.sql → manpower-ms/api/prisma/migrations/20261123102754_core_v03/migration.sql
- `application_selected_at_idx` --indexes--> `"application"`  [EXTRACTED]
  manpower-ms/api/prisma/migrations/20261124120000_business_workflow/migration.sql → manpower-ms/api/prisma/migrations/20261123102754_core_v03/migration.sql
- `uq_one_pending_source_change` --indexes--> `"application_source_change"`  [EXTRACTED]
  manpower-ms/api/prisma/migrations/20261123120000_intake_passport/migration.sql → manpower-ms/api/prisma/migrations/20261123102754_core_v03/migration.sql
- `reqDate()` --indirect_call--> `isRealDate()`  [INFERRED]
  manpower-ms/api/src/routes/intake.ts → manpower-ms/api/src/lib/dates.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Successful closure gate flow** — manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_successful_closure_rule, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_employmentcontract, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_applicationtask, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_closurereview, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_candidate_account_calculations [INFERRED 0.95]
- **Candidate finance and settlement flow** — manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_candidatepayment, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_expenseallocation, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_candidatesettlement, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_candidaterefund, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_partnercommission [INFERRED 0.95]
- **Destination catalogue to application flow** — manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_country, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_city, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_jobtitle, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_jobdemand, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_jobposition, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_jobpriceversion, manpower_ms_manpower_management_system_srs_erd_database_model_v0_2_application [INFERRED 0.95]

## Communities (35 total, 7 thin omitted)

### Community 0 - "React UI Shell and Pages"
Cohesion: 0.05
Nodes (120): App(), NotFound(), AuthProvider(), AuthValue, Ctx, Me, useAuth(), RequireAuth() (+112 more)

### Community 1 - "API Business Rules"
Cohesion: 0.05
Nodes (67): activatePriceVersion(), decideApproval(), audit(), candidateSearchWhere(), availablePositionWhere(), CANDIDATE_PAYER, currentPriceWhere(), endBefore() (+59 more)

### Community 2 - "SRS Domain Entities"
Cohesion: 0.05
Nodes (37): Agent commission and actual profitability, Application, ApplicationSourceHistory, ApplicationTask, Candidate, Candidate account calculations, CandidatePayment, CandidateRefund (+29 more)

### Community 3 - "Web Build Configuration"
Cohesion: 0.07
Nodes (37): dependencies, @fontsource-variable/geist@^5.3.0, @phosphor-icons/react@^2.1.10, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.6, devDependencies, tailwindcss@^4.3.5 (+29 more)

### Community 4 - "Passport Intake DB Rules"
Cohesion: 0.11
Nodes (24): "app_user", app_user_email_key, "audit_log", audit_log_actor_user_id_idx, audit_log_at_idx, "permission", permission_code_key, "role" (+16 more)

### Community 5 - "API Package Tooling"
Cohesion: 0.08
Nodes (28): author, description, devDependencies, prisma@6.19.3, tsx@^4.23.15, @types/cookie-parser@^1.4.10, @types/express@^4.17.25, @types/node@^26.6.6 (+20 more)

### Community 6 - "Express Runtime Wiring"
Cohesion: 0.09
Nodes (26): dependencies, argon2@^0.45.2, cookie-parser@^1.4.7, dotenv@^18.0.10, express@^4.22.3, express-rate-limit@^8.7.5, helmet@^8.3.0, @prisma/client@6.19.3 (+18 more)

### Community 7 - "Core Finance Migrations"
Cohesion: 0.14
Nodes (25): "application_installment", application_installment_application_id_seq_key, application_installment_id_application_id_key, "application_price_component", application_price_component_application_id_idx, application_snapshot_locked, "application_status_history", application_status_history_application_id_idx (+17 more)

### Community 8 - "Auth and CSRF"
Cohesion: 0.16
Nodes (16): loadSession(), requireAuth(), requireCsrf(), SAFE, Auth, cookieOptions(), createSession(), hashToken() (+8 more)

### Community 9 - "Generic Resource Workflow"
Cohesion: 0.11
Nodes (16): requirePermission(), anyPermission(), CLOSED_LIFECYCLE, FinanceRow, guard(), lifecycleStatuses, MANUAL_LIFECYCLE, permissionFor() (+8 more)

### Community 10 - "Web TS Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 11 - "Hosting Security Notes"
Cohesion: 0.12
Nodes (17): Amazon S3 Block Public Access, Amazon S3 encryption, AWS ECS Fargate supported regions, AWS Fargate security best practices, AWS hosting recommendation, AWS services by Region, DigitalOcean simpler alternative, DigitalOcean App Platform availability (+9 more)

### Community 12 - "Demand Geography Migrations"
Cohesion: 0.21
Nodes (14): "country", country_iso2_code_key, "employer", "job_demand", job_demand_id_destination_country_id_key, job_demand_reference_key, country_iso3_code_key, application_selected_at_idx (+6 more)

### Community 13 - "Commission Refund Caps"
Cohesion: 0.17
Nodes (12): candidate_refund_cap, "commission_amount_history", commission_amount_history_commission_id_idx, "commission_payment", commission_payment_cap, commission_payment_commission_id_idx, commission_payment_paid_on_idx, commission_payment_reverses_payment_id_key (+4 more)

### Community 14 - "Settlement DB Tests"
Cohesion: 0.16
Nodes (12): "candidate_refund", candidate_refund_paid_on_idx, candidate_refund_reverses_refund_id_key, candidate_refund_settlement_id_idx, "candidate_settlement", candidate_settlement_application_id_revision_no_key, candidate_settlement_id_application_id_key, "settlement_line" (+4 more)

### Community 15 - "Jobs Pricing Migrations"
Cohesion: 0.14
Nodes (14): "city", city_country_id_normalized_name_key, city_id_country_id_key, "job_position", job_position_demand_id_idx, job_position_id_destination_country_id_key, "job_price_version", job_price_version_position_id_id_key (+6 more)

### Community 16 - "Seed RBAC Passwords"
Cohesion: 0.21
Nodes (12): CATEGORY_TREE, ensureCategory(), main(), normalize(), dummyVerify(), hashPassword(), opts, verifyPassword() (+4 more)

### Community 17 - "Application Candidate Migrations"
Cohesion: 0.16
Nodes (14): "application", application_candidate_id_idx, application_code_key, application_id_referral_partner_id_key, application_lifecycle_status_idx, application_position_id_idx, "application_source_change", application_source_change_application_id_idx (+6 more)

### Community 18 - "Expense Allocations"
Cohesion: 0.18
Nodes (11): "company_expense", company_expense_category_id_idx, company_expense_expense_date_idx, company_expense_reverses_expense_id_key, "expense_allocation", expense_allocation_application_id_idx, expense_allocation_cap, "expense_category" (+3 more)

### Community 19 - "Smoke Tests and Origin"
Cohesion: 0.17
Nodes (10): name, passport, permitted, withoutPermission, preflight, rejected, request(), Result (+2 more)

### Community 20 - "Catalogue Lookup Helpers"
Cohesion: 0.21
Nodes (10): approvalTargets, alpha2ToAlpha3, alpha3ToAlpha2, countryAliases, nameToAlpha2, pairs, regionNames, resolveCountryName() (+2 more)

### Community 21 - "Docker Compose DB"
Cohesion: 0.17
Nodes (11): environment, image, ports, volumes, POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, services (+3 more)

### Community 22 - "Document Privacy Controls"
Cohesion: 0.18
Nodes (10): ApplicationDocument, CandidateDocument, CandidatePassport, Police report and document validity, 1 January 2027 internal pilot target, Passport-number lookup and applicant registration, PassportCustodyEvent, Privacy Act, 2075 - English PDF (+2 more)

### Community 23 - "Catalogue Pricing UI"
Cohesion: 0.29
Nodes (9): Comp, cx, dateOf(), Meta, Modal(), post(), PriceVersionModal(), save() (+1 more)

### Community 24 - "API TS Config"
Cohesion: 0.20
Nodes (9): compilerOptions, esModuleInterop, module, outDir, rootDir, skipLibCheck, strict, target (+1 more)

### Community 25 - "Prisma and Admin Wiring"
Cohesion: 0.57
Nodes (3): prisma, Target, express

### Community 26 - "Approval Audit Controls"
Cohesion: 0.40
Nodes (5): Approval and audit controls, ApprovalAction / AuditLog / ExportLog, CEO dashboard and company-wide visibility, Role-based access control with field restrictions, User / Role / Permission

### Community 27 - "Design Constraints Stack"
Cohesion: 0.40
Nodes (5): Composite foreign-key integrity constraints, Core field and constraint catalogue, Junction-table and composite-key review, Recommended application stack, Application mount point

## Knowledge Gaps
- **46 isolated node(s):** `Theme initialization script`, `Application mount point`, `End-to-end recruitment workflow`, `Unsuccessful closure and settlement gate`, `Application lifecycle statuses` (+41 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 221 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `Prisma and Admin Wiring` to `API Business Rules`, `API Package Tooling`, `Express Runtime Wiring`, `Auth and CSRF`, `Generic Resource Workflow`, `Smoke Tests and Origin`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `Theme initialization script`, `Application mount point`, `End-to-end recruitment workflow` to the rest of the system?**
  _46 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `React UI Shell and Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.0532847434255885 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React UI Shell and Pages` to `Web Build Configuration`, `Catalogue Pricing UI`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Should `API Business Rules` be split into smaller, more focused modules?**
  _Cohesion score 0.05201292976785189 - nodes in this community are weakly interconnected._
- **Why does `"candidate"` connect `Application Candidate Migrations` to `Passport Intake DB Rules`, `Settlement DB Tests`, `Core Finance Migrations`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `SRS Domain Entities` be split into smaller, more focused modules?**
  _Cohesion score 0.04983388704318937 - nodes in this community are weakly interconnected._