# GW-REV-010 — Add Job Titles Page

**Status:** Completed
**Priority:** High
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Job orders (Demands)

## 1. Problem (staff view)
When making a Job order, the "Job title" dropdown only lists titles already in the system. There is no page to add a new one (for example "Housekeeping" or "Waiter"). The database and API already support job titles, but no screen uses them. The SRS says a new job title must never need a developer.

## 2. Required changes
- Add a "Job titles" page (list, add, edit, make inactive) using the existing /resource/job-titles API.
- Link it from the Job orders page and from the left menu.
- In the Create job order form, add a small "+ Add new job title" link next to the dropdown. After saving, the new title is selected.
- Stop duplicates that differ only by capital letters or spaces ("cook", "Cook ").

## 3. Scope restrictions
Do not delete job titles that are already used. Only make them inactive.

## 4. Done when
- Staff can add a new title and use it in a Job order without leaving the form.

## Completion Record

**Verification status** — Completed.

**Files changed** — resources.ts, DemandPages.tsx, App.tsx and modules.ts. Also updated this note and Development History.

**Implementation summary** — Added job title management and inline creation in a job order. New titles are selected after saving. The API checks duplicate names under a table lock.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Live creation and concurrent requests were not tested.
