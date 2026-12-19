# GW-REV-018 — Passport Selection, Same-Posting Duplicate Guard and Applicant UI Polish

**Status:** Active - WP1–WP7 implemented and verified locally on 18 December 2026; awaiting owner review  
**Priority:** High  
**Difficulty:** Medium–Hard  
**Created:** 15 December 2026  
**Module:** Applicants and Applications  
**Repository:** `Renidrajrai/globalwel`  
**Active code root:** `manpower-ms/`  
**Related:** GW-REV-017, B-002

## 1. Objective

Correct the existing applicant registration and application workflow without rebuilding it. Ensure staff select a valid current passport when one exists, prevent an applicant from applying to the same job posting more than once while an earlier application for that posting remains open, and make the relevant list/profile controls easier to use.

The existing four-step Register Applicant flow, final-job selection workflow, application pricing, and the rest of the recruitment system should remain intact.

## 2. Scope

### A. Register Applicant — passport step and application summary

1. Keep passport lookup and its existing candidate match result. A lookup match confirms the identity/passport record; it must not blindly override the applicant's current valid passport selection.
2. When the passport records finish loading, automatically select the applicant's usable current passport (`isCurrent = true` and not expired according to the existing Kathmandu-date helper). This default must win even when the searched passport is an older passport belonging to the same applicant.
3. Show all recorded passports with their existing status and dates. Historical and expired records remain visible as history, but must not be used as the selected passport for a new application. Explain that an updated passport can be added using the existing **Add another passport** action.
4. Show the **No passport** option only when the applicant has no passport records at all. Hide it whenever one or more passport records exist, including expired or historical records.
5. If passport records exist but none is currently usable, clearly explain that an updated/current passport is needed. Do not silently select an expired or historical passport. Preserve a deliberate, clearly worded on-hold path so staff can still create the application in `ON_HOLD` when appropriate, with an explicit acknowledgement that a current valid passport is required. This is not the same as showing the **No passport** option.
6. If the applicant has no passport records, preserve the existing no-passport/on-hold flow and its confirmation.
7. A newly added passport must become the selected passport, as it does today. Keep passport history and current-flag behaviour intact.
8. Step 4's passport summary and warning must accurately distinguish:
    - current valid passport selected;
    - passport record exists but no current valid passport is available; or
    - no passport record exists.
9. Apply the same rules to every path into Step 3: passport lookup match, selecting an existing applicant from the search, new applicant creation, and the **New application for this person** link from the applicant profile.
10. Do not change passport encryption, HMAC lookup hashes, uniqueness validation, country validation, file storage, or role-dependent visibility.

### B. Same applicant + same job posting duplicate protection

1. Define a duplicate using the exact `jobPostingId`, not the job title alone and not the company name alone.
2. A posting is blocked for a candidate when it appears either:
    - in `ApplicationJobPreference` for one of that candidate's open applications; or
    - as `Application.selectedJobPostingId` for one of that candidate's open applications.
3. Open application statuses are exactly:
    - `ACTIVE`
    - `ON_HOLD`
    - `STOPPED_PENDING_SETTLEMENT`
4. An application in a closed status does not block a new application for that posting. Do not close, delete, or rewrite historical applications.
5. A candidate may have open applications for different job postings at the same time. Do not reintroduce the older one-open-application-per-candidate rule from GW-REV-017 WP7.
6. If historical data already contains more than one open application for the same candidate and posting, show all matching existing application references (or otherwise make all duplicates discoverable). Do not arbitrarily hide the other records and do not repair the data automatically.
7. Add one shared backend definition of open statuses in an appropriate shared server module so the rule is not duplicated and can be reused by later work.
8. Enforce the duplicate rule in the backend inside the existing `POST /api/intake/applications` Serializable transaction, before creating the application or preference rows.
9. Return a friendly HTTP `409 Conflict` identifying the posting and existing application code(s). Do not rely on frontend-only validation.
10. Handle Prisma serialization conflicts (`P2034`) from this route as a useful `409` retry/conflict response. Prove that concurrent identical requests cannot both create the same candidate/posting application. If the existing Serializable transaction alone does not reliably prevent the race in a verified test, inspect and use a transaction-safe candidate-level locking strategy; do not add a schema migration or database constraint for this task.
11. Add `GET /api/intake/candidates/:id/open-postings` (or a clearly equivalent route if local routing conventions require it) returning the candidate's blocked posting IDs and all matching open application references. Validate that the candidate exists. Do not return passport numbers or unrelated private data.

