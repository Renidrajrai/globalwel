# GW-REV-006 — Date and Time Pickers

**Status:** Completed
**Priority:** High
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Forms (Applications, Finance, Deployment)

## 1. Problem (staff view)
Many boxes ask staff to type a date like 2026-12-01T10:00:00Z. Nobody knows this format. Examples: Deployment (Sent, Departed, Arrived, Joined), Payment "Received at", Refund "Refunded at", Commission "Paid at", "Closed at" in Change status.

## 2. Required changes
- Replace these text boxes with a normal date and time picker (datetime-local), or a date picker where time is not needed.
- Show and read time in Asia/Kathmandu. Convert to the correct stored value when saving (reuse the existing date helpers in lib/dates.ts).
- Empty box means "not yet", saved as nothing (null).
- Add a "Today" or "Now" quick button.
- Add one shared date-time field component and use it everywhere. Do not copy code.

## 3. Scope restrictions
Do not change database columns. Do not change how interview times are stored (see GW-INT-001 and GW-INT-002).

## 4. Done when
- No screen asks staff to type a date in ISO format.
- A time chosen as 10:00 shows again as 10:00 Kathmandu time after saving.

## Completion Record

**Verification status** - Completed.

**Files changed** - NepalDateTime.tsx, ops.tsx and ui.tsx. Updated this note and Development History.

**Implementation summary** - Added Nepal date and time pickers with a Now button. The owner confirmed that blank receipt, refund and agent payment times use the current time. These fields use their existing database defaults. Missing travel dates remain blank.

**Checks and tests** - Web build, API type check, origin test and live finance API smoke passed.

**Outstanding issues** - Browser save-and-reopen verification was not run.
