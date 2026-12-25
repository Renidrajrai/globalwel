# Graph Report - system  (2026-12-25)

## Corpus Check
- 172 files · ~138,398 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .prisma 2, .toml 1)

## Summary
- 1675 nodes · 3746 edges · 109 communities (101 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6de1dbb4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- engines.tsx
- Button
- 20261127_init_v1_1/migration.sql
- ApplicationDetailPage.tsx
- Button
- intake.ts
- finance.ts
- GW-INT-001C — Interview Technical and API Specification
- web/package.json
- pg_temp.must_fail_deferred
- api/package.json
- dependencies
- InterviewsPage.tsx
- catalogue-smoke.ts
- catalogue.ts
- "commission_payment"
- GW-REV-018 — Passport Selection, Same-Posting Duplicate Guard and Applicant UI Polish
- auth.ts
- "payment_allocation"
- Requests and Permissions.md
- GW-INT-001D — Interview Acceptance and Test Plan
- "job_position"
- SkeletonRows
- "application_payment_plan"
- 20261123102754_core_v03/migration.sql
- 00 - Home.md
- Intake API
- compilerOptions
- Administration API
- Finance API
- RegisterApplicantPage
- seed.ts
- 4. Confirmed implementation findings and defects
- MASTER PROMPT — COPY FROM HERE INTO CLAUDE CODE
- DemandPages.tsx
- GW-INT-001B — Interview Scheduling Page UI
- RegisterApplicantPage.tsx
- "candidate_refund"
- 20261123061702_init/migration.sql
- "company_expense"
- Global Welfare — Finance System Assessment
- "company_expense"
- FinancePage.tsx
- "application_settlement"
- Global Welfare — Final Logical ERD v1.1
- Analytics API
- db
- resources.ts
- GW-INT-001 — Demand-First Interview Scheduling
- GW-INT-002 — Interview Page Polish
- 4. Overall interview scheduling workflow
- Authentication API
- Schema Inventory
- compilerOptions
- B-001 — Recording Money Before A Payment Plan Exists
- "app_user"
- 2. How the finance system should work
- GW-FIN-001 — Finance Integrity and Workflow
- Finance and Payments — Assessment Addendum
- AuthContext.tsx
- 5. Pricing, payment plans, candidate costs, refunds, referral commissions and company expenses
- Applicants and Applications
- Resource API
- GW-REV-001 — Remove Database Password From Repo
- GW-REV-016 — Rules For Closing An Application
- GW-REV-002 — Fix Left Menu and Dead Links
- GW-REV-003 — Simple Words and Friendly Status Names
- GW-REV-004 — Safer Forms (No Lost Data, NPR Default, Login Timeout)
- GW-REV-006 — Date and Time Pickers
- GW-REV-007 — Show Names, Not #Numbers
- GW-REV-008 — Find Existing Applicant by Name, Phone or Code
- GW-REV-009 — Search Applications by Person Name
- GW-REV-010 — Add Job Titles Page
- GW-REV-011 — Document Types as Dropdown
- GW-REV-012 — "Needs Attention" Box on Home
- GW-REV-013 — Simpler Job Order (Demand) Form
- GW-REV-014 — Simpler Finance Screen
- GW-REV-015 — "What To Do Next" Box on Application Page
- "partner_commission"
- Staff Walkthrough Review — Index
- Database v1.1
- paymentAmounts.ts
- "payment_plan_installment"
- Decisions and Discrepancies
- 3. Existing Global Welfare finance architecture
- 7. Nepal compliance and policy notes (checked 18 December 2026)
- 9. Priority roadmap
- GW-REV-019 — Recruitment UI and Workflow Refinement
- B-003 — Nepali Language and Nepali (BS) Dates
- "job_position"
- UI theme and country management
- finance.ts
- 6. Recommended data model evolution (do not implement until WP0 and owner decisions)
- "candidate_passport"
- 20261126150000_application_position_preferences/migration.sql
- Finance and Payments
- 5. Recommended finance page structure
- GW-REV-018 — Obsidian placement and paste instructions
- 08 - Decisions Decisions and Discrepancies.md.md
- 2026-12-15 — One open application per candidate per job posting (GW-REV-018).md
- 2026-12-15 — WP7 rule superseded by GW-REV-018.md
- Files API
- GW-REV-019 — Recruitment UI and Workflow Refinement.md
- Documents and Verification
- Recruitment and Departure
- Development History

## God Nodes (most connected - your core abstractions)
1. `Button()` - 70 edges
2. `api()` - 54 edges
3. `ApplicationDetail()` - 49 edges
4. `react` - 44 edges
5. `useAuth()` - 44 edges
6. `SkeletonRows()` - 38 edges
7. `ErrorState()` - 37 edges
8. `errorText()` - 35 edges
9. `pg_temp.must_fail_deferred()` - 34 edges
10. `RegisterApplicantPage()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `Posting resolution` --references--> `availablePostingWhere()`  [INFERRED]
  manpower-ms/Globalwelfare/11 - Development Tasks/Completed Tasks/Interview page/GW-INT-001C - Technical and API Specification.md.md → manpower-ms/api/src/lib/catalogueRules.ts
- `13. API and UI integration boundaries` --references--> `api()`  [INFERRED]
  manpower-ms/Globalwelfare/11 - Development Tasks/Completed Tasks/Interview page/GW-INT-001C - Technical and API Specification.md.md → manpower-ms/web/src/lib/api.ts
- `Phase B — Finalise the physical Prisma schema` --references--> `Candidate`  [INFERRED]
  Global_Welfare_Implementation_Prompt_v1.1.md → manpower-ms/web/src/pages/applicants/RegisterApplicantPage.tsx
- `Phase B — Finalise the physical Prisma schema` --references--> `Country`  [INFERRED]
  Global_Welfare_Implementation_Prompt_v1.1.md → manpower-ms/web/src/pages/applicants/RegisterApplicantPage.tsx
- `Phase B — Finalise the physical Prisma schema` --references--> `ReferralPartner`  [INFERRED]
  Global_Welfare_Implementation_Prompt_v1.1.md → manpower-ms/web/src/pages/applicants/RegisterApplicantPage.tsx

## Import Cycles
- None detected.

## Communities (109 total, 8 thin omitted)

### Community 0 - "engines.tsx"
Cohesion: 0.18
Nodes (14): Col, errorText(), FilterDef, ListCfg, runAction(), RowAction, errorText(), FormDef (+6 more)

### Community 1 - "Button"
Cohesion: 0.13
Nodes (26): Props, variants, CurrencySelect(), FormBackdrop(), close(), key(), kathmanduTime(), NepalDateTime() (+18 more)

### Community 2 - "20261127_init_v1_1/migration.sql"
Cohesion: 0.08
Nodes (49): "agency_company_link", agency_company_link_agency_id_company_id_started_at_idx, agency_company_link_status_idx, "application", application_application_code_key, "application_candidate_document", application_candidate_document_candidate, application_candidate_id_idx (+41 more)

### Community 3 - "ApplicationDetailPage.tsx"
Cohesion: 0.15
Nodes (42): App(), ApplicantRedirect(), NotFound(), useAuth(), RequireAuth(), RequireRole(), AppShell(), ListPage() (+34 more)

### Community 4 - "Button"
Cohesion: 0.16
Nodes (36): Button(), api(), errorFrom(), uploadFile(), PassportUploadDialog(), submit(), ApplicationDetail(), approveSettlement() (+28 more)

### Community 5 - "intake.ts"
Cohesion: 0.05
Nodes (43): CLOSED_APPLICATION_STATUSES, Db, OPEN_APPLICATION_STATUSES, OpenPosting, OpenPostingApplication, openPostingsForCandidate(), HttpError, passportDateProblems() (+35 more)

### Community 6 - "finance.ts"
Cohesion: 0.07
Nodes (28): AuthPayload, HeaderBag, name, passport, permitted, withoutPermission, app, env (+20 more)

### Community 7 - "GW-INT-001C — Interview Technical and API Specification"
Cohesion: 0.05
Nodes (43): 10. Interview calendar retrieval, 11. Interview rescheduling, 13. API and UI integration boundaries, 14. Data privacy, 15. Expected technical outcome, 16. Migration policy, 1. Purpose, 2. GitHub reference (+35 more)

### Community 8 - "web/package.json"
Cohesion: 0.07
Nodes (37): dependencies, @fontsource-variable/geist@^5.3.0, @phosphor-icons/react@^2.1.10, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.6, devDependencies, tailwindcss@^4.3.5 (+29 more)

### Community 9 - "pg_temp.must_fail_deferred"
Cohesion: 0.11
Nodes (11): uq_one_open_unassigned_application, application_selected_at_idx, "application_document", application_document_application_id_document_type_idx, application_document_one_current_type_per_application, "stored_file", stored_file_storage_key_key, enforce_commission_payment_totals() (+3 more)

### Community 10 - "api/package.json"
Cohesion: 0.06
Nodes (38): author, description, devDependencies, prisma@6.19.3, tsx@^4.23.15, @types/cookie-parser@^1.4.10, @types/express@^4.17.25, @types/node@^26.6.6 (+30 more)

### Community 11 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, argon2@^0.45.2, cookie-parser@^1.4.7, express@^4.22.3, express-rate-limit@^8.7.5, helmet@^8.3.0, @prisma/client@6.19.3, write-excel-file@4.1.1 (+7 more)

### Community 12 - "InterviewsPage.tsx"
Cohesion: 0.09
Nodes (29): 12. Kathmandu time handling, ApplicantOption, calendarDays(), candidateName(), currentCalendarDate(), dateKey(), dateLabel(), dateTimeInput() (+21 more)

### Community 13 - "catalogue-smoke.ts"
Cohesion: 0.25
Nodes (7): demand, price, formatDemandReference(), nextDemandReference(), ROLES, demandBody, priceInput

### Community 14 - "catalogue.ts"
Cohesion: 0.08
Nodes (33): preflight, rejected, request(), Result, trusted, checkOrigin(), loadSession(), requireAuth() (+25 more)

### Community 15 - ""commission_payment""
Cohesion: 0.22
Nodes (9): candidate_refund_immutable, "commission_payment", commission_payment_cap, commission_payment_commission_id_idx, commission_payment_immutable, commission_payment_paid_on_idx, commission_payment_reverses_payment_id_key, company_expense_immutable (+1 more)

### Community 16 - "GW-REV-018 — Passport Selection, Same-Posting Duplicate Guard and Applicant UI Polish"
Cohesion: 0.07
Nodes (26): 2026-12-19 · GW-REV-019, Active / Ready for Implementation, Backlog update — GW-REV-018, Development Backlog, GW-INT-001 — Interview Scheduling, GW-INT-002 — Interview Page Polish, 1. Objective, 2. Scope (+18 more)

### Community 17 - "auth.ts"
Cohesion: 0.19
Nodes (12): Auth, cookieOptions(), createSession(), hashToken(), resolveSession(), revokeSession(), SESSION_COOKIE, authRouter (+4 more)

### Community 18 - ""payment_allocation""
Cohesion: 0.11
Nodes (19): additional_charge_expense_application, "application_additional_charge", application_additional_charge_application_id_idx, application_additional_charge_company_expense_id_idx, "candidate_payment", candidate_payment_allocation_total, candidate_payment_application_id_idx, enforce_candidate_payment_allocation_total() (+11 more)

### Community 19 - "Requests and Permissions.md"
Cohesion: 0.21
Nodes (6): Requests and Permissions, Source references, Administration and Reporting, Source references, Endpoint Index, Source references

### Community 20 - "GW-INT-001D — Interview Acceptance and Test Plan"
Cohesion: 0.07
Nodes (26): 10. Error-state tests, 11. Automated verification, 12. Browser verification, 13. Privacy checks, 14. Final completion report, 1. Definition of done, 2. Pre-implementation checks, 3. Demand selection tests (+18 more)

### Community 21 - ""job_position""
Cohesion: 0.15
Nodes (15): "country", country_iso2_code_key, "employer", "job_demand", job_demand_id_destination_country_id_key, job_demand_reference_key, country_iso3_code_key, "employer_destination_country" (+7 more)

### Community 22 - "SkeletonRows"
Cohesion: 0.15
Nodes (17): ErrorState(), SkeletonRows(), CountryManagementDrawer(), flag(), AttentionBox(), attentionHints, AttentionKind, attentionLabels (+9 more)

### Community 23 - ""application_payment_plan""
Cohesion: 0.13
Nodes (15): "application_installment", application_installment_application_payment_plan_id_sequenc_key, application_installment_snapshots, "application_payment_plan", application_payment_plan_application_id_key, application_payment_plan_snapshots, enforce_application_installment_snapshots(), enforce_payment_allocation_same_application() (+7 more)

### Community 24 - "20261123102754_core_v03/migration.sql"
Cohesion: 0.12
Nodes (34): "application", application_candidate_id_idx, application_code_key, application_id_referral_partner_id_key, "application_installment", application_installment_application_id_seq_key, application_installment_id_application_id_key, application_lifecycle_status_idx (+26 more)

### Community 25 - "00 - Home.md"
Cohesion: 0.13
Nodes (12): Global Welfare, graphify, 00 - Home, Source references, Interviews and Calendar, Source references, Database Relationships, Source references (+4 more)

### Community 26 - "Intake API"
Cohesion: 0.11
Nodes (19): GET `/api/intake/applications/:id`, GET `/api/intake/candidates/:id/open-postings`, GET `/api/intake/candidates/:id/passports`, GET `/api/intake/interviews`, GET `/api/intake/options`, Intake API, PATCH `/api/intake/applications/:id/status`, PATCH `/api/intake/candidates/:id/passports/:passportId` (+11 more)

### Community 27 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 28 - "Administration API"
Cohesion: 0.40
Nodes (5): Administration API, GET `/api/admin/users`, PATCH `/api/admin/users/:id`, POST `/api/admin/users`, Source references

### Community 29 - "Finance API"
Cohesion: 0.06
Nodes (35): Catalogue API, GET `/api/catalogue/demands/:id`, GET `/api/catalogue/demands/:id/postings`, GET `/api/catalogue/links/history`, GET `/api/catalogue/options`, GET `/api/catalogue/postings/available`, GET `/api/catalogue/postings/:id/price-versions`, PATCH `/api/catalogue/links/:id` (+27 more)

### Community 30 - "RegisterApplicantPage"
Cohesion: 0.38
Nodes (10): emailError(), isRealDate(), lengthError(), passportDateErrors(), passportNumberError(), prefixErrors(), addPassportToCandidate(), createApplicant() (+2 more)

### Community 31 - "seed.ts"
Cohesion: 0.10
Nodes (27): dotenv@^18.0.10, run(), main(), maskEmail(), DEMO_ISO2, ensureAgency(), ensureCategory(), ensureCeo() (+19 more)

### Community 32 - "4. Confirmed implementation findings and defects"
Cohesion: 0.12
Nodes (17): 4. Confirmed implementation findings and defects, F-01 — Generic CandidatePayment writes bypass the dedicated receipt workflow, F-02 — Payment-plan templates and stages are writable by STAFF through generic resources, F-03 — Template activation route lacks an explicit CEO guard, F-04 — Generic write routes also bypass dedicated financial transitions, F-05 — Settlement approval button appears to call the wrong URL, F-06 — Multiple matching payment-plan templates cannot be selected despite the error message, F-07 — Installment paid state may not reflect allocation totals (+9 more)

### Community 33 - "MASTER PROMPT — COPY FROM HERE INTO CLAUDE CODE"
Cohesion: 0.14
Nodes (13): 0. Source of truth and project location, 1. Critical safety requirements, 3. Database and migration rebuild strategy, 4. Backend implementation, 5. Frontend implementation, 6. Seed data, 7. Tests and verification, 8. Documentation and handover (+5 more)

### Community 34 - "DemandPages.tsx"
Cohesion: 0.09
Nodes (38): dateInputValue(), displayDate(), errorMessage(), ResourceResponse, useJson(), useOne(), useResource(), AgencyCompanyDialog() (+30 more)

### Community 35 - "GW-INT-001B — Interview Scheduling Page UI"
Cohesion: 0.10
Nodes (20): 10. Scheduling summary, 11. Successful scheduling behaviour, 12. Empty and error states, 13. Preserve the existing visual design, 14. Responsive behaviour, 15. UI scope boundaries, 1. Purpose, 2. Navigation (+12 more)

### Community 36 - "RegisterApplicantPage.tsx"
Cohesion: 0.11
Nodes (17): AvailablePosting, candidateLabel(), controlClass(), ErrorMap, ExistingApplicationLinks(), FieldError(), IntakeOptions, Lookup (+9 more)

### Community 37 - ""candidate_refund""
Cohesion: 0.16
Nodes (13): "candidate_refund", candidate_refund_cap, candidate_refund_paid_on_idx, candidate_refund_reverses_refund_id_key, candidate_refund_settlement_id_idx, "candidate_settlement", candidate_settlement_application_id_revision_no_key, candidate_settlement_id_application_id_key (+5 more)

### Community 38 - "20261123061702_init/migration.sql"
Cohesion: 0.25
Nodes (14): "app_user", app_user_email_key, "audit_log", audit_log_actor_user_id_idx, audit_log_at_idx, "permission", permission_code_key, "role" (+6 more)

### Community 39 - ""company_expense""
Cohesion: 0.15
Nodes (12): "company_expense", company_expense_application_id_idx, company_expense_category_scope, company_expense_expense_date_idx, enforce_additional_charge_expense_application(), enforce_company_expense_category_scope(), "expense_category", expense_category_parent_category_id_idx (+4 more)

### Community 40 - "Global Welfare — Finance System Assessment"
Cohesion: 0.13
Nodes (15): 10. Owner decisions required before major schema changes, 11. Acceptance criteria for the Finance system, 12. Scope restrictions, 13. Source register, 1. Executive assessment, 8. Benchmark practices from other systems, Assessment status, Balances and statuses (+7 more)

### Community 41 - ""company_expense""
Cohesion: 0.16
Nodes (11): "company_expense", company_expense_category_id_idx, company_expense_expense_date_idx, company_expense_reverses_expense_id_key, "expense_allocation", expense_allocation_application_id_idx, expense_allocation_cap, "expense_category" (+3 more)

### Community 42 - "FinancePage.tsx"
Cohesion: 0.13
Nodes (27): DateInput(), displayToIso(), isoToDisplay(), mask(), Props, Field(), Props, Money() (+19 more)

### Community 43 - ""application_settlement""
Cohesion: 0.25
Nodes (8): "application_settlement", application_settlement_application_id_key, enforce_refund_totals(), "refund_payment", refund_payment_settlement_id_idx, refund_payment_totals, settlement_refund_total, enforce_refund_totals()

### Community 44 - "Global Welfare — Final Logical ERD v1.1"
Cohesion: 0.12
Nodes (16): 10. Migration and redesign approach (no implementation prompt yet), 1. Business structure at a glance, 3. Candidate, application, preference and document ERD, 4. Deployment / candidate journey ERD, 6. Users, access levels and audit history, 7. Key relationship/cardinality checklist, 8. Important validation and integrity rules, 9. Decisions already reflected and points intentionally left configurable (+8 more)

### Community 45 - "Analytics API"
Cohesion: 0.40
Nodes (5): Analytics API, GET `/api/analytics/application-performance`, GET `/api/analytics/search`, GET `/api/analytics/summary`, Source references

### Community 46 - "db"
Cohesion: 0.17
Nodes (11): environment, image, ports, volumes, POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, services (+3 more)

### Community 47 - "resources.ts"
Cohesion: 0.14
Nodes (12): requireRole(), applicationSearch(), isRealDate(), profilePhoto, ALL, applicationLabel, buildWhere(), CEO (+4 more)

### Community 48 - "GW-INT-001 — Demand-First Interview Scheduling"
Cohesion: 0.10
Nodes (20): 10. Implementation and completion, 11. Completion record, 1. Purpose, 2. Agreed business decisions, 3. Important business distinction, 4. Required workflow, 5. Supporting specifications, 6. GitHub reference and current-code warning (+12 more)

### Community 49 - "GW-INT-002 — Interview Page Polish"
Cohesion: 0.17
Nodes (12): 1. Purpose, 2.1 Demand selection — hover and selected state, 2.2 Add a Back to Interviews button, 2.3 Improve the Interview Details dialog, 2.4 Fix the Today calendar button, 2. Required Changes, 3. Scope Restrictions, 4. Acceptance Criteria (+4 more)

### Community 50 - "4. Overall interview scheduling workflow"
Cohesion: 0.07
Nodes (27): 10. Future considerations — outside GW-INT-001, 1. Purpose, 2. Main business entities, 3. Business relationship, 4. Overall interview scheduling workflow, 5. Important document eligibility rules, 6. Interview stages, 7. Kathmandu time rule (+19 more)

### Community 51 - "Authentication API"
Cohesion: 0.40
Nodes (5): Authentication API, GET `/api/auth/me`, POST `/api/auth/login`, POST `/api/auth/logout`, Source references

### Community 52 - "Schema Inventory"
Cohesion: 0.19
Nodes (13): 2. Work in phases, Phase A — Repository and database audit, Phase B — Finalise the physical Prisma schema, 2. Agency, company, demand and job posting ERD, Candidate and application rules, How this works, Model inventory, Schema Inventory (+5 more)

### Community 53 - "compilerOptions"
Cohesion: 0.20
Nodes (9): compilerOptions, esModuleInterop, module, outDir, rootDir, skipLibCheck, strict, target (+1 more)

### Community 54 - "B-001 — Recording Money Before A Payment Plan Exists"
Cohesion: 0.20
Nodes (8): Finance owner decisions — 18 December 2026, Legal update to note, New VAT amendment to review with the CA, B-001 — Recording Money Before A Payment Plan Exists, Next step, Problem, Question for the owner, Verified 18 Dec 2026 (GW-FIN-001 WP0)

### Community 55 - ""app_user""
Cohesion: 0.17
Nodes (12): "app_user", app_user_email_key, "application_deployment", application_deployment_application_id_key, "application_timeline_event", application_timeline_event_application_id_occurred_at_idx, "audit_log", audit_log_occurred_at_idx (+4 more)

### Community 56 - "2. How the finance system should work"
Cohesion: 0.22
Nodes (9): 2.1 Commercial agreement and who owes the money, 2.2 Separate agency revenue, pass-through money and operating costs, 2.3 Money coming in — expected workflow, 2.4 Money going out — expected workflow, 2.5 Referral commissions, 2.6 Refunds and application settlement, 2.7 Cash and bank control, 2.8 Reporting and dashboard (+1 more)

### Community 57 - "GW-FIN-001 — Finance Integrity and Workflow"
Cohesion: 0.22
Nodes (9): 1. Objective, 2. Business boundary, 3. WP0 — Mandatory read-only reconnaissance, 4. Implementation packages (only after explicit approval), 5. Initial high-priority acceptance criteria, 6. Owner decisions, 7. Safety and scope restrictions, 8. Completion record (+1 more)

### Community 58 - "Finance and Payments — Assessment Addendum"
Cohesion: 0.29
Nodes (5): Current classification, Finance and Payments — Assessment Addendum, Immediate defects to verify locally, New Nepal VAT control to verify, Recommended operating principles

### Community 59 - "AuthContext.tsx"
Cohesion: 0.32
Nodes (5): AuthProvider(), AuthValue, Ctx, Me, setCsrf()

### Community 60 - "5. Pricing, payment plans, candidate costs, refunds, referral commissions and company expenses"
Cohesion: 0.29
Nodes (7): 5. Pricing, payment plans, candidate costs, refunds, referral commissions and company expenses, Candidate-specific expenses and additional charges, Company bookkeeping, expense categories and profit, Configurable percentage-based payment plans, Pricing rules, Referral commission rules, Stopped applications and refunds

### Community 61 - "Applicants and Applications"
Cohesion: 0.29
Nodes (7): 2026-12-19 · GW-REV-019, Applicants and Applications, GW-REV-017, GW-REV-018 passport selection, Profile and application navigation, Same-posting rule · GW-REV-018 and GW-REV-019, Source references

### Community 62 - "Resource API"
Cohesion: 0.29
Nodes (7): GET `/api/resource/:name`, GET `/api/resource/:name/:id`, PATCH `/api/resource/demands/:id/lifecycle`, PATCH `/api/resource/:name/:id`, POST `/api/resource/:name`, Resource API, Source references

### Community 63 - "GW-REV-001 — Remove Database Password From Repo"
Cohesion: 0.29
Nodes (6): 1. Problem, 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-001 — Remove Database Password From Repo

### Community 64 - "GW-REV-016 — Rules For Closing An Application"
Cohesion: 0.29
Nodes (6): 1. Problem, 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-016 — Rules For Closing An Application

### Community 65 - "GW-REV-002 — Fix Left Menu and Dead Links"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-002 — Fix Left Menu and Dead Links

### Community 66 - "GW-REV-003 — Simple Words and Friendly Status Names"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-003 — Simple Words and Friendly Status Names

### Community 67 - "GW-REV-004 — Safer Forms (No Lost Data, NPR Default, Login Timeout)"
Cohesion: 0.29
Nodes (6): 1. Problems (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-004 — Safer Forms (No Lost Data, NPR Default, Login Timeout)

### Community 68 - "GW-REV-006 — Date and Time Pickers"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-006 — Date and Time Pickers

### Community 69 - "GW-REV-007 — Show Names, Not #Numbers"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-007 — Show Names, Not #Numbers

### Community 70 - "GW-REV-008 — Find Existing Applicant by Name, Phone or Code"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-008 — Find Existing Applicant by Name, Phone or Code

### Community 71 - "GW-REV-009 — Search Applications by Person Name"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-009 — Search Applications by Person Name

### Community 72 - "GW-REV-010 — Add Job Titles Page"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-010 — Add Job Titles Page

### Community 73 - "GW-REV-011 — Document Types as Dropdown"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-011 — Document Types as Dropdown

### Community 74 - "GW-REV-012 — "Needs Attention" Box on Home"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-012 — "Needs Attention" Box on Home

### Community 75 - "GW-REV-013 — Simpler Job Order (Demand) Form"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-013 — Simpler Job Order (Demand) Form

### Community 76 - "GW-REV-014 — Simpler Finance Screen"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-014 — Simpler Finance Screen

### Community 77 - "GW-REV-015 — "What To Do Next" Box on Application Page"
Cohesion: 0.29
Nodes (6): 1. Problem (staff view), 2. Required changes, 3. Scope restrictions, 4. Done when, Completion Record, GW-REV-015 — "What To Do Next" Box on Application Page

### Community 78 - ""partner_commission""
Cohesion: 0.27
Nodes (9): "commission_payment", commission_payment_commission_id_idx, commission_payment_totals, enforce_commission_payment_totals(), "partner_commission", partner_commission_application_id_key, partner_commission_application_id_referral_partner_id_key, partner_commission_total (+1 more)

### Community 79 - "Staff Walkthrough Review — Index"
Cohesion: 0.33
Nodes (5): Blocked (needs the owner to decide), Order of work (easy to hard), Rules for every task, Staff Walkthrough Review — Index, What was reviewed

### Community 80 - "Database v1.1"
Cohesion: 0.40
Nodes (5): Commands, Database-enforced rules, Database v1.1, Local target, Seed

### Community 81 - "paymentAmounts.ts"
Cohesion: 0.46
Nodes (7): centsOf(), commissionNeedsReview(), commissionPaidCents(), installmentPaidCents(), PAYMENT_METHODS, paymentProgress(), sumCents()

### Community 83 - ""payment_plan_installment""
Cohesion: 0.50
Nodes (4): "payment_plan_installment", payment_plan_installment_plan_id_seq_key, "payment_plan_template", payment_plan_template_name_key

### Community 84 - "Decisions and Discrepancies"
Cohesion: 0.40
Nodes (5): 2026-12-14 — One open application per applicant, 2026-12-18 — GW-REV-018 enforcement and B-002, 2026-12-19 · GW-REV-019, Decisions and Discrepancies, Source references

### Community 85 - "3. Existing Global Welfare finance architecture"
Cohesion: 0.40
Nodes (5): 3.1 Current front-end, 3.2 Current API, 3.3 Existing database records, 3.4 Existing SQL safeguards to preserve, 3. Existing Global Welfare finance architecture

### Community 86 - "7. Nepal compliance and policy notes (checked 18 December 2026)"
Cohesion: 0.40
Nodes (5): 7.1 Foreign-employment finance requirements are changing, 7.2 VAT, supplier bills, invoices and records, 7.3 TDS and withholding, 7.4 Accounting framework, 7. Nepal compliance and policy notes (checked 18 December 2026)

### Community 87 - "9. Priority roadmap"
Cohesion: 0.40
Nodes (5): 9. Priority roadmap, P0 — Financial integrity and access (first implementation task), P1 — Application finance correctness, P2 — Owner-approved operational finance expansion, P3 — Accounting, tax and integration decision

### Community 88 - "GW-REV-019 — Recruitment UI and Workflow Refinement"
Cohesion: 0.40
Nodes (5): Evidence, GW-REV-019 — Recruitment UI and Workflow Refinement, Rules and boundaries, Staff workflow, Verification

### Community 89 - "B-003 — Nepali Language and Nepali (BS) Dates"
Cohesion: 0.40
Nodes (4): B-003 — Nepali Language and Nepali (BS) Dates, Idea, Next step, Questions for the owner

### Community 91 - ""job_position""
Cohesion: 0.17
Nodes (12): "city", city_country_id_normalized_name_key, city_id_country_id_key, "job_position", job_position_demand_id_idx, job_position_id_destination_country_id_key, "job_price_version", job_price_version_position_id_id_key (+4 more)

### Community 92 - "UI theme and country management"
Cohesion: 0.50
Nodes (3): Country management, Matcha and barley theme, UI theme and country management

### Community 93 - "finance.ts"
Cohesion: 0.08
Nodes (33): availablePostingWhere(), currentPriceWhere(), resolvePostingPrice(), addDays(), toDateOnly(), todayKathmandu(), accountBalances(), allocationBody (+25 more)

### Community 94 - "6. Recommended data model evolution (do not implement until WP0 and owner decisions)"
Cohesion: 0.50
Nodes (4): 6.1 Immediate, likely no schema change, 6.2 Operational finance expansion (schema likely needed), 6.3 Full accounting capability — separate decision, 6. Recommended data model evolution (do not implement until WP0 and owner decisions)

### Community 96 - ""candidate_passport""
Cohesion: 0.15
Nodes (10): "candidate_passport", candidate_passport_candidate_id_idx, candidate_passport_passport_lookup_hmac_key, uq_candidate_one_current_passport, uq_one_pending_source_change, candidate_set_phone_digits(), passport_dates_vs_dob(), trg_candidate_phone_digits (+2 more)

### Community 100 - "Finance and Payments"
Cohesion: 0.33
Nodes (6): 2026-12-19 · GW-REV-019, 2026-12-23 · Finance page review, 2026-12-25 · Simpler finance page, Finance and Payments, One expense, two records, Source references

### Community 101 - "5. Recommended finance page structure"
Cohesion: 0.67
Nodes (3): 5. Recommended finance page structure, CEO Finance workspace, STAFF workspace

### Community 109 - "Files API"
Cohesion: 0.50
Nodes (4): Files API, GET `/api/files/:id`, POST `/api/files`, Source references

### Community 111 - "GW-REV-019 — Recruitment UI and Workflow Refinement.md"
Cohesion: 0.26
Nodes (5): 2026-12-19 · GW-REV-019, Agencies and Demands, Source references, Resource Permissions, Source references

### Community 112 - "Documents and Verification"
Cohesion: 0.67
Nodes (3): 2026-12-19 · GW-REV-019, Documents and Verification, Source references

### Community 113 - "Recruitment and Departure"
Cohesion: 0.67
Nodes (3): 2026-12-19 · GW-REV-019, Recruitment and Departure, Source references

### Community 114 - "Development History"
Cohesion: 0.67
Nodes (3): 2026-12-19 · GW-REV-019, Development History, Source references

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `pg_temp.must_fail_deferred()` connect `pg_temp.must_fail_deferred` to `"candidate_passport"`, `20261127_init_v1_1/migration.sql`, `"application_settlement"`, `"payment_allocation"`, `"job_position"`, `"application_payment_plan"`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Should `Button` be split into smaller, more focused modules?**
  _Cohesion score 0.12657004830917876 - nodes in this community are weakly interconnected._
- **Why does `Global Welfare — Finance System Assessment` connect `Global Welfare — Finance System Assessment` to `4. Confirmed implementation findings and defects`, `5. Recommended finance page structure`, `3. Existing Global Welfare finance architecture`, `7. Nepal compliance and policy notes (checked 18 December 2026)`, `9. Priority roadmap`, `2. How the finance system should work`, `Finance and Payments — Assessment Addendum`, `6. Recommended data model evolution (do not implement until WP0 and owner decisions)`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `20261127_init_v1_1/migration.sql` be split into smaller, more focused modules?**
  _Cohesion score 0.08313725490196078 - nodes in this community are weakly interconnected._
- **Why does `"job_position"` connect `"job_position"` to `20261123102754_core_v03/migration.sql`, `pg_temp.must_fail_deferred`, `"job_position"`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `ApplicationDetailPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14949201741654572 - nodes in this community are weakly interconnected._
- **Should `intake.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05187074829931973 - nodes in this community are weakly interconnected._