GW-REV-017 — Applicant Registration and Application Workflow Polish
Status: Active - WP7 blocked on existing open applications
Priority: High
Difficulty: Medium–Hard
Created: 14 December 2026
Module: Home, Applicants and Applications
Repository: Renidrajrai/globalwel
Active code root: manpower-ms/
1. Objective
Improve the Home, Register Applicant, Applicants and Applications experiences so staff can use the recruitment workflow confidently. The existing functionality and four-step registration flow are generally good; the work should focus on navigation defects, clear workflow guidance, reliable progress indicators, duplicate-application prevention and professional presentation.

Do not redesign Job Orders, Agencies, global Finance, Interviews or unrelated modules. Job-order pricing may be inspected only to preserve the application price relationship.
2. Scope
Home
- Preserve the working global search, summary cards and performance chart.
- Show attention links only when their own count is greater than zero.
- Improve attention detail page styling and empty states.
- Hide pagination when there are no rows; make previous/next reflect actual page state.
- Verify count and list predicates remain aligned and use Kathmandu date boundaries.
Register Applicant
- Keep the four-step flow and all current options.
- Improve layout, wording, spacing, validation feedback, selected/disabled states and responsive behaviour.
- Retain passport lookup, duplicate passport protection, existing applicant selection, continue without lookup, new applicant details, optional passport, additional passports, no-passport hold, direct/referred source and job preferences.
- Prevent a second open application for the same candidate and link to the existing application.
Applicants
- Fix list row navigation to the actual candidate profile route.
- Keep existing list styling, search and status filter.
- Ensure profile tabs load and the “New application for this person” action preselects the applicant.
- Display an existing open application and link to it when the rule applies.
Applications
- Simplify the application detail/workspace and remove redundant Next step checklist if actions are accessible in the correct sections.
- Keep Overview, Documents, Recruitment and Finance capabilities.
- Make recruitment and travel milestones understandable and editable without free-text status entry.
- Correct document completion logic: passport presence/validity is distinct from verifiable documents; police clearance and medical must not count complete when merely uploaded.
- Never show a missing agreed price as NPR 0.00.
- Improve payment target selection and disabled states without rebuilding existing API validations or financial calculations.
- Preserve all CEO-only controls and data visibility.
3. Verified implementation baseline (reviewed GitHub master)
Reference state: commit 2cd83d0 on 14 December 2026. Reconfirm against the local branch before implementation.
- The active frontend uses split modules under web/src/pages/applicants/ and web/src/pages/applications/.
- ApplicantsPage.tsx points rows to /applicants/:id, while App.tsx defines the page as /candidates/:id.
- HomePage.tsx currently renders all attention categories as links, including zero counts; its detail page has a minimal empty/list layout.
- Passport uniqueness is already implemented through an encrypted number and unique lookup hash. Do not rebuild it.
- POST /api/intake/applications already uses a Serializable transaction; extend it if necessary rather than replacing it.
- The active generic application resource PATCH blocks status/closedAt changes. The dedicated status endpoint has existing closed-record and closure checks. Preserve them.
- Finance payment API already validates target ownership, currency, allocation totals and excess amounts. The Record Payment UI still needs a clear no-target/single-target/multiple-target workflow.
- CEO-only application settlement/commission detail is conditionally included by the active API. Preserve existing server-side protections.
- Current document progress accepts both UPLOADED and VERIFIED. Passport has no verification-status field, so it needs separate presence/validity logic.
- Deployment UI exposes status as free text. Database milestone-order constraints must remain intact.
- Application price is snapshotted when the final job posting is selected. salaryAmount is worker salary; JobPriceVersion.standardAmount is the recruitment fee. Application additional charges are separate and application-specific.
- Active analytics search appears to return decrypted passport numbers to STAFF. This is out of scope here; report against blocked task B-002.
4. Business rules
One open application per candidate
Required open statuses:
- ACTIVE
- ON_HOLD
- STOPPED_PENDING_SETTLEMENT
A candidate must not receive another application while any of their applications has one of these statuses. A new application is permitted only when no open application remains. Closed application history must remain intact.

