# Agencies and Demands

**Verified implementation.** Agencies and companies are separate records. AgencyCompanyLink holds the pair, status and relationship dates. Each demand references the link. The employer shown for a posting is reached through posting → demand → link → company. Historical links retain their identity. The catalogue handlers reject duplicate active relationships; the database additionally checks overlapping periods.

Company detail at `/companies/:id` and `/agencies/:agencyId/companies/:companyId` shows company information and searchable relationship history together. CEO and STAFF can edit the company and add or edit links. The active count includes ACTIVE links without an end date. The nested route links back to the agency. Verified with `npx.cmd tsc --noEmit -p .` in web (passed).

BusinessPages supports agency/company lists, agency-specific company views and link history through catalogue and resource reads. At `/demands/:id`, DemandDetailPage loads the order, linked organizations, postings and price histories in one `GET /api/catalogue/demands/:id`. CEO and STAFF can edit the order or relationship and manage prices per posting. The overview selects the first version effective today in Kathmandu, falling back to the newest version if none match. This fallback does not establish eligibility for final selection. Creating a demand sends dates, the active link and exactly one posting to `POST /api/catalogue/demands/with-postings`. The handler checks the link, date order, job title and destination, then persists the demand and child data transactionally. Lifecycle actions use a dedicated PATCH and reject invalid source statuses with 409.

Availability combines active posting, positive vacancies, active job title, active demand, unexpired demand and active link. Final selection compares selected applications with vacancies and requires an effective price. PriceVersionModal submits the standard amount, currency, effective dates and optional notes to the price-version route. Historical application amounts are snapshots.

**Known discrepancy.** The logical ERD and Prisma relation allow multiple postings per demand. The catalogue creation validator takes exactly one, the generic posting handlers check the sibling count, and the generic demand list includes at most one posting. This is a write-policy restriction, not a unique Prisma foreign key. See [[Decisions and Discrepancies]], [[Catalogue API]] and [[Resource Permissions]]. Catalogue smoke and SQL checks cover different layers.

## Source references

[BusinessPages.tsx](<../../web/src/pages/BusinessPages.tsx>) · [DemandPages.tsx](<../../web/src/pages/DemandPages.tsx>) · [PriceVersionModal.tsx](<../../web/src/pages/PriceVersionModal.tsx>) · [catalogue.ts](<../../api/src/routes/catalogue.ts>) · [resources.ts](<../../api/src/routes/resources.ts>) · [catalogueRules.ts](<../../api/src/lib/catalogueRules.ts>) · [catalogue-smoke.ts](<../../api/scripts/catalogue-smoke.ts>)

## 2026-12-19 · GW-REV-019

Create or link a company from the agency with separate relationship dates and status. Orders open at `/demands/:id`. The title catalogue remains relational. Add titles inline and use `/demands` for old title bookmarks. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
