# Catalogue API

See [[Agencies and Demands]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## GET `/api/catalogue/options`

Load active choices for catalogue forms.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `country`, `overseasAgency`, `company`, `agencyCompanyLink`, `jobTitle`.

**Success envelope** · `200 {data {countries, agencies, companies, links, jobTitles}}`.

Client files referencing this path · `web/src/pages/DemandPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 29.

## POST `/api/catalogue/links`

Create a dated agency/company relationship.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `agencyId` (int), `companyId` (int), `startedAt` (date), `endedAt` (preprocess((value) => value || null, date · nullable)), `status` (text · trimmed.min(2).max(30).default('ACTIVE')), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `agencyCompanyLink`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 409 An active relationship already exists for this agency and company.

Client files referencing this path · `web/src/pages/BusinessPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 49.

## POST `/api/catalogue/agencies/:id/companies`

Create a company and its relationship to the specified agency.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `company` (object (see nested validator)), `startedAt` (date), `endedAt` (preprocess((value) => value || null, date · nullable)), `status` (text · trimmed.min(2).max(30).default('ACTIVE')), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `company`, `agencyCompanyLink`.

**Success envelope** · `201 {data}`.

Client files referencing this path · `web/src/pages/BusinessPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 71.

## GET `/api/catalogue/links/history`

Read relationship history.

**Access** · Authenticated CEO or STAFF.

**Query keys** · `agencyId`, `companyId`.

**Prisma delegates directly referenced** · `agencyCompanyLink`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/BusinessPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 85.

## PATCH `/api/catalogue/links/:id`

Edit a relationship or its dates.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `agencyId` (int (optional)), `companyId` (int (optional)), `startedAt` (date (optional)), `endedAt` (preprocess((value) => value || null, date · nullable) (optional)), `status` (text · trimmed.min(2).max(30).default('ACTIVE') (optional)), `notes` (text · trimmed.max(1000) · optional/null (optional)).

**Prisma delegates directly referenced** · `agencyCompanyLink`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Agency-company relationship not found. 409 An active relationship already exists for this agency and company.

Client files referencing this path · `web/src/pages/BusinessPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 96.

## POST `/api/catalogue/demands/with-postings`

Create a demand with one posting.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `linkId` (int), `demandReference` (text · trimmed.min(3).max(50) · optional), `externalReference` (text · trimmed.max(100) · optional/null), `receivedAt` (date), `expiresAt` (preprocess((value) => value || null, date · nullable)), `status` (text · trimmed.min(2).max(30).default('ACTIVE')), `notes` (text · trimmed.max(2000) · optional/null), `postings` (array(postingInput).length(1, 'A demand must contain exactly one job posting.')).

**Prisma delegates directly referenced** · `agencyCompanyLink`, `jobTitle`, `country`, `demand`, `jobPosting`, `jobPriceVersion`.

**Success envelope** · `201 {data {id, demandReference}}`.

**Handler restrictions** · 400 Choose an active agency-company link. 400 Expiry cannot be before the received date. 400 A job title is inactive. 400 A destination country is inactive.

Client files referencing this path · `web/src/pages/DemandPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 135.

## GET `/api/catalogue/demands/:id`

Job order detail in one read: the demand, its agency-company link (with company and agency) and its postings with job title, destination and price versions (newest first, with components). 404 when the demand does not exist.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `demand`.

Client files referencing this path · `web/src/pages/DemandPages.tsx` (job order detail page).

## GET `/api/catalogue/demands/:id/postings`

List postings for this demand.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `demand`, `jobPosting`.

**Success envelope** · `200 {data}`.

**Handler restrictions** · 404 Demand not found.

Client files referencing this path · `web/src/pages/DemandPages.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 186.

## GET `/api/catalogue/postings/available`

List available postings.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `jobPosting`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/IntakePage.tsx`, `web/src/pages/PriceVersionModal.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 197.

## POST `/api/catalogue/postings/:id/price-versions`

Create a dated price version.

**Access** · Authenticated CEO or STAFF.

**JSON body** · `standardAmount` (money), `currency` (currency), `effectiveFrom` (date), `effectiveTo` (preprocess((value) => value || null, date · nullable)), `notes` (text · trimmed.max(1000) · optional/null).

**Prisma delegates directly referenced** · `jobPosting`, `jobPriceVersion`.

**Success envelope** · `201 {data {id}}`.

**Handler restrictions** · 404 Job posting not found.

Client files referencing this path · `web/src/pages/PriceVersionModal.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 218.

## GET `/api/catalogue/postings/:id/price-versions`

List historical prices for the posting.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `jobPriceVersion`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/PriceVersionModal.tsx`.

Handler in `api/src/routes/catalogue.ts`, line 235.

## Source references

[catalogue.ts](<../../api/src/routes/catalogue.ts>) · [BusinessPages.tsx](<../../web/src/pages/BusinessPages.tsx>) · [DemandPages.tsx](<../../web/src/pages/DemandPages.tsx>) · [PriceVersionModal.tsx](<../../web/src/pages/PriceVersionModal.tsx>)