This rule concerns Application.status, not Candidate.status (ACTIVE/`INACTIVE`). Implement through one backend constant and application-level checks. No schema migration, partial unique index or historical-data cleanup is authorised in this task.

The prior Obsidian decision D8 reportedly left multiple active applications pending owner confirmation. Record the user's requested rule and the unresolved owner sign-off transparently in the decision log. Keep the rule isolated and reversible, and flag sign-off before production rollout. If existing development data violates the rule, do not modify it; report and wait for a data-resolution decision.
Passport
Preserve current encryption, lookup hash uniqueness, validation, duplicate rejection and no-passport hold behaviour. Never use candidate status as a replacement for passport/application checks.
Documents
- Passport: complete when selected, file-backed and valid/not expired; no verification status exists on the passport model.
- PCC/police clearance and medical: current, verified and unexpired.
- Offer/work permit: follow existing stage requirements and verification policy; do not invent new stages.
- Candidate-linked documents do not have the same verification fields as application documents. Do not fabricate verification status.
- Show x of y complete and a specific outstanding reason: missing, expired or awaiting verification.
Pricing and finance
- JobPosting.salaryAmount is worker salary.
- JobPriceVersion.standardAmount is recruitment price; price components are its breakdown and must not be double-counted.
- Selecting the final job posting snapshots its then-current price onto the application.
- Additional charges are separate charges attached to that application.
- Until a final job is selected and an agreed base amount exists, show “Not priced yet — choose the final job”, not NPR 0.00.
- Preserve payment plans, totals, allocations, receipts, settlement/refund and referral commission workflows and role permissions.
5. Work packages
WP	Work	Status
0	Local read-only reconnaissance and compare local branch with reviewed master	Verified against 2cd83d0
1	Fix Applicants row navigation and profile links	Implemented and browser-checked
2	Improve Home attention links, detail page and pagination	Implemented and browser-checked
3	Replace free-text travel status with clear milestone UI	Implemented and browser-checked
4	Correct document progress and outstanding reasons	Implemented and browser-checked
5	Simplify application detail and finance presentation; remove redundant Next step checklist	Implemented and browser-checked
6	Fix Record Payment no-target/single-target/multi-target UI	Implemented and browser-checked
7	Add one-open-application rule in existing Serializable transaction, lookup endpoint and UI handling	Blocked — existing open applications need a decision
8	Polish the existing four-step Register Applicant flow	Implemented; preselection and no-passport flow browser-checked
9	Verify workflows and update Obsidian documentation	Checks recorded; WP7 acceptance pending


6. Safety and scope restrictions
- Work only in manpower-ms/; never edit Global Welfare/system/manpower-ms/.
- Preserve dirty working-tree changes. No reset, clean, destructive checkout, migration, database reset, seed, truncate, or production query.
- No price calculation changes, passport security changes, role/permission changes, or unrelated workflow refactors.
- Do not redesign Job Orders. Inspect its pricing only to preserve correct application snapshots.
- Keep existing business options and underlying authorised financial features even when their UI is simplified.
- Tests that touch a database must target a confirmed development database.
7. Acceptance criteria
- [x] Applicant row opens the correct profile; no page-not-found.
- [x] Applicant profile tabs and new-application preselection work.
- [x] Home search remains unchanged and functional.
- [x] Zero-count attention categories are not links.
- [x] Attention list empty state is styled and has no meaningless pagination.
- [x] Attention counts and result lists use matching predicates and Kathmandu date boundaries.
- [ ] Passport duplicate protection and optional no-passport flow remain functional.
- [ ] A candidate with an open application is blocked from creating another and can open the existing application.
- [ ] Closed history is retained; a new application can be created when no other application remains open.
- [ ] Concurrent duplicate submissions cannot both succeed; conflict response is friendly.
- [x] Passport progress does not require a verification field that does not exist.
- [x] Unverified or expired PCC/medical documents do not count complete.
- [x] Travel dates save/reload in Kathmandu time; milestone order is preserved and errors are understandable.
- [x] Unpriced application does not display a misleading zero price.
- [x] Record Payment is disabled/explained when no eligible target exists.
- [x] Single target is selected automatically; multiple target split shows remaining due and prevents excess allocation.
- [x] Existing payment API checks and CEO-only data visibility remain intact.
- [x] Existing Job Order price, application snapshot, additional charge and payment calculations remain unchanged.
- [x] Frontend build and backend typecheck pass, or every unrun test is documented as NOT RUN with a reason.
- [x] Obsidian records reflect actual implementation and verification status.
8. Completion record
Verification status: Active. WP1–WP6 and WP8 were implemented and spot-checked in Chrome with fixture API data. WP7 is blocked. WP9 records the checks that ran.

