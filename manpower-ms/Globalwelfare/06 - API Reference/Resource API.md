# Resource API

See [[Resource Permissions]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## PATCH `/api/resource/demands/:id/lifecycle`

Apply a demand lifecycle action.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `action` (enum(['ACTIVATE', 'DEACTIVATE', 'CLOSE', 'RESTORE'])).

**Prisma delegates directly referenced** · `demand`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Demand not found. 409 when the action does not fit the current status (Activate needs INACTIVE, Deactivate needs ACTIVE, Close needs ACTIVE or INACTIVE, Restore needs CLOSED).

Client files referencing this path · `web/src/pages/DemandPages.tsx` (Activate, Deactivate, Close and Restore job order row actions; the generic demand PATCH does not accept `status`).

**Applications** · The generic resource route only reads applications (2026-12-23). Create, price, passport, status and other changes use the dedicated [[Intake API]] routes.

Handler in `api/src/routes/resources.ts`, line 108.

## GET `/api/resource/:name`

List, search and paginate a registered resource.

**Access** · Per-resource guard in [[Resource Permissions]].

**Query keys** · `page`, `pageSize`.

Read the field and filter allowlists in [[Resource Permissions]]. Collection GET accepts q, page and pageSize (maximum 200).

**Success envelope** · `200 {data, total, page, pageSize}`.

Handler in `api/src/routes/resources.ts`, line 124.

## GET `/api/resource/:name/:id`

Read a single resource record.

**Access** · Per-resource guard in [[Resource Permissions]].

Read the field and filter allowlists in [[Resource Permissions]]. Collection GET accepts q, page and pageSize (maximum 200).

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Record not found.

Handler in `api/src/routes/resources.ts`, line 137.

## POST `/api/resource/:name`

Create a record using the resource field allowlist.

**Access** · Per-resource guard in [[Resource Permissions]].

**JSON body** · `name` (text · trimmed.min(1, 'Name is required.').max(200)), `phone` (text · trimmed.min(1, 'Phone is required.').max(50)), `address` (text · trimmed.min(1, 'Address is required.').max(1000)), `status` (text · trimmed.min(2).max(30).default('ACTIVE')).

Read the field and filter allowlists in [[Resource Permissions]]. Collection GET accepts q, page and pageSize (maximum 200).

**Prisma delegates directly referenced** · `jobPosting`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 No valid fields supplied. 400 A demand can have only one job posting. Create a separate demand for each job.

Handler in `api/src/routes/resources.ts`, line 145.

## PATCH `/api/resource/:name/:id`

Update a record using the resource field allowlist.

**Access** · Per-resource guard in [[Resource Permissions]].

Read the field and filter allowlists in [[Resource Permissions]]. Collection GET accepts q, page and pageSize (maximum 200).

**Prisma delegates directly referenced** · `jobPosting`, `application`, `applicationJobPreference`, `applicationInterview`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 400 No valid fields supplied. 400 A demand can have only one job posting. Create a separate demand for each job. 404 Job posting not found. 409 This job title is part of application history and can no longer be changed.

Handler in `api/src/routes/resources.ts`, line 169.

## Source references

[resources.ts](<../../api/src/routes/resources.ts>) · [engines.tsx](<../../web/src/components/engines.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [BusinessPages.tsx](<../../web/src/pages/BusinessPages.tsx>) · [DemandPages.tsx](<../../web/src/pages/DemandPages.tsx>)
