# GW-REV-019 — Recruitment UI and Workflow Refinement

**Status** Implementation under review. Browser acceptance pending.

## Staff workflow

Home shows all five reminder counts. Only positive counts open record lists. Registration has four named stages and keeps manual passport selection and renewal holds. Applications show the current applicant photo or initials, with one link in the first cell. The application and stats URLs share Overview, Documents, Recruitment and Finance. The two CEO finance sections remain role restricted.

Agencies manage dated company relationships. Job orders separate the worker’s salary from the recruitment fee. Staff can add a title inline. Existing title bookmarks redirect to the order list.

## Rules and boundaries

New attempts require one to three distinct postings. All choices block duplicate attempts while pending. Once selected, only the final posting blocks. Existing history is retained without backfill. See [[Intake API]], [[Resource Permissions]] and [[Files API]]. No schema change. No changes to finance rules, interview scheduling, document progress or travel rules.

## Verification

PASS on 19 December 2026 · API typecheck, frontend build, API smoke, search smoke, catalogue smoke, development database SQL integrity and diff whitespace check. Vite reported a chunk size warning.

Browser walkthrough NOT RUN to acceptance. Local renderer startup failed and the connected browser could not open an isolated tab. Verify Home and all categories, lookup and registration paths, passport holds, choice reuse and conflicts, photo display on desktop and mobile, search dimensions, first-cell navigation, all tabs and role visibility, scheduling and travel, company linking, job creation, pricing, title creation, list and Home navigation and legacy bookmarks before closing.

## Evidence

[API smoke](<../../../api/scripts/api-smoke.ts>) · [Posting rules](<../../../api/src/lib/applicationRules.ts>) · [Photo selection](<../../../api/src/lib/profilePhoto.ts>) · [Workspace](<../../../web/src/pages/applications/ApplicationDetailPage.tsx>)