### C. Register Applicant — job preference UI

1. Load the candidate's blocked postings when entering Step 4 and refresh them after relevant state changes.
2. Keep blocked postings visible in the available-job list so staff understand why a job cannot be selected. Show **Already applied** and the existing application code(s); link each code to the application detail page.
3. Disable selection of blocked postings and prevent stale blocked IDs from being submitted.
4. If every available posting is blocked (or no eligible posting remains), show a clear empty/explanation state and links to the existing application(s). Disable creation when no eligible preference is selected.
5. Handle backend `409` responses gracefully, showing the existing application link(s) and asking staff to review them instead of showing a generic failure.
6. A different job posting for the same candidate must remain selectable even while another posting is open.
7. Keep the current preference ordering and multi-preference behaviour unless the active code proves that it cannot represent the intended rule. Do not redesign the final-job selection screen after an application has been created.

### D. Applications list — applicant-information cell link

1. On `ApplicationsPage.tsx`, make the complete **first cell's applicant-information block** clickable, including both the applicant name and application code.
2. Keep a real React Router `<Link>` around that first-cell content so keyboard access, open-in-new-tab, and standard link behaviour remain available.
3. Add a subtle hover/focus treatment and pointer cursor.
4. Do **not** make the entire table row clickable. Clicking Source, Selected posting, Status, Agreed, or Closed must not navigate.

### E. Applicants list and applicant profile

1. Make the Applicants list search input slightly larger and easier to use (height, text size and usable width). Keep its current search behaviour, filters, and results. Scope styling to the Applicants list; do not unintentionally resize every shared list search input.
2. On the applicant profile, replace the plain two-column information grid with a clean profile header/card using the existing UI tokens and components. Show the applicant's full name once, candidate code, status, phone, email, date of birth and address. Do not repeat the same name in separate First name / Last name display tiles.
3. Restyle **New application for this person** as a proper primary matcha action using the existing `button-link-primary` class or existing shared button pattern.
4. Keep Edit applicant, Applications and Passports tabs, application history, passport history, and candidate preselection via the `candidateId` query parameter.
5. Preserve the existing desktop/mobile behaviour and role visibility.

## 3. Explicitly out of scope

- Do not change the **Choose the final job** action or the existing post-creation final-job selection flow.
- Do not redesign Job Orders, Demands, Agencies, global Finance, payment calculations, Interviews, Home, travel, documents, or unrelated navigation.
- Do not implement the old GW-REV-017 WP7 rule of one open application per applicant.
- Do not modify passport encryption, lookup hashes, passport uniqueness rules, B-002 passport-number visibility, authentication, or permissions. Report any relevant security issue separately.
- No schema migration, new unique index, automatic historical-data cleanup, bulk status change, or data deletion.
- Do not commit uploads, storage content, database dumps, secrets or environment files.

## 4. Verified GitHub baseline (must be reconfirmed locally)

Reviewed `master` commit at the time of task creation: `3f74cbcf0764c7ed9f939c78f269e9bd3f507a06` (15 December 2026).

