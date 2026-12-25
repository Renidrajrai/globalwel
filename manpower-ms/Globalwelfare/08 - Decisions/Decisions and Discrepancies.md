# Decisions and Discrepancies

| Classification | Written intent or earlier account | Current local evidence |
| --- | --- | --- |
| Known discrepancy | The v1.1 blueprint describes multiple postings in one demand. | Prisma supports that relationship. Catalogue requires exactly one per creation. Generic writes also check for another posting. Confirm intended policy before changing schema or UI. |
| Known discrepancy | The logical ERD revision says passport issuing-country entry was removed. | Intake accepts issuing country, validates the number using its country and incorporates the country code into the lookup hash. Confirm requirements and compatibility before changing identity handling. |
| Known discrepancy | DATABASE.md describes a database-only phase with the API and UI on v0.3. | Active handlers use v1.1 entities including ApplicationJobPreference, ApplicationInstallment and ApplicationSettlement. Treat that sentence as historical. |
| Partially implemented | The current calendar UI presents multi-applicant scheduling. | Three required bulk-workflow paths are missing from the intake router. Single-round create and edit exist. |
| Unknown / needs confirmation | Earlier workflow diagrams may imply mandatory phase ordering. | The status PATCH accepts a bounded string and reason. The presence of a UI checklist does not prove a database or backend gate. |

**Payment-plan ambiguity.** When more than one active template matches, the finance handler returns 409 and suggests choosing one explicitly. The inspected endpoint accepts no template selection parameter. This remains an unresolved UI/API contract.

**Decision practice.** For a new decision record its date, owner or approved source, the business rule, affected code and migration impact. The direction of the first two discrepancies requires project-owner confirmation. Graphify's dated report includes inferred links and predates the calendar work.

## 2026-12-14 — One open application per applicant

The GW-REV-017 specification requests one open application per applicant. In progress, waiting and stopped pending settlement are open statuses. Closed applications stay in the applicant history. Applicant status is separate from application status.

The handoff cites D8 as pending owner confirmation. The original D8 wording was unavailable in this vault. Owner sign-off remains required before production rollout. A development database check found one applicant with three open applications. WP7 is paused for a data-resolution decision. The existing records were left intact. The proposed enforcement is at the application level.

## Source references

[catalogue.ts](<../../api/src/routes/catalogue.ts>) · [resources.ts](<../../api/src/routes/resources.ts>) · [intake.ts](<../../api/src/routes/intake.ts>) · [DATABASE.md](<../../docs/DATABASE.md>) · [Global_Welfare_Final_Logical_ERD_v1.1.md](<../../../Global_Welfare_Final_Logical_ERD_v1.1.md>) · [Global_Welfare_Implementation_Prompt_v1.1.md](<../../../Global_Welfare_Implementation_Prompt_v1.1.md>) · [GRAPH_REPORT.md](<../../../graphify-out/GRAPH_REPORT.md>)

## 2026-12-18 — GW-REV-018 enforcement and B-002
The per-posting duplicate rule is enforced in `POST /api/intake/applications` with a candidate row lock, not a schema constraint, so status changes and direct database edits can still create duplicates. Existing duplicates remain. Staff now see only the last three passport characters in Home search; viewing is not logged. Applicant status `ACTIVE` still displays as "In progress" through the shared label helper, which reads like an application status.

## 2026-12-19 · GW-REV-019

The earlier 20-choice limit and the GW-REV-018 interpretation that every historical choice blocks are superseded. New intake allows up to three choices. The selected posting controls duplicate checks for legacy selected records even if outcomes are missing. No automatic reuse of application photos. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
