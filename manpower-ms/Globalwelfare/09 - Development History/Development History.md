# Development History

**2026-12-03 · Local source inspection.** Branch master, inspected at 17a59b8 with existing working-tree edits. The most recent commits include UI changes (240b57e) and intake changes (17a59b8). Current local interview code includes modifications to the intake router, API smoke, navigation, application pages and router, plus a new InterviewsPage. These behaviors may differ in another checkout.

**Known issues and pending decisions.** Bulk interview scheduling cannot complete against the registered API. Confirm whether the one-posting write policy should become a database constraint or change to match the older multi-posting requirement. Resolve issuing-country intent and confirm the desired document-verification and deployment gates. See [[Decisions and Discrepancies]].

**Evidence limits.** This vault records static implementation and checks present in source. Browser interaction, production deployment, migration application, backup recovery and the fresh-database smoke suite were not verified during the documentation pass. The pre-existing Welcome note and personal Obsidian settings are separate from the project notes.

## Source references

[intake.ts](<../../api/src/routes/intake.ts>) · [InterviewsPage.tsx](<../../web/src/pages/InterviewsPage.tsx>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
