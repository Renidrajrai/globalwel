# GW-REV-016 — Rules For Closing An Application

**Status:** Blocked
**Priority:** High
**Difficulty:** Hard
**Created:** 8 December 2026
**Module:** Applications / Safety
**Related:** SRS v0.2 section 2.2 and 2.3

## 1. Problem
"Change status" lets ANY staff member set CLOSED_SUCCESSFULLY or CLOSED_UNSUCCESSFULLY with a free date. The same can be done through the generic /resource/applications PATCH route. The SRS says an application must never be closed just because someone chooses to. Staff can also close an application that still has unpaid money, an open refund, or no travel record.

## 2. Required changes

Phase A (quick, do first)
- Only CEO can set a closed status. Staff can only set: In progress, Waiting, Stopped.
- Block the same change on the generic /resource/applications route (remove status and closedAt from its allowed update fields).
- A reason is required for every status change (already in the form; make the server enforce it).
- The server sets the closed date itself. Remove the "Closed at" box.

Phase B (checklist)
- Before "Completed" is allowed, the server checks and returns a clear list of what is missing, using data that exists now:
  - Travel record has a "departed Nepal" date (and "joined company" if the owner confirms, see SRS open question).
  - No payment part is still unpaid unless the CEO approved it with a reason.
  - No refund is still open.
- Show the missing items in simple words in a box ("Cannot complete yet: travel date is missing").
- Before "Closed, not successful": the Refund calculation must be approved and the refund paid, or the CEO notes that no refund is due.
- Write every attempt and result to the Activity record.
- Run the check inside one database transaction. The CEO has no way to skip the checks.

Phase C (ask the owner first)
- The SRS also needs a signed contract record and workflow tasks. These do not exist in the app yet. Write down what is missing and ask the owner before building them.

## 3. Scope restrictions
Do not change the existing status values. Do not close or change any existing application automatically.

## 4. Done when
- Staff cannot close an application at all.
- The CEO cannot close one that fails the checks, and sees why in plain words.
- Tests try to close too early, and each attempt is rejected.

## Completion Record

**Verification status** — Blocked.

**Files changed** — intake.ts, resources.ts, ops.tsx, api-smoke.ts and the task notes.

**Implementation summary** — The CEO can close applications through the status form. The server checks travel, unpaid parts and refunds, records the close date and logs the attempt and result. The general application route rejects direct status and close-date edits.

**Checks and tests** — Web build, API type check, origin test and live API smoke passed. Tests covered staff denial, missing reason, missing travel, direct edits, partial refund and closure after the final refund.

**Outstanding issues** — Confirm whether joining the company is required. The signed contract record and workflow tasks need owner approval. No browser walkthrough was run.
