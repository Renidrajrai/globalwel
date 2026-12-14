# GW-INT-001 — Demand-First Interview Scheduling

**Project:** Global Welfare  
**Module:** Interview Management  
**Priority:** High  
**Status:** Specification ready — implementation pending  
**Task type:** Frontend + Backend + API integration  
**Risk:** Medium  
**Implementation:** One implementation owner; independent review where useful

## 1. Purpose

Improve the existing Global Welfare Interview Management module so staff can schedule interviews for applicants through their associated Demand.

The current scheduling process begins by searching for an applicant and selecting a Job Posting separately. This is confusing and currently fails because the expected applicant-search API is not present in the inspected backend.

The correct business process begins with a Demand.

A Demand identifies the job requirement created in the Demands module. Its associated Job Posting identifies the job. Applications associated with that posting identify the people who should be available for interview scheduling.

## 2. Agreed business decisions

These are the intended rules for this task:

1. One Demand represents exactly one job in the normal Global Welfare business workflow.
    
2. Staff select a Demand, not an independently searched Job Posting.
    
3. The associated Job Posting is retrieved automatically.
    
4. Applicants are retrieved through their Applications and existing job relationships.
    
5. Multiple applicants can be selected in one scheduling operation.
    
6. An applicant does not need to have a passport to attend an interview.
    
7. Missing or incomplete documents must not prevent interview scheduling.
    
8. Interview types remain Employer interview, Technical interview and Final interview.
    
9. Scheduling multiple applicants in one operation uses one shared date, time and interview type.
    
10. The scheduling interface should be a dedicated secondary page, not a small modal.
    
11. The existing Interviews calendar should remain visually consistent and functional.
    

## 3. Important business distinction

Candidate and Application are different records.

- Candidate represents a person.
    
- Application represents that person's application to a job.
    
- An Application may have multiple Job Posting preferences.
    
- An Application may have a selected Job Posting.
    
- Interviews are connected to Applications, not directly to Candidates.
    

The applicant selection table must operate on Application IDs. Do not merge different applications merely because they belong to the same Candidate.

## 4. Required workflow

Demand search  
→ Select Demand  
→ Resolve its single Job Posting  
→ Retrieve associated Applications  
→ Review applicants and document information  
→ Select multiple Applications  
→ Enter interview details  
→ Review the scheduling summary  
→ Schedule all selected applicants  
→ Refresh the Interviews calendar and scheduled interview list

## 5. Supporting specifications

The detailed requirements are separated into these documents:

- [[GW-INT-001A - Business Workflow]]
    
- [[GW-INT-001B - Scheduling Page UI]]
    
- [[GW-INT-001C - Technical and API Specification]]
    
- [[GW-INT-001D - Acceptance and Test Plan]]
    

These supporting notes are part of this task, not optional suggestions.

## 6. GitHub reference and current-code warning

Repository: [https://github.com/Renidrajrai/globalwel](https://github.com/Renidrajrai/globalwel)

Reviewed feature branch: `feature/interviews-management-ui`

Reference commit: `a8f21ec881244210ded06df759a3c80874131321`

The reviewed feature branch contains:

`manpower-ms/web/src/pages/InterviewsPage.tsx`

The inspected `master` reference did not contain this Interviews page.

The repository tree also contains duplicate-looking `manpower-ms` directories. The feature page was present in the root-level project copy in the reviewed branch, not in the nested `Global Welfare/system/manpower-ms` copy.

Therefore, the local project directory must be identified before implementation. Do not assume that two similarly named project directories are the same application.

Do not switch branches or copy one project directory over another to resolve this.

## 7. Scope

Included:

- Investigate the current not-found error.
    
- Create or correct the required Demand and applicant retrieval APIs.
    
- Add or correct interview calendar retrieval.
    
- Replace the current scheduling modal with a dedicated scheduling page.
    
- Support multiple applicant selections.
    
- Support bulk interview creation.
    
- Preserve existing interview types.
    
- Preserve Kathmandu date and time behaviour.
    
- Correct the interview rescheduling API mismatch.
    
- Verify the complete workflow.
    

## 8. Explicitly outside this task

Do not:

- Redesign the entire Interviews calendar.
    
- Redesign the Demands module.
    
- Change application selection rules elsewhere.
    
- Create a new Candidate or Application model.
    
- Create a separate interview-demand relationship.
    
- Create a duplicate interview system.
    
- Change confidential finance permissions.
    
- Introduce new dependencies without necessity.
    
- Add an unnecessary Prisma migration.
    
- Reset or reseed the database.
    
- Modify unrelated modules.
    

## 9. Database cardinality discrepancy

The current Demand creation API requires exactly one posting.

However, the Prisma relation still permits multiple JobPosting records for a Demand.

This task follows the one-job-per-Demand business rule.

If existing database records contain more than one posting for a Demand, do not arbitrarily use the first one. Display a clear data-integrity warning.

Do not introduce a database unique constraint or migration as part of this interview task without separately documenting why it is required and reviewing its impact on existing data.

## 10. Implementation and completion

Codex must read all four supporting documents before implementation.

It must inspect the actual local source code rather than trusting this document as proof of implementation.

It must investigate the root cause, plan the affected files, implement the required changes and perform the verification specified in [[GW-INT-001D - Acceptance and Test Plan]].

A successful build alone does not mean this task is complete.

## 11. Completion record

Leave this section unchanged until implementation is finished.

### Actual implementation

Pending.

### Files changed

Pending.

### API changes

Pending.

### Database changes

Pending.

### Verification results

Pending.

### Remaining limitations

Pending.

### Final status

Not completed.
## Local implementation — 2026-12-03

Status: implemented, live verification pending. The existing local calendar list and update handlers already support retrieval and rescheduling. The scheduling dialog called missing posting-first and bulk routes. The dedicated scheduling page now searches Demands, resolves the single posting, filters eligible Applications, submits a shared batch and returns to the selected Nepal calendar day.

Changed web/src/App.tsx, web/src/pages/InterviewsPage.tsx, api/src/routes/intake.ts, api/src/routes/catalogue.ts and api/scripts/api-smoke.ts. Added intake interview-demands, interview-demands/:id/applicants and interviews/bulk. Reused catalogue/demands/:id/postings with a reduced interview projection. The bulk transaction validates membership and writes interviews and timeline events. Existing schema suffices.

Frontend build, backend type check, Prisma schema validation and four Kathmandu conversion/display assertions passed. Database status and API smoke were blocked by unavailable local PostgreSQL. Browser navigation timed out. Real-record eligibility, atomic writes, calendar refresh, rescheduling and reload persistence remain unverified. Keep the task active.