- Active frontend lives under `manpower-ms/web/src/`; active API lives under `manpower-ms/api/`. Never edit the legacy nested tree `Global Welfare/system/manpower-ms/`.
- `RegisterApplicantPage.tsx` Step 3 currently renders the No passport radio unconditionally. Passport-loading state uses `passportChoiceMade`; passport lookup can set the found passport ID before the complete passport list is loaded.
- The current passport helper `passportStatus()` returns `CURRENT`, `HISTORICAL`, or `EXPIRED` using Kathmandu date logic and `isCurrent`.
- The candidate passport list endpoint returns passport IDs, dates, `isCurrent`, status, and passport number only for CEO. Do not expand that projection or bypass it.
- `POST /api/intake/applications` already uses a Serializable Prisma transaction and checks posting availability/vacancies, but has no existing-open-preference/selected-posting duplicate check.
- `ApplicationJobPreference` uses the composite key `(applicationId, jobPostingId)`. `Application.selectedJobPostingId` stores the final selected posting.
- `ApplicationsPage.tsx` currently wraps only the applicant name in a link; the application code is outside it.
- `CandidatesPage` already sets `wideSearch: true`. `ApplicantDetailPage.tsx` uses a plain `<dl>` information grid and a bare underlined link for the new-application action.
- The applicant profile's existing `candidateId` preselection route and the four-step flow must remain functional.
- API smoke tests currently include a scenario that permits explicit `noPassport: true` even when a passport exists. That expectation must be revised to match this task's rule, while keeping the genuinely passport-less path covered.

## 5. Work packages

|WP|Work|Status|
|---|---|---|
|WP0|Local read-only reconnaissance; confirm branch, dirty tree, current files, API contracts and tests|Read-only reconnaissance complete|
|WP1|Correct passport defaulting, visibility, status handling and on-hold path in Step 3/Step 4|Frontend verified; renewal-only submission waits for WP2|
|WP2|Backend passport/no-passport validation and correct ACTIVE vs ON_HOLD decision|Done 18 Dec 2026|
|WP3|Shared open-status constant, open-postings endpoint and backend same-posting guard in existing transaction|Done 18 Dec 2026|
|WP4|Step 4 blocked-posting display, links, disabled states and friendly 409 handling|Done 18 Dec 2026|
|WP5|Applications first-cell link only (not whole row)|Done 18 Dec 2026|
|WP6|Applicants search sizing, applicant profile card and styled new-application action|Done 18 Dec 2026|
|WP7|Integration/API/concurrency/browser verification and Obsidian documentation|Done 18 Dec 2026|

Implementation must be authorised one WP at a time after WP0 is reviewed. A work package may be split further if local evidence shows it is too large. Do not run all WPs automatically.

## 6. Business rules and edge cases

### Passport usability

- A passport is usable for a new application only when `passportStatus(...) === 'CURRENT'` (current flag and not expired under Kathmandu date logic).
- If at least one usable current passport exists, preselect it. The lookup passport ID must not override a more appropriate current passport from the candidate's full passport list.
- Historical and expired passports remain visible as records but cannot be selected as the passport to activate a new application.
- If passport records exist but none is usable, hide the No passport choice. Permit an explicitly acknowledged on-hold application without attaching an expired/historical passport, and explain that a current valid passport must be added.
- If there are zero passport records, retain the existing explicit No passport/on-hold path.
- `noPassport: true` must be rejected by the API if the candidate has any passport record, not merely a current passport.
- If no usable passport is selected or available, the created application must be `ON_HOLD`, never `ACTIVE`, with a truthful hold reason distinguishing no passport on file from passport renewal/update required.
- If an explicitly selected passport does not belong to the candidate, is historical, or is expired, reject it with a clear validation response.
- Adding a passport should continue to mark the new passport current, mark the previous current passport historical, and select the new passport in the form.

### Duplicate application rule

- A duplicate is the same `candidateId` + exact `jobPostingId` while any prior application for that pair is in `ACTIVE`, `ON_HOLD`, or `STOPPED_PENDING_SETTLEMENT`.
- Check both job preferences and final selected posting. Avoid counting the same application twice when its selected posting is also one of its preferences.
- Different `jobPostingId` values are allowed, including identical job titles at different postings/companies.
- Closed applications do not block a new application for that posting.
- Candidate status `ACTIVE`/`INACTIVE` is not an application status and must not be used to decide whether an application is open.
- Existing duplicate data is read-only for this task. Report duplicates with IDs/codes and stop if a data-dependent decision is required; do not modify them.

## 7. Required tests and acceptance criteria

### Passport

