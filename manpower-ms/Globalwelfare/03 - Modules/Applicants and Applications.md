# Applicants and Applications

**Verified implementation.** On `/intake`, RegisterApplicantPage fetches intake options and uses the passport lookup to find an existing person. The candidate POST validates identity and contact fields and optional passport details before persistence. A duplicate passport produces 409. The candidate list and profile expose search and history through the resource API and dedicated passport routes.

Creating an application supplies a candidate, source, currency and 1–3 distinct posting preferences. A referred source requires a referral partner. A chosen passport must belong to the candidate. Choosing a passport and declaring “no passport” together fails. The handler checks available postings, creates the application and writes preference rows with rank and optional outcome. A usable passport yields ACTIVE, otherwise the attempt starts ON_HOLD.

The application detail and workspace load the intake aggregate, including preferences, documents, interviews and timeline. Choosing a preference calls `POST /api/intake/applications/:id/select-posting`. The transaction rejects a second selection, checks availability and current pricing, and writes the agreed price and item snapshots. Preferences alone do not consume vacancies. Adding a replacement passport returns the list of held applications for review. It does not automatically reactivate them. A separate status PATCH requires a reason and writes a timeline event. Its status input is a bounded string, so the front-end menu alone does not define a server transition matrix.

**Verification evidence.** Candidate search smoke covers search behavior; API smoke exercises intake and application-linked operations. See [[Intake API]], [[Recruitment and Departure]] and [[Documents and Verification]].

## GW-REV-017

Applicant rows open the applicant profile at `/candidates/:id`. Older `/applicants/:id` links redirect to the same profile. The New application link opens registration with the person selected. The registration still has four steps.

The application workspace shows passport and document progress in Documents. A selected passport needs a file and valid dates. Police clearance and medical require verification and a current expiry date. Travel shows saved milestones in Kathmandu time. The UI keeps the stored travel status and checks date order before saving.

An application without a final job and a saved base price is marked as unpriced. Record payment is disabled when nothing is due. The payment dialog applies the amount to the only eligible part or lets staff split it. Each part shows what is still due. The finance API still controls which amounts can be saved.

## GW-REV-018 passport selection

Registration uses the loaded passport history to select a current passport that has not expired in Kathmandu. Older records stay visible. Staff can choose No passport only when the applicant has no passport records. When records exist but none is current, staff acknowledge a renewal hold and the application is saved ON_HOLD with "Passport renewal required". The API enforces the same rules and rejects expired or older passports, including when a passport is attached to an existing application.

## Same-posting rule · GW-REV-018 and GW-REV-019

An applicant cannot have two open applications (ACTIVE, ON_HOLD, STOPPED_PENDING_SETTLEMENT) that include the same job posting, as a pending choice or the selected final job. Different postings, even with the same job title, are allowed, and a closed application no longer blocks. Step 4 shows Already applied with links to every matching open application, and the API returns 409 with the same links. Existing duplicates in the data are left as they are.

## Profile and application navigation

The profile sends calendar dates to PATCH /api/resource/candidates/:id. The handler validates a date-only DOB and converts it to UTC midnight before Prisma writes the existing DATE column. Passing the bare date string to Prisma caused a validation error. Passport add and edit omit issuing country. See [[Intake API]] for scan and number access. All four application tabs share one Back to Applications link to /applications.

Checks passed on 2026-12-19. API typecheck, candidate search smoke and web build passed. A rolled-back PostgreSQL handler test reproduced the original DOB failure and verified a 2004 leap-day save, readback, ISO resave, invalid date rejection, passport add and edit, retained scan and staff number masking. Date input conversion and server rendering of all four tabs with fixture data passed.

[ApplicantPassports.tsx](<../../web/src/pages/applicants/ApplicantPassports.tsx>) ? [resources.ts](<../../api/src/routes/resources.ts>)

## Source references

[RegisterApplicantPage.tsx](<../../web/src/pages/applicants/RegisterApplicantPage.tsx>) · [ApplicationDetailPage.tsx](<../../web/src/pages/applications/ApplicationDetailPage.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [candidateSearch.ts](<../../api/src/lib/candidateSearch.ts>) · [catalogueRules.ts](<../../api/src/lib/catalogueRules.ts>) · [candidate-search-smoke.ts](<../../api/scripts/candidate-search-smoke.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)

## 2026-12-19 · GW-REV-019

Selection records SELECTED and NOT_SELECTED outcomes in the price snapshot transaction. Only the selected posting remains reserved by that attempt. The workspace accepts both detail and stats URLs. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
