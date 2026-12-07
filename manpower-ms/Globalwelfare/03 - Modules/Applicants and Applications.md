# Applicants and Applications

**Verified implementation.** On `/intake`, IntakePage fetches intake options and uses the passport lookup to find an existing person. The candidate POST validates identity and contact fields and optional passport details before persistence. A duplicate passport produces 409. The candidate list and profile expose search and history through the resource API and dedicated passport routes.

Creating an application supplies a candidate, source, currency and 1–20 posting preferences. A referred source requires a referral partner. A chosen passport must belong to the candidate. Choosing a passport and declaring “no passport” together fails. The handler checks available postings, creates the application and writes preference rows with rank and optional outcome. A usable passport yields ACTIVE, otherwise the attempt starts ON_HOLD.

The application detail and workspace load the intake aggregate, including preferences, documents, interviews and timeline. Choosing a preference calls `POST /api/intake/applications/:id/select-posting`. The transaction rejects a second selection, checks availability and current pricing, and writes the agreed price and item snapshots. Preferences alone do not consume vacancies. Adding a replacement passport returns the list of held applications for review. It does not automatically reactivate them. A separate status PATCH requires a reason and writes a timeline event. Its status input is a bounded string, so the front-end menu alone does not define a server transition matrix.

**Verification evidence.** Candidate search smoke covers search behavior; API smoke exercises intake and application-linked operations. See [[Intake API]], [[Recruitment and Departure]] and [[Documents and Verification]].

## Source references

[IntakePage.tsx](<../../web/src/pages/IntakePage.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [candidateSearch.ts](<../../api/src/lib/candidateSearch.ts>) · [catalogueRules.ts](<../../api/src/lib/catalogueRules.ts>) · [candidate-search-smoke.ts](<../../api/scripts/candidate-search-smoke.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
