# GW-REV-009 — Search Applications by Person Name

**Status:** Completed
**Priority:** High
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Applications

## 1. Problem (staff view)
The Applications page says "Search application code". Staff remember the person's name, not the code. The Home search can do names, but the Applications page cannot. The "Source" filter also only filters the first 200 records on the screen, so it can miss records.

## 2. Required changes
- Applications page search must find by: application code, applicant name, phone, and company name. Reuse the logic behind Home search (/analytics/applications).
- Move the Source filter to the server so it works on all records, with proper page numbers.
- Show the person's name first and the code second in each row.
- Keep the placeholder text simple: "Search by name, phone or code".

## 3. Scope restrictions
Do not show full passport numbers in this list for Staff (see B-002).

## 4. Done when
- Typing part of a person's name finds their applications.
- Page numbers and totals are correct with filters on.

## Completion Record

**Verification status** — Completed.

**Files changed** — applicationSearch.ts, finance.ts, resources.ts and ops.tsx. Also updated this note and Development History.

**Implementation summary** — Applications now use server search and paging with source and status filters. Rows show the person's name first.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Large live result sets were not tested.
