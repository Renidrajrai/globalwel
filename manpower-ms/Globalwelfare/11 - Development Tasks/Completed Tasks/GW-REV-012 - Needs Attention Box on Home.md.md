# GW-REV-012 — "Needs Attention" Box on Home

**Status:** Completed
**Priority:** Medium
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Home

## 1. Problem (staff view)
Home shows counts and a chart. It does not tell staff what to do today. The SRS wants reminders for passports, documents and interviews.

## 2. Required changes
- Add a box at the top: "Needs your attention". Each line is a short sentence with a number and a link:
  - Applications waiting because there is no passport
  - Passports ending in the next 90 days
  - Documents ending soon or expired
  - Interviews today (only if the Interviews module exists)
  - Applications with no final job chosen yet
- One new API call that returns these counts. Use Kathmandu "today".
- Show "Nothing needs attention today" when all are zero.
- Hide money-related lines from Staff (CEO only).

## 3. Scope restrictions
Keep the existing summary cards and chart. Do not add notifications by email or SMS.

## 4. Done when
- Each line opens a list already filtered to those records.

## Completion Record

**Verification status** — Completed.

**Files changed** — finance.ts, HomePage.tsx and App.tsx. Also updated this note and Development History.

**Implementation summary** — Added five Home reminders with filtered lists and page controls. Counts and lists use the same Kathmandu date rules.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Live counts were not compared with staff records.
