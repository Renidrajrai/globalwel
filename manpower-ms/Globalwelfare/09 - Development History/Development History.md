# Development History

**2026-12-07 · GW-INT-002 Interview Page Polish.** Implemented Demand selection feedback, calendar return navigation, responsive Interview Details with a link to the exact application, and Kathmandu Today selection. Frontend build, backend type check, origin smoke test and fixture-backed Chrome checks passed. The database-backed API smoke test and live persistence checks are pending because the local PostgreSQL listener was unavailable. See [[GW-INT-002 - Interview Page Polish.md]].

**2026-12-03 · Local source inspection.** Branch master, inspected at 17a59b8 with existing working-tree edits. The most recent commits include UI changes (240b57e) and intake changes (17a59b8). Current local interview code includes modifications to the intake router, API smoke, navigation, application pages and router, plus a new InterviewsPage. These behaviors may differ in another checkout.

**Known issues and pending decisions.** Confirm whether the one-posting write policy should become a database constraint or change to match the older multi-posting requirement. Resolve issuing-country intent and confirm the desired document-verification and deployment gates. See [[Decisions and Discrepancies]].

**Evidence limits.** This vault records static implementation and checks present in source. Browser interaction, production deployment, migration application, backup recovery and the fresh-database smoke suite were not verified during the documentation pass. The pre-existing Welcome note and personal Obsidian settings are separate from the project notes.

## Source references

[intake.ts](<../../api/src/routes/intake.ts>) · [InterviewsPage.tsx](<../../web/src/pages/InterviewsPage.tsx>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)

**8 December 2026 · GW-REV-001 blocked.** Confirmed the database password appears in both tracked Compose files. The required staff walkthrough index is missing.
GW-REV-001 — Read the walkthrough index and removed the exposed password from both tracked Compose files. Checks passed. Live startup awaits Docker.
GW-REV-004 — Added a close warning for edited forms, currency controls and a return to the same page after session expiry.
GW-REV-006 — Added a shared Nepal date and time picker with a Now button to deployment, finance and application forms.
GW-REV-007 — Finance lists now show names and application codes. The activity record shows the staff name.
GW-REV-008 — Staff can search for an existing person or open registration from that person's page.
GW-REV-009 — Applications now use server search and paging with source and status filters. Rows show the person's name first.
GW-REV-010 — Added job title management and inline creation in a job order. New titles are selected after saving. The API checks duplicate names under a table lock.
GW-REV-011 — Added document choices, Other, date fields for dated types, and expiry tags. Reused automatic version numbers. Ends soon means within 30 days.
GW-REV-012 — Added five Home reminders with filtered lists and page controls. Counts and lists use the same Kathmandu date rules.
GW-REV-013 — Updated job order prompts and price dates. Saving opens the new order.
GW-REV-014 — Grouped finance views, added automatic allocation for one open payment part, and clarified missing-price and plan messages.
GW-REV-015 — Added the Next step checklist and links to existing forms. Moved Change status into More actions.
GW-REV-016 — The CEO can close applications through the status form. The server checks travel, unpaid parts and refunds, records the close date and logs the attempt and result. The general application route rejects direct status and close-date edits.
GW-REV-005 — Local PostgreSQL accepted connections. Schema validation, migration status, database rules, API, search and catalogue checks passed. The walkthrough index lists this task, and no separate specification note was found.
GW-REV-007 — Added the job name and saved base price to application details. The live API list checks and web build passed.
GW-REV-002 - Put Register applicant first, reordered the work links, kept Job titles beside Job orders, and directed both Countries links to the existing panel.
GW-REV-003 - Added a shared helper for staff-facing status and source names. Used it in badges, choices and the Home chart. Updated navigation, forms and screen text to use the agreed wording.
GW-REV-006 - Added Nepal date and time pickers with a Now button. The owner confirmed that blank receipt, refund and agent payment times use the current time. These fields use their existing database defaults. Missing travel dates remain blank.
GW-REV-013 - The owner confirmed one job and one total price per job order. The form asks for the agency and company first, shows why saving is unavailable, and opens the new order after saving.
GW-REV-015 - The Next step checklist links to the existing workflows. Staff can choose a passport for an existing application. The server checks that the passport belongs to the applicant and records the change. Staff use More actions to change application status separately.

**2026-12-14 · GW-REV-017.** Repaired applicant navigation and refined Home reminders, registration, document progress, travel and payment screens. WP7 remains paused because the development database already has multiple open applications for one applicant. The task note records the checks and remaining acceptance work.

**2026-12-15 · GW-REV-018 WP1.** Updated passport selection and Step 4 guidance. The web build, API type check and fixture browser checks passed. Saving a renewal hold awaits WP2.

**2026-12-18 · GW-REV-018 WP2–WP7 and B-002.** Added API passport rules with renewal holds, the same-posting duplicate guard with links to existing applications, the open-postings endpoint, the Step 4 blocked-job display, the Applications first-cell link, the larger Applicants search and the applicant profile card. Home search now masks passport numbers for Staff. API smoke (including a concurrency check), search, catalogue and origin tests, the API type check, the web build and an in-app browser walkthrough passed.

**2026-12-18 · GW-FIN-001 WP0–WP1 and safe WP2 items.** Read-only audit (cross-checked in two Codex review rounds), then: finance records made read-only on the generic resource route; plan templates and stages CEO-only with activation only through the CEO Activate route; stages cannot move between templates; generic application create refuses price fields; Finance page settlement approval fixed; settlement lines keep a validated company-expense link; zero or sub-cent commission payouts and new expenses refused; payment progress and commission paid/remaining shown from records; Overview relabelled. API smoke (with new finance checks), SQL self-test, API type check and web build passed. No schema, migration or data change.

## 2026-12-19 · GW-REV-019

Recruitment UI and intake changes implemented. Static, smoke and SQL checks passed. Desktop and mobile acceptance remains open. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].

**2026-12-25 · Simpler finance page.** Finance now covers application money only, in three tabs. Payments need only an amount and create the payment plan when needed. Added the accounts and transactions endpoints. Type checks, web build, API smoke and a Chrome check as CEO and Staff passed. See [[Finance and Payments]].

**2026-12-25 · One expense list and Excel report.** Merged additional charges and expenses on screen, linked repayments to expenses, added the Excel export and refund-deduction safeguards after a read-only Codex review. API smoke, type checks, web build and a Chrome check at 1366, 1100 and 390 px passed. See [[Finance and Payments]].