- [ ] Existing candidate with a current valid passport sees no No passport option and has the current passport preselected.
- [ ] Passport lookup finds an older passport, but the form still preselects the candidate's current valid passport if one exists.
- [ ] Applicant selection through the Applicants search uses the same passport behaviour.
- [ ] New applicant with no passport and existing applicant with zero passport records can still choose No passport and create an ON_HOLD application.
- [ ] Existing candidate with expired/historical passport records sees those records as history, sees no No passport option, and is not allowed to use them as a current passport.
- [ ] Existing candidate with no usable current passport can create an acknowledged ON_HOLD application without falsely attaching an expired passport.
- [ ] Adding a valid new passport selects it, updates current/history flags, and allows normal ACTIVE application creation.
- [ ] API rejects `noPassport: true` when any passport record exists.
- [ ] API rejects expired/historical passport IDs as the selected current passport.
- [ ] No passport encryption, lookup hash, uniqueness or CEO/STAFF visibility regression.

### Duplicate posting protection

- [ ] Same applicant + same posting in an open application's preferences is rejected with HTTP 409.
- [ ] Same applicant + same posting as an open application's selected final posting is rejected with HTTP 409.
- [ ] Same applicant + different posting is allowed.
- [ ] Same applicant + same posting is allowed after all previous applications for that posting are closed.
- [ ] An `ON_HOLD` application blocks a duplicate.
- [ ] A `STOPPED_PENDING_SETTLEMENT` application blocks a duplicate.
- [ ] Multiple historical duplicates are all discoverable; no existing rows are changed.
- [ ] Two simultaneous identical requests result in exactly one success and one understandable conflict; no duplicate is created.
- [ ] The UI shows blocked posting(s), existing application code link(s), and disables their selection.
- [ ] The UI handles a race-time 409 without losing the user's context.

### Navigation and profile UI

- [ ] Applicant name and application code within the Applications first cell both open the application.
- [ ] Other Applications table cells do not navigate.
- [ ] The first-cell link works with keyboard and open-in-new-tab.
- [ ] Applicants search input is visibly larger without unintentionally changing other shared list search fields.
- [ ] Applicant profile card displays each detail once and works on desktop/mobile.
- [ ] New application action uses the primary style and still preselects the same applicant.
- [ ] Four registration steps, preference ordering, existing applicant selection and post-creation Choose the final job flow remain intact.

### Verification

- [ ] Frontend build passes.
- [ ] API typecheck passes.
- [ ] Relevant API smoke tests pass against a confirmed development database.
- [ ] Browser walkthrough covers lookup match, applicant search, new applicant/no passport, expired/history-only, adding a new passport, duplicate posting, different posting, closed posting, Applications cell links and profile styling.
- [ ] Every unrun test is marked NOT RUN with a reason; do not claim complete verification from build/typecheck alone.
- [ ] Update Applicants and Applications module, Intake API reference, Decisions and Discrepancies, Development History, Backlog and this task's completion record to reflect exactly what was implemented and tested.

## 8. Safety and implementation restrictions

- Work only inside `manpower-ms/`. Never modify `Global Welfare/system/manpower-ms/`.
- Start by reading `AGENTS.md`, `Globalwelfare/00 - Home.md`, this task note and relevant module/API/database references.
- Preserve all uncommitted work. Never run `git reset`, `git clean`, destructive checkout, force push, or branch switch without explicit authorisation.
- Do not run migrations, database reset, seed, truncate, delete or update historical application rows.
- Do not query production. Any test requiring a database must confirm the target is the development database before execution.
- Do not read, print or copy real passport numbers, document contents, credentials, `.env` values or secrets.
- Do not modify unrelated modules or refactor shared infrastructure beyond the smallest necessary change.
- Do not claim tests passed unless they were actually run and their output inspected.

## 9. Documentation and decision updates

- Record the per-candidate/per-posting duplicate rule as the current rule.
- Mark the older GW-REV-017 WP7 one-open-application-per-candidate rule as superseded/cancelled by owner direction; do not erase its historical note. Preserve the fact that no historical records were changed.
- Keep any previous GW-REV-017 work packages that were already implemented as completed.
- Add GW-REV-018 to the active-task backlog and link this task note.
- Update `Applicants and Applications.md` and `Intake API.md` only after the corresponding behaviour is implemented and verified.
- Do not move GW-REV-018 to Completed until all required acceptance criteria are verified or explicitly waived by the owner.

