# GW-REV-007 — Show Names, Not #Numbers

**Status:** Completed
**Priority:** Medium
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Finance, Applications, Activity record

## 1. Problem (staff view)
Lists show numbers staff cannot understand: "Application #12", "Template #3", "Partner #5", "Category #7", "Settlement #2", "Price version #4", and in the Activity record "Actor #1".

## 2. Required changes
- Application → show the application code and the person's name.
- Template / Partner / Category / Settlement → show their names.
- Activity record → show the staff member's name.
- Application page "Price version" → show the job name and price.
- Add the needed related data to the existing API responses (include the name). Do not add new endpoints if an include is enough.
- Where a name is missing, show "—", never a raw number.

## 3. Scope restrictions
Keep numbers in URLs. Do not change database tables.

## 4. Done when
- No list shows #number for a thing that has a name or code.

## Completion Record

**Verification status** — Completed.

**Files changed** — resources.ts, ops.tsx and api-smoke.ts. Also updated this note and Development History.

**Implementation summary** — Finance lists now show names and application codes. The activity record shows the staff name.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — The application now shows the job name and saved base price. Live API smoke checked the affected list routes. The browser display was not tested.
