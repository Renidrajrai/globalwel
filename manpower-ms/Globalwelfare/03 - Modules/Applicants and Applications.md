# Applicants and Applications

**Verified implementation.** On `/intake`, RegisterApplicantPage fetches intake options and uses the passport lookup to find an existing person. The candidate POST validates identity and contact fields and optional passport details before persistence. A duplicate passport produces 409. The candidate list and profile expose search and history through the resource API and dedicated passport routes.

Creating an application supplies a candidate, source, currency and 1–20 posting preferences. A referred source requires a referral partner. A chosen passport must belong to the candidate. Choosing a passport and declaring “no passport” together fails. The handler checks available postings, creates the application and writes preference rows with rank and optional outcome. A usable passport yields ACTIVE, otherwise the attempt starts ON_HOLD.

The application detail and workspace load the intake aggregate, including preferences, documents, interviews and timeline. Choosing a preference calls `POST /api/intake/applications/:id/select-posting`. The transaction rejects a second selection, checks availability and current pricing, and writes the agreed price and item snapshots. Preferences alone do not consume vacancies. Adding a replacement passport returns the list of held applications for review. It does not automatically reactivate them. A separate status PATCH requires a reason and writes a timeline event. Its status input is a bounded string, so the front-end menu alone does not define a server transition matrix.

**Verification evidence.** Candidate search smoke covers search behavior; API smoke exercises intake and application-linked operations. See [[Intake API]], [[Recruitment and Departure]] and [[Documents and Verification]].

## GW-REV-017

Applicant rows open the applicant profile at `/candidates/:id`. Older `/applicants/:id` links redirect to the same profile. The New application link opens registration with the person selected. The registration still has four steps.

The application workspace shows passport and document progress in Documents. A selected passport needs a file and valid dates. Police clearance and medical require verification and a current expiry date. Travel shows saved milestones in Kathmandu time. The UI keeps the stored travel status and checks date order before saving.

An application without a final job and a saved base price is marked as unpriced. Record payment is disabled when nothing is due. The payment dialog applies the amount to the only eligible part or lets staff split it. Each part shows what is still due. The finance API still controls which amounts can be saved.

## Source references

[RegisterApplicantPage.tsx](<../../web/src/pages/applicants/RegisterApplicantPage.tsx>) · [ApplicationDetailPage.tsx](<../../web/src/pages/applications/ApplicationDetailPage.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [candidateSearch.ts](<../../api/src/lib/candidateSearch.ts>) · [catalogueRules.ts](<../../api/src/lib/catalogueRules.ts>) · [candidate-search-smoke.ts](<../../api/scripts/candidate-search-smoke.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