## 10. Completion record

WP1 verification recorded on 15 December 2026.

- Verification status: Frontend verified with browser fixtures.
- Work packages completed: WP0 and WP1.
- Files changed: RegisterApplicantPage.tsx, this task, Backlog, Applicants and Applications, and Development History.
- Implementation summary: The loaded history determines current passport selection. History is visible and non-selectable. No passport is offered only when there are zero records. Step 4 explains renewal and offers an acknowledgement. Renewal submission waits for WP2.
- Tests/commands and PASS / FAIL / NOT RUN results: PASS web npm run build, API npm run typecheck, git diff --check, and fixture-backed headless Chrome via node --input-type=module. NOT RUN live API smoke: WP1 only changes the client and browser tests used synthetic data.
- Browser walkthrough evidence: Profile and search entry, older passport lookup, history-only hold acknowledgement with save blocked, zero-record hold submission, adding a passport, and new applicant with and without a passport.
- Existing duplicate records discovered: See the Phase 0 report. No database access in WP1.
- Outstanding issues: WP2 must support a hold when passport records exist but none is usable. Other packages await authorization.

### WP2–WP7 completion record (18 December 2026)

- Owner direction: the 18 December 2026 workflow message asked for WP2–WP7 and the B-002 fix to be implemented together.
- API: `api/src/lib/applicationRules.ts` holds `OPEN_APPLICATION_STATUSES` (`ACTIVE`, `ON_HOLD`, `STOPPED_PENDING_SETTLEMENT`) and `openPostingsForCandidate`. `POST /api/intake/applications` locks the candidate row (`SELECT … FOR UPDATE`) inside the existing Serializable transaction, rejects same-posting duplicates with 409 and `details.openPostings`, retries serialization conflicts (P2034) up to three times and then returns 409. Passport rules: a chosen passport must be CURRENT; `noPassport` only with zero records (hold reason "No passport on file"); new `passportRenewalHold` only when records exist and none is current (hold reason "Passport renewal required"); an unacknowledged hold is rejected. `GET /api/intake/candidates/:id/open-postings` lists blocked postings and every matching open application (no passport data). `PATCH /applications/:id/passport` now also requires a CURRENT passport.
- HttpError and ApiError carry optional `details`.
- Web: Step 4 loads open postings, shows Already applied with links to every matching application, disables those jobs, removes stale selections, explains when no job is left, handles a race-time 409 without losing the form, and saves renewal holds. Applications first cell is one Link (name + code). Applicants list uses a scoped `largeSearch` option. Applicant profile uses a header card and a primary New application action. The application passport dialog disables expired and older passports.
- Home attention "waiting for a passport" now includes renewal holds.
- The selected final job must already be a preference (database relation), so the preference check also covers the final-job case; the helper still checks both fields.
- Tests: PASS `npm run typecheck` (api), PASS `npm run build` (web), PASS `git diff --check`, PASS `npm run test:api` four times (includes passport rules, duplicate 409, historical duplicates listed, two concurrent identical requests → exactly one 201 and one 409, closed posting re-application, ON_HOLD and STOPPED_PENDING_SETTLEMENT blocking, B-002 masking), PASS `test:search`, `test:catalogue`, `test:origin`. Browser walkthrough in the in-app browser with synthetic fixtures and a temporary Staff user: profile entry with current passport, blocked posting with two historical duplicate links, race-time 409, history-only renewal hold saved as ON_HOLD "Passport renewal required", Applications first-cell links, Applicants search, profile card, Home search masking. All fixtures and the temporary user were deleted afterwards.
- NOT RUN: mobile-width browser pass; passport lookup by number in the browser (covered by WP1 and API tests).
- One failed smoke run left its own fixtures behind; they were identified by their test suffix and deleted. No pre-existing records were changed. Existing same-posting duplicates in the development data were not modified.

