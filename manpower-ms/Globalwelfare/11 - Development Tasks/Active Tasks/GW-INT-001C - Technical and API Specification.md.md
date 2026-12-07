# GW-INT-001C — Interview Technical and API Specification

**Related task:** [[GW-INT-001 - Interview Scheduling]]  
**Business rules:** [[GW-INT-001A - Business Workflow]]  
**UI requirements:** [[GW-INT-001B - Scheduling Page UI]]

## 1. Purpose

Document the current frontend, backend, API and database structure that Interview Management must use.

The implementation must correct the actual frontend-to-backend workflow rather than introduce another parallel interview system.

All paths below are GitHub reference paths. Codex must verify the actual local files before making changes.

## 2. GitHub reference

Repository:

[https://github.com/Renidrajrai/globalwel](https://github.com/Renidrajrai/globalwel)

Reviewed branch:

`feature/interviews-management-ui`

Reviewed commit:

`a8f21ec881244210ded06df759a3c80874131321`

Main reference files:

### Frontend

- `manpower-ms/web/src/pages/InterviewsPage.tsx`
    
- `manpower-ms/web/src/pages/DemandPages.tsx`
    
- `manpower-ms/web/src/pages/ops.tsx`
    
- `manpower-ms/web/src/lib/api.ts`
    
- `manpower-ms/web/src/App.tsx`
    

### Backend

- `manpower-ms/api/src/routes/intake.ts`
    
- `manpower-ms/api/src/routes/catalogue.ts`
    
- `manpower-ms/api/src/routes/resources.ts`
    
- `manpower-ms/api/src/app.ts`
    
- `manpower-ms/api/prisma/schema.prisma`
    

### Important repository warning

The GitHub tree has multiple project-looking directory paths, including:

- `manpower-ms/`
    
- `Global Welfare/system/manpower-ms/`
    

The Interview page is present in the root-level `manpower-ms/` copy on the reviewed feature branch. It was not present in the nested project copy in that same branch.

The `master` branch reference also does not contain the Interviews page.

Codex must identify the actual local Git root, current branch, working directory and project manifests before implementation.

Do not assume the duplicate folders are interchangeable.

Do not switch branches, copy one directory over another or overwrite local changes.

## 3. Confirmed current frontend behaviour

### InterviewsPage.tsx

The existing page contains:

- Monthly interview calendar.
    
- Date selection.
    
- Existing interview search.
    
- Interview outcome display.
    
- Schedule Interview action.
    
- Existing interview update dialog.
    
- Kathmandu-specific formatting helpers.
    

The page currently requests:

`GET /api/intake/interviews?from=...&to=...&page=1&pageSize=200&q=...`

The frontend expects:

```
type InterviewResponse = {
  data: Interview[];
  total: number;
};
```

Each interview is expected to contain its Application, Candidate and Job Posting information.

### Existing ScheduleDialog

The current dialog:

- Searches an applicant.
    
- Requests `/api/intake/interview-options?q=...`.
    
- Selects one Application.
    
- Displays that Application's job preferences.
    
- Requires a separate Job Posting selection.
    
- Submits one Application interview at a time.
    
- Uses a small `max-w-xl` dialog.
    

The applicant search request currently expects:

```
{
  data: ApplicationOption[];
}
```

The current UI does not implement the desired Demand-first, multiple-applicant workflow.

### Existing UpdateInterviewDialog

The frontend sends the following fields when updating an interview:

- `scheduledAt`
    
- `completedAt`
    
- `result`
    
- `notes`
    

The backend PATCH validator inspected in the reference branch accepts only:

- `completedAt`
    
- `result`
    
- `notes`
    

Therefore, the existing scheduled date update is not correctly supported.

This mismatch must be corrected within the interview module and verified.

## 4. Confirmed current backend behaviour

### API mounting

The main Express application mounts:

```
app.use('/api/intake', intakeRouter);
app.use('/api/catalogue', requireAuth, catalogueRouter);
app.use('/api/resource', resourcesRouter);
```

Intake route handlers use paths relative to `intakeRouter`.

For example:

```
intakeRouter.post('/applications/:id/interviews', ...)
```

is exposed as:

`POST /api/intake/applications/:id/interviews`

Do not put `/api/intake` inside the router handler path.

### Intake access control

The existing intake router applies its role middleware through:

`intakeRouter.use(requireRole(...ROLES))`

Reuse the existing authorization approach.

Do not bypass or weaken the current role requirements.

### Existing single-interview endpoint

The reference branch contains:

`POST /api/intake/applications/:id/interviews`

It:

1. Validates the interview fields.
    
2. Creates an `ApplicationInterview`.
    
3. Creates an `ApplicationTimelineEvent`.
    
4. Uses a database transaction.
    

The existing implementation does not verify that the supplied Job Posting is actually related to the Application.

That association must be validated in the new scheduling workflow.

### Existing interview update endpoint

The reference branch contains:

`PATCH /api/intake/interviews/:id`

It updates:

- `completedAt`
    
- `result`
    
- `notes`
    

It must be extended to correctly support `scheduledAt` because the current frontend attempts to reschedule interviews.

## 5. Confirmed missing API connections

In the reviewed reference branch, the frontend calls two GET routes that were not present in the inspected backend route files:

### Missing interview list route

`GET /api/intake/interviews`

The Interviews calendar currently expects this endpoint.

Implement it with the query parameters and response structure expected by the existing frontend.

### Missing applicant search route

`GET /api/intake/interview-options?q=...`

The current scheduling dialog expects this endpoint.

Rather than recreating its old global applicant-search design, replace the old scheduling flow with Demand-first endpoints.

Do not keep the old endpoint as the primary source for the new applicant table.

## 6. Existing Demand APIs to reuse

### Demand creation

The current backend contains:

`POST /api/catalogue/demands/with-postings`

The Demand input validates:

```
postings: z.array(postingInput).length(1)
```

This already enforces exactly one Job Posting when a Demand is created through this API.

### Demand-to-posting retrieval

An existing endpoint is:

`GET /api/catalogue/demands/:id/postings`

It:

- Validates that the Demand exists.
    
- Retrieves associated Job Posting records.
    
- Includes Job Title and other posting information.
    

Reuse this endpoint for posting resolution.

Do not create a duplicate posting-retrieval API unnecessarily.

### Generic Demand resource

The generic resource configuration exposes Demand records through:

`GET /api/resource/demands`

It includes the Demand link, company, agency and one included job-posting preview.

Its configured search fields include:

- `demandReference`
    
- `externalReference`
    

It does not currently provide all the requested relational search fields:

- Company name.
    
- Agency name.
    
- Job title.
    

A small interview-specific Demand search endpoint may therefore be needed unless Codex finds an existing local equivalent.

## 7. Database relationships

### Demand and JobPosting

Current Prisma structure:

```
model Demand {
  id          Int
  jobPostings JobPosting[]
}

model JobPosting {
  id       Int
  demandId Int
  demand   Demand @relation(fields: [demandId], references: [id])
}
```

The database technically supports multiple postings per Demand.

The business workflow and existing creation API expect one.

Do not add a schema migration for this interview feature unless the actual local schema or verified data proves it is necessary.

If multiple postings are encountered, treat this as a data-integrity problem.

### Application and preferences

The existing relationship is:

```
Application
  ├── candidateId
  ├── selectedJobPostingId
  └── preferences[]
          └── ApplicationJobPreference
                ├── applicationId
                └── jobPostingId
```

The `ApplicationJobPreference` model is an existing many-to-many connection between Applications and Job Postings.

An Application can have more than one job preference.

### Application and Candidate

Candidate is a separate model.

An Application belongs to one Candidate.

Multiple Applications can belong to the same Candidate.

The interview selection query must return each eligible Application exactly once.

### ApplicationInterview

The current model contains:

- `applicationId`
    
- `jobPostingId`
    
- `roundType`
    
- `scheduledAt`
    
- `completedAt`
    
- `result`
    
- `notes`
    
- `recordedById`
    

Reuse it.

Do not create a new Interview model or applicant-interview join table.

### ApplicationTimelineEvent

The existing timeline model contains:

- `applicationId`
    
- `performedById`
    
- `eventType`
    
- `title`
    
- `description`
    
- `occurredAt`
    

The current single-interview endpoint writes an `INTERVIEW_SCHEDULED` timeline event.

Preserve that behaviour for bulk scheduling.

## 8. Required interview data flow

### Demand search

Proposed endpoint:

`GET /api/intake/interview-demands?q=&page=&pageSize=`

Search should support:

- Demand reference.
    
- External reference.
    
- Company.
    
- Agency.
    
- Job title.
    

Return only information needed to identify the Demand.

Use existing Prisma relations and safe selected fields.

Do not expose unnecessary personal or financial information.

Use sensible pagination.

Reuse an equivalent endpoint if one exists in the actual local codebase.

### Posting resolution

Use:

`GET /api/catalogue/demands/:id/postings`

Expected behaviour:

- Zero results: show the no-posting state.
    
- Exactly one result: use it automatically.
    
- More than one result: show the data-integrity warning.
    

Do not silently select the first result.

Do not use `availablePostingWhere()` to filter existing applicants out.

A full or inactive posting may still have Applications that need interviews.

### Applicant retrieval

Where no equivalent existing endpoint is available, implement:

`GET /api/intake/interview-demands/:demandId/applicants?jobPostingId=12&q=&page=&pageSize=`

Validate the Demand and ensure that the Job Posting belongs to it.

Retrieve Applications through:

1. `ApplicationJobPreference.jobPostingId`
    
2. `Application.selectedJobPostingId`
    

An Application matching both conditions must be returned only once.

Do not filter out an Application merely because it is `ON_HOLD` due to a missing passport.

Return a controlled response with:

- Application ID.
    
- Application code.
    
- Application status.
    
- Hold reason where appropriate.
    
- Candidate ID.
    
- Candidate code.
    
- First name.
    
- Last name.
    
- Phone.
    
- Passport availability indication, where accurately available.
    
- Previous interview count for this Application and Job Posting.
    

Do not return passport numbers, encrypted passport values, stored document paths, private file contents or unrelated financial information.

Search should be restricted to the selected Demand's Job Posting.

## 9. Bulk scheduling endpoint

The new UI requires multiple Applications to be scheduled together.

The current backend contains only the single-Application POST route.

Where no equivalent bulk route exists, add:

`POST /api/intake/interviews/bulk`

Suggested body:

```
{
  "demandId": 5,
  "jobPostingId": 12,
  "applicationIds": [21, 22, 23],
  "roundType": "Employer interview",
  "scheduledAt": "2026-12-10T04:15:00.000Z",
  "notes": "Bring original documents"
}
```

All selected Applications share the same interview date, time, type and notes in this operation.

### Backend validation

Validate:

1. Demand exists.
    
2. Job Posting exists.
    
3. Job Posting belongs to the Demand.
    
4. Demand resolves to exactly one Job Posting under the agreed business rule.
    
5. Application IDs are unique.
    
6. At least one Application is provided.
    
7. Every Application belongs to the selected Job Posting through an existing preference or selected-posting relationship.
    
8. Interview type is valid.
    
9. Scheduled timestamp is valid.
    
10. Notes do not exceed 1000 characters.
    

Do not validate passport presence as a scheduling prerequisite.

### Transaction behaviour

Use one Prisma transaction.

For each selected Application:

- Create one `ApplicationInterview`.
    
- Set the same selected `jobPostingId`.
    
- Set the shared round type and scheduled time.
    
- Set notes.
    
- Use the existing actor ID helper for `recordedById`.
    
- Create one corresponding `ApplicationTimelineEvent`.
    

The entire batch must succeed or fail together.

If an Application is invalid, create no interview records from that batch.

Protect against repeated submission.

Do not invent a restrictive rule that prevents legitimate different interview rounds or later rescheduling. Inspect the existing business behaviour before introducing any duplicate constraint.

Do not update Application status merely because an interview was scheduled.

### Response

Return:

- Successful result indicator.
    
- Created interview count.
    
- Created interview records or the identifiers required by the frontend.
    

The frontend must use the backend-confirmed count.

## 10. Interview calendar retrieval

Implement the missing GET endpoint required by the existing page:

`GET /api/intake/interviews?from=&to=&page=&pageSize=&q=`

Return:

- Interview ID.
    
- Application ID and code.
    
- Candidate ID and display information.
    
- Job Posting ID and display information.
    
- Demand reference.
    
- Company and agency display information where needed.
    
- Round type.
    
- Scheduled date and time.
    
- Completion date.
    
- Result.
    
- Notes.
    

Support the existing date-range and search behaviour.

Use sensible pagination and a total count.

Avoid loading unnecessary passport documents or financial relations into the calendar response.

The existing frontend expects `data` and `total`.

## 11. Interview rescheduling

Correct the existing PATCH mismatch.

The existing frontend sends `scheduledAt`, but the current backend validator does not include that field.

Allow a valid `scheduledAt` value in the PATCH schema and persist it.

Preserve the existing outcome and notes behaviour.

Verify that the changed interview appears on the correct calendar date after refresh.

## 12. Kathmandu time handling

Timezone: `Asia/Kathmandu` (UTC+05:45).

The frontend should present local Nepal time.

The backend stores the corresponding UTC instant.

Review the existing `toNepalIso`, `dateTimeInput`, `dateKey`, `timeLabel` and `monthLabel` helpers.

Do not introduce double offsets.

The calendar's date grouping must use the Nepal calendar date.

The same test instant should display consistently in the scheduling page, calendar and interview list.

## 13. API and UI integration boundaries

All new intake handlers should be mounted through the existing `intakeRouter`.

Reuse the existing `api()` frontend wrapper.

Keep API response serialization consistent with `routeKit` and existing frontend types.

Do not create a second API client.

Do not create a second interview storage workflow.

Do not duplicate the existing Demand-to-postings endpoint.

Do not bypass existing authentication or roles.

## 14. Data privacy

Interview Management needs applicant identity and selection information, not full passport documents.

Only return the fields necessary for the table.

Never place real applicant data into Obsidian task documentation or debugging notes.

Use synthetic records for screenshots or external review.

Do not query or display confidential finance information in this module.

## 15. Expected technical outcome

The final data flow should be:

```
Interviews scheduling page
    |
    | Search Demand
    v
GET /api/intake/interview-demands
    |
    | Select Demand
    v
GET /api/catalogue/demands/:id/postings
    |
    | Resolve its single posting
    v
GET /api/intake/interview-demands/:id/applicants
    |
    | Select multiple Applications
    v
POST /api/intake/interviews/bulk
    |
    | One transaction
    v
ApplicationInterview + ApplicationTimelineEvent
    |
    | Refresh
    v
GET /api/intake/interviews
    |
    v
Interviews calendar
```

The diagram describes the desired flow. Actual endpoint reuse or changes must be based on inspection of the local code.

## 16. Migration policy

Do not automatically create a Prisma migration.

The existing `ApplicationInterview` model appears sufficient for the scheduling requirements.

First check the local Prisma schema and active database state.

Only propose a migration if the inspected implementation demonstrates a real structural requirement.

Never reset, recreate, seed or delete existing applicant or interview data for this task.
## Local implementation — 2026-12-03

Status: implemented, live verification pending. The existing local calendar list and update handlers already support retrieval and rescheduling. The scheduling dialog called missing posting-first and bulk routes. The dedicated scheduling page now searches Demands, resolves the single posting, filters eligible Applications, submits a shared batch and returns to the selected Nepal calendar day.

Changed web/src/App.tsx, web/src/pages/InterviewsPage.tsx, api/src/routes/intake.ts, api/src/routes/catalogue.ts and api/scripts/api-smoke.ts. Added intake interview-demands, interview-demands/:id/applicants and interviews/bulk. Reused catalogue/demands/:id/postings with a reduced interview projection. The bulk transaction validates membership and writes interviews and timeline events. Existing schema suffices.

Frontend build, backend type check, Prisma schema validation and four Kathmandu conversion/display assertions passed. Database status and API smoke were blocked by unavailable local PostgreSQL. Browser navigation timed out. Real-record eligibility, atomic writes, calendar refresh, rescheduling and reload persistence remain unverified. Keep the task active.
