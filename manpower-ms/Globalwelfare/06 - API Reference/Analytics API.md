# Analytics API

See [[Administration and Reporting]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## GET `/api/analytics/summary`

Count operational records for the dashboard.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `candidate`, `application`, `demand`, `companyExpense`.

**Success envelope** · `200 {data {candidates, applications, activeApplications, activeDemands, successfulPlacements}}`.

Client files referencing this path · `web/src/pages/HomePage.tsx`.

Handler in `api/src/routes/finance.ts`, line 479.

## GET `/api/analytics/search`

Search across operational entities with role-specific projections. Application results show the full passport number only to the CEO; Staff receive `•••` and the last three characters (B-002).

**Access** · Authenticated CEO or STAFF.

**Query keys** · `q`.

**Prisma delegates directly referenced** · `country`, `application`, `candidate`, `demand`, `company`, `overseasAgency`, `user`.

**Success envelope** · `200 {data}` or `200 {data {applications, candidates, demands, companies, agencies, users}}`.

Client files referencing this path · `web/src/pages/HomePage.tsx`.

Handler in `api/src/routes/finance.ts`, line 491.

## GET `/api/analytics/application-performance`

Return application volume by month and status.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `application`.

**Success envelope** · `200 {data {trend, statuses}}`.

Client files referencing this path · `web/src/pages/HomePage.tsx`.

Handler in `api/src/routes/finance.ts`, line 557.

## Source references

[finance.ts](<../../api/src/routes/finance.ts>) · [HomePage.tsx](<../../web/src/pages/HomePage.tsx>) · [AppShell.tsx](<../../web/src/components/AppShell.tsx>)