Files changed (relative to manpower-ms/):
- web/src/App.tsx
- web/src/pages/HomePage.tsx
- web/src/pages/applicants/ApplicantsPage.tsx
- web/src/pages/applicants/ApplicantDetailPage.tsx
- web/src/pages/applicants/RegisterApplicantPage.tsx
- web/src/pages/applications/ApplicationsPage.tsx
- web/src/pages/applications/ApplicationDetailPage.tsx
- web/src/pages/applications/ApplicationDocuments.tsx
- web/src/pages/applications/ApplicationTravelDialog.tsx
- web/src/pages/finance/RecordPaymentDialog.tsx
- Globalwelfare/11 - Development Tasks/Active Tasks/GW-REV-017 - Applicant Registration and Application Workflow Polish.md
- Globalwelfare/11 - Development Tasks/00 - Backlog.md.md
- Globalwelfare/08 - Decisions/Decisions and Discrepancies.md
- Globalwelfare/03 - Modules/Applicants and Applications.md
- Globalwelfare/09 - Development History/Development History.md

Implementation summary:
- Connected applicant rows and old profile URLs to the correct profile. Verified the profile tabs and existing applicant preselection.
- Showed only Home reminders with matching records. Added a styled empty state and useful pagination. The original Home search and the server reminder filters were kept.
- Replaced the editable travel status with dated milestones. Existing stored status is retained and dates are displayed in Kathmandu time. The existing database constraint stays in force.
- Used the chosen passport and file to assess passport completion. Police and medical documents need verification and an expiry date that has not passed. Linked files do not claim a verification state. The Documents tab lists the outstanding reasons.
- Removed the duplicate Next step checklist. Kept the workspace tabs and actions. Unpriced applications are labeled as such.
- Limited record-payment choices to amounts still due. The UI explains why payment is unavailable, chooses the sole target, or shows split amounts and blocks excess. Server validation and finance permissions were preserved.
- Improved registration guidance and selection without removing the four steps or available options.

Commands and tests:
- PASS — web: npm run build. The existing bundle-size warning remains.
- PASS — api: npm run typecheck; npm run test:origin.
- PASS — api: npm run test:api and npm run test:search on confirmed local development PostgreSQL, with smoke uploads directed to a temporary folder. API smoke covered existing intake/no-passport, application selection, pricing, payment, closure and role checks.
- PASS — node --input-type=module fixture-backed Chrome checks for Home search and reminders, applicant navigation/tabs and registration preselection, no-passport submission, document progress, Kathmandu travel save/reload and order validation, unpriced display and the three payment-target cases. Earlier fixture attempts exposed a timing assertion before the passport reload finished. The final run waited for the button to be enabled.
- PASS — git diff --check on changed code and tracked project notes.
- NOT RUN — live browser walkthrough of every registration option, duplicate-passport creation/rejection through the browser, and WP7 duplicate-open and concurrency acceptance. The WP7 implementation is paused.

Outstanding issues:
- The development database has one applicant with three open applications. No records were altered. Resolve the existing records before enabling WP7, and obtain owner sign-off before production rollout.
- B-002 remains separate. Home search currently returns full passport numbers to staff with matching results. GW-REV-017 does not change this projection.
- The original D8 wording could not be found. The canonical decision note records what the handoff says and the pending sign-off.

Do not move this task to Completed until the acceptance criteria are verified.