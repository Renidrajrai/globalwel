# GW-INT-001D — Interview Acceptance and Test Plan

**Related task:** [[GW-INT-001 - Interview Scheduling]]  
**Business workflow:** [[GW-INT-001A - Business Workflow]]  
**UI requirements:** [[GW-INT-001B - Scheduling Page UI]]  
**Technical specification:** [[GW-INT-001C - Technical and API Specification]]

## 1. Definition of done

Interview scheduling is complete only when staff can select a real Demand, see the correct associated Applications, select multiple applicants, schedule them and verify the saved interviews on the Interviews calendar.

A production build passing is not sufficient.

## 2. Pre-implementation checks

Before editing:

- Identify the local Git repository root.
    
- Identify the current branch.
    
- Inspect Git working-tree changes.
    
- Identify the actual active `manpower-ms` folder.
    
- Confirm that the local Interviews page is present.
    
- Read the existing `AGENTS.md`.
    
- Read all supporting task notes.
    
- Inspect the actual local Prisma schema.
    
- Inspect active migrations.
    
- Inspect existing interview APIs and tests.
    
- Identify existing Demand, posting and Application data using read-only queries.
    

If the local implementation does not match the reference files, document the differences before making decisions.

Do not overwrite existing uncommitted work.

## 3. Demand selection tests

- Search by Demand reference.
    
- Search by external reference where available.
    
- Search by company.
    
- Search by agency.
    
- Search by job title.
    
- Confirm results are real database records.
    
- Select the correct Demand.
    
- Confirm its company, agency and job information.
    
- Confirm the existing Job Posting endpoint is reused where appropriate.
    

### Edge cases

- Nonexistent Demand.
    
- Demand with no associated posting.
    
- Demand with exactly one posting.
    
- Demand with more than one posting.
    
- Similar Demand references.
    
- Search results with no matches.
    

Multiple postings must produce an integrity warning, not arbitrary selection.

## 4. Applicant retrieval tests

- Load Applications for the selected posting.
    
- Verify preference-based Applications are included.
    
- Verify selected-posting Applications are included.
    
- Verify an Application matching both relationships appears once.
    
- Verify unrelated Applications do not appear.
    
- Verify the same Candidate's separate Applications are not merged.
    
- Verify each row uses an Application ID for scheduling.
    
- Search by first name.
    
- Search by last name.
    
- Search by Candidate code.
    
- Search by Application code.
    
- Search by phone.
    

### Applicant document tests

- Applicant with passport on file appears.
    
- Applicant without passport appears.
    
- Applicant with `ON_HOLD` due to missing passport appears.
    
- Missing passport does not disable selection.
    
- Document information is accurate where displayed.
    
- No passport number or private file data is exposed.
    
- No unapproved document-completeness requirement is introduced.
    

## 5. Selection tests

- Select one applicant.
    
- Select multiple applicants.
    
- Select All selects all currently visible filtered applicants.
    
- Unselecting Select All clears the currently visible selections.
    
- Indeterminate state appears when appropriate.
    
- Selected count is accurate.
    
- Search filtering does not cause wrong Applications to be submitted.
    
- Switching Demand clears prior selections.
    
- Switching or resolving a different posting cannot retain unrelated Application IDs.
    
- Duplicate Application IDs are not submitted.
    

## 6. Scheduling tests

- Scheduling with no selected applicant is blocked.
    
- Missing date/time is blocked.
    
- Employer interview can be scheduled.
    
- Technical interview can be scheduled.
    
- Final interview can be scheduled.
    
- Notes are optional.
    
- Notes over 1000 characters are rejected.
    
- Submission button disables during processing.
    
- Repeated clicks do not create accidental duplicate batches.
    
- Scheduling summary matches the actual request.
    

## 7. Bulk API tests

- Valid Demand and Job Posting are accepted.
    
- Valid Application IDs are accepted.
    
- Posting/Demand mismatch is rejected.
    
- Application/posting mismatch is rejected.
    
- Duplicate Application IDs are rejected or safely deduplicated according to the API contract.
    
- Empty Application list is rejected.
    
- Invalid interview type is rejected.
    
- Invalid timestamp is rejected.
    
- Excessive notes are rejected.
    
- Missing passport does not block scheduling.
    
- Each accepted Application receives exactly one new interview for that request.
    
- Each accepted Application receives its corresponding timeline event.
    
- `recordedById` uses the authenticated actor.
    
- Application status remains unchanged.
    
- A failure for one selected Application rolls back the complete batch.
    
- The response contains the actual created count.
    

## 8. Calendar tests

- Existing interview records load.
    
- New interview records appear after scheduling.
    
- The correct Nepal calendar date is highlighted.
    
