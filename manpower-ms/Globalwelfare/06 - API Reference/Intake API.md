# Intake API

See [[Applicants and Applications]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## GET `/api/intake/options`

Load intake choices and remaining posting capacity.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `country`, `referralPartner`, `jobPosting`.

**Success envelope** · `200 {data {countries, referralPartners, postings}}`.

Client files referencing this path · `web/src/pages/IntakePage.tsx`.

Handler in `api/src/routes/intake.ts`, line 51.

## POST `/api/intake/candidates`

Register a candidate and optional passport.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `firstName` (text · trimmed.min(2).max(100)), `lastName` (text · trimmed.min(2).max(100)), `dateOfBirth` (preprocess((value) => value || null, date · nullable)), `phone` (text · trimmed.min(5).max(30)), `email` (text · trimmed.email().max(254) · optional/null), `address` (text · trimmed.max(500) · optional/null), `status` (text · trimmed.min(2).max(30).default('ACTIVE')), `passport` (passportInput · optional/null).

**Prisma delegates directly referenced** · `candidatePassport`, `candidate`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 409 This passport is already registered.

Client files referencing this path · `web/src/pages/IntakePage.tsx`.

Handler in `api/src/routes/intake.ts`, line 71.

## POST `/api/intake/passport-lookup`

Find a candidate by passport without returning the stored number.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `passportNumber` (text · trimmed.min(6).max(30)), `issuingCountryId` (preprocess((value) => value || null, int · nullable)).

**Prisma delegates directly referenced** · `candidatePassport`.

**Success envelope** · `200 {data {found}}` or `200 {data {found, candidate, passportId, status}}`.

Client files referencing this path · `web/src/pages/IntakePage.tsx`.

Handler in `api/src/routes/intake.ts`, line 104.

## POST `/api/intake/candidates/:id/passports`

Add a passport version and report applications on hold. The profile omits issuingCountryId and uses the existing Nepal default.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `passportNumber` (text · trimmed.min(6).max(30)), `issueDate` (date), `expiryDate` (date), `issuingCountryId` (preprocess((value) => value || null, int · nullable)), `storedFileId` (int).

**Prisma delegates directly referenced** · `candidate`, `candidatePassport`, `application`.

**Success envelope** · `201 {data {id, heldApplications}}`.

**Handler restrictions** · 404 Candidate not found. 409 This passport is already registered.

Client files referencing this path · `web/src/pages/IntakePage.tsx`, `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 126.

## PATCH `/api/intake/candidates/:id/passports/:passportId`

CEO and STAFF can correct issueDate and expiryDate and optionally replace storedFileId. STAFF replacements must be their own uploads. Only CEO can supply a corrected passportNumber. Omitted values preserve the existing scan and number hash. The handler checks candidate ownership and preserves application links and current status. Success returns 200 with the passport ID in data.

## GET `/api/intake/candidates/:id/passports`

List passport history with storedFileId for scan downloads and CEO-only number visibility.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `candidatePassport`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/IntakePage.tsx`, `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 155.

## POST `/api/intake/applications`

Create an application attempt and ranked preferences.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `candidateId` (int), `sourceType` (text · trimmed.min(2).max(30).default('DIRECT')), `referralPartnerId` (preprocess((value) => value || null, int · nullable)), `usedPassportId` (preprocess((value) => value || null, int · nullable)), `noPassport` (boolean.default(false)), `passportRenewalHold` (boolean.default(false)), `currency` (currency), `preferences` (list (see nested validator), one to three distinct postings).

**Prisma delegates directly referenced** · `candidate`, `candidatePassport`, `jobPosting`, `application`, `applicationJobPreference`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Choose a passport, No passport, or the renewal hold. 400 Each job can be chosen only once. 404 Candidate not found. 400 Select a referral partner for a referred application. 409 Already has an open application for the same job (`details.openPostings` lists every matching application). 400 Passport does not belong to this candidate, has expired, or is an older passport. 400 No passport with passport records on file. 400 Renewal hold with no records or with a current passport. 400 Hold not acknowledged. 400 One or more selected job postings are not available. 409 Concurrent change after three serialization retries.

**GW-REV-018** · Runs in a Serializable transaction after locking the candidate row. Hold reasons: "No passport on file" or "Passport renewal required".

## GET `/api/intake/candidates/:id/open-postings`

List postings blocked for a new application and every open application that blocks them.

**Access** · Authenticated CEO or STAFF.

**Success envelope** · `200 {data {blockedPostingIds, openPostings [{jobPostingId, label, applications [{id, applicationCode, status}]}]}}`. 404 Candidate not found. Returns no passport data.

Client files referencing this path · `web/src/pages/IntakePage.tsx`.

Handler in `api/src/routes/intake.ts`, line 185.

## GET `/api/intake/applications/:id`

Load the application aggregate for its detail page and workspace.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `application`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Application not found.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 232.

## POST `/api/intake/applications/:id/select-posting`

Select a recorded preference and snapshot its price.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `jobPostingId` (int).

**Prisma delegates directly referenced** · `application`, `applicationPriceComponent`, `applicationTimelineEvent`.

**Success envelope** · `200 {data {ok}}`.

**Handler restrictions** · 404 Application not found. 409 A posting is already selected. Selection writes SELECTED on the chosen row and NOT_SELECTED on other rows. Only the chosen posting remains active for duplicate checks. 400 Choose one of the recorded job preferences.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 258.

## PATCH `/api/intake/applications/:id/status`

Record a status change and reason.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `status` (text · trimmed.min(2).max(50)), `reason` (text · trimmed.min(3).max(1000)), `holdReason` (text · trimmed.max(1000) · optional/null), `closedAt` (preprocess((value) => value || null, timestamp · nullable)).

**Prisma delegates directly referenced** · `application`, `applicationTimelineEvent`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Application not found.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 286.

## POST `/api/intake/applications/:id/documents`

Add a version of an application-specific document.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `storedFileId` (int), `documentType` (text · trimmed.min(2).max(50)), `documentNumber` (text · trimmed.max(100) · optional/null), `issueDate` (preprocess((value) => value || null, date · nullable)), `expiryDate` (preprocess((value) => value || null, date · nullable)), `verificationStatus` (text · trimmed.max(30).default('PENDING')).

**Prisma delegates directly referenced** · `applicationDocument`.

**Success envelope** · `201 {data}`.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 321.

## POST `/api/intake/applications/:id/candidate-documents`

Associate a reusable candidate document with this application.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `candidateDocumentId` (int), `purpose` (text · trimmed.max(200) · optional/null).

**Prisma delegates directly referenced** · `application`, `candidateDocument`, `applicationCandidateDocument`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 404 Application not found. 400 Document does not belong to this candidate.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 343.

## GET `/api/intake/interviews`

List scheduled rounds in the requested time window.

**Access** · Authenticated CEO or STAFF.

**Query** · `from` (interviewTimestamp), `to` (interviewTimestamp), `q` (interviewQuery), `page` (int.max(100000).default(1)), `pageSize` (int.max(200).default(200)).

**Prisma delegates directly referenced** · `applicationInterview`.

**Success envelope** · `200 {data, total, page, pageSize}`.

**Handler restrictions** · 400 The end date must be after the start date.

Client files referencing this path · `web/src/pages/InterviewsPage.tsx`.

Handler in `api/src/routes/intake.ts`, line 387.

## POST `/api/intake/applications/:id/interviews`

Create one round for an application.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `jobPostingId` (int), `roundType` (text · trimmed.min(2).max(50)), `scheduledAt` (interviewTimestamp), `result` (interviewResult), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `application`, `applicationInterview`, `applicationTimelineEvent`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 404 Application not found. 400 Choose one of the recorded job preferences.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 447.

## PATCH `/api/intake/interviews/:id`

Reschedule a round or record its result.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `scheduledAt` (interviewTimestamp · nullable · optional), `completedAt` (interviewTimestamp · nullable · optional), `result` (interviewResult), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `applicationInterview`, `applicationTimelineEvent`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Interview not found. 409 This interview was updated. Reload it and try again.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 480.

## PUT `/api/intake/applications/:id/deployment`

Create or update deployment milestones.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `status` (text · trimmed.min(2).max(50)), `sentToCompanyAt` (preprocess((value) => value || null, timestamp · nullable)), `sentTo` (text · trimmed.max(200) · optional/null), `departedNepalAt` (preprocess((value) => value || null, timestamp · nullable)), `flightReference` (text · trimmed.max(100) · optional/null), `arrivedAt` (preprocess((value) => value || null, timestamp · nullable)), `joinedCompanyAt` (preprocess((value) => value || null, timestamp · nullable)), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `applicationDeployment`, `applicationTimelineEvent`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/intake.ts`, line 544.

## Source references

[intake.ts](<../../api/src/routes/intake.ts>) · [IntakePage.tsx](<../../web/src/pages/IntakePage.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [InterviewsPage.tsx](<../../web/src/pages/InterviewsPage.tsx>)