- Interview count is correct.
    
- Candidate name displays correctly.
    
- Search filters existing interviews.
    
- Refresh preserves saved data.
    
- An interview rescheduled through the update dialog moves to the correct date.
    
- Previous interview result and notes behaviour remains functional.
    

## 9. Timezone tests

Use a known test instant:

Nepal local time:

`2026-12-10 10:00`

Expected UTC representation:

`2026-12-10T04:15:00.000Z`

Verify:

- Date/time input uses Nepal local time.
    
- Payload converts to the correct UTC instant.
    
- Backend stores the correct instant.
    
- Calendar groups by the Nepal date.
    
- Calendar displays 10:00, not 04:15.
    
- Reloading does not change the displayed time.
    
- No double UTC+05:45 conversion occurs.
    

## 10. Error-state tests

- Demand API unavailable.
    
- Posting API unavailable.
    
- Applicants API unavailable.
    
- Empty applicant result.
    
- Applicant search no matches.
    
- Invalid selected Application.
    
- Bulk scheduling failed.
    
- Duplicate request attempt.
    
- Calendar refresh failed.
    

Messages must identify the real situation instead of showing a generic Job Posting Not Found message.

## 11. Automated verification

Run the existing project checks relevant to changed code.

At minimum, inspect and run applicable:

- Frontend TypeScript checks.
    
- Frontend production build.
    
- Backend TypeScript checks.
    
- Prisma validation.
    
- Backend/API tests.
    
- Interview-specific tests, or add focused ones if missing.
    
- Relevant existing database verification.
    

Do not assume a test command exists. Inspect package scripts before running it.

Do not reset, seed or recreate the database.

Do not report unexecuted tests as successful.

## 12. Browser verification

Use actual development data without copying personal values into documentation.

Complete this full workflow:

1. Open Interviews.
    
2. Navigate to Schedule Interview.
    
3. Search an existing Demand.
    
4. Select it.
    
5. Confirm the associated posting.
    
6. Confirm the applicants.
    
7. Search for one applicant.
    
8. Select that applicant.
    
9. Select additional applicants.
    
10. Use Select All with a filter.
    
11. Review the selected count.
    
12. Enter a Kathmandu date and time.
    
13. Choose an interview type.
    
14. Add optional notes.
    
15. Review the summary.
    
16. Submit.
    
17. Confirm the success message.
    
18. Return to Interviews.
    
19. Confirm the scheduled entries appear.
    
20. Refresh the page.
    
21. Confirm persistence.
    

A screenshot alone does not prove that scheduling works. The backend response and saved records must also be checked.

If browser testing is blocked or times out, report the exact limitation.

## 13. Privacy checks

- No real passport numbers in task notes.
    
- No real document images in screenshots.
    
- No production database exports.
    
- No `.env` or secret values copied into diagnostics.
    
- No unnecessary personal fields returned from interview APIs.
    
- No confidential finance relationships loaded into interview queries.
    

## 14. Final completion report

The implementation report must include:

### Root cause

Explain why the old Job Posting/applicant selection workflow failed.

### Code changes

List the exact frontend, backend, route, API and test files changed.

### API results

List endpoints added, reused or corrected.

### Database results

State whether the existing schema was sufficient and whether any migration was needed.

### Browser results

Describe the real workflow tested.

### Automated checks

List each command and whether it passed or failed.

### Known limitations

List anything not implemented or not verified.

### Final status

Use one of:

- Verified complete.
    
- Implemented but browser verification incomplete.
    
- Partially implemented.
    
- Blocked.
    

Do not mark the task complete merely because the UI renders.
## Local implementation — 2026-12-03

Status: implemented, live verification pending. The existing local calendar list and update handlers already support retrieval and rescheduling. The scheduling dialog called missing posting-first and bulk routes. The dedicated scheduling page now searches Demands, resolves the single posting, filters eligible Applications, submits a shared batch and returns to the selected Nepal calendar day.

Changed web/src/App.tsx, web/src/pages/InterviewsPage.tsx, api/src/routes/intake.ts, api/src/routes/catalogue.ts and api/scripts/api-smoke.ts. Added intake interview-demands, interview-demands/:id/applicants and interviews/bulk. Reused catalogue/demands/:id/postings with a reduced interview projection. The bulk transaction validates membership and writes interviews and timeline events. Existing schema suffices.

Frontend build, backend type check, Prisma schema validation and four Kathmandu conversion/display assertions passed. Database status and API smoke were blocked by unavailable local PostgreSQL. Browser navigation timed out. Real-record eligibility, atomic writes, calendar refresh, rescheduling and reload persistence remain unverified. Keep the task active.
