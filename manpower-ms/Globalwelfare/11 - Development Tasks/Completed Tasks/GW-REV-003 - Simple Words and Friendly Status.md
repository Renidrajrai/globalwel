# GW-REV-003 — Simple Words and Friendly Status Names

**Status:** Completed
**Priority:** High
**Difficulty:** Easy
**Created:** 8 December 2026
**Module:** All screens (text only)

## 1. Problem (staff view)
Screens use office or technical English: Demand, Posting, Preference, Settlement, Installment, Commission, Deployment. Status badges show raw codes like STOPPED_PENDING_SETTLEMENT and ON_HOLD. For a Nepali staff member this is hard to understand.

## 2. Required changes
Change what the user SEES only. Do not rename database fields, API paths, or code names.

Word list (screen text):
- Demand → Job order
- Job posting → Job
- Preferences → Jobs the person wants
- Selected posting → Final job
- Agency-company link → Agency works with company
- Overseas agency → Foreign agency
- Referral partner → Agent (Nepal)
- Intake → Register applicant
- Candidate / Applicant → always "Applicant"
- Price version → Price
- Standard amount → Total price
- Settlement → Refund calculation
- Installment → Payment part
- Commission → Agent payment
- Deployment → Travel
- Audit log → Activity record
- Source: DIRECT → Came by themselves; REFERRED → Came through an agent

Status names (add one shared helper used by StatusBadge, dropdowns, and the Home chart):
- ACTIVE → In progress
- ON_HOLD → Waiting
- STOPPED_PENDING_SETTLEMENT → Stopped, money still to settle
- CLOSED_SUCCESSFULLY → Completed, person has travelled
- CLOSED_UNSUCCESSFULLY → Closed, not successful
- PENDING → Not done yet; VERIFIED → Checked; REJECTED → Not accepted

Also:
- Replace long help text with one short sentence.
- Make server error messages say what to do ("Please choose a country" instead of "Invalid or missing related record.").

## 3. Scope restrictions
No layout change. No API change. If the Interviews page has its own labels, use the same list.

## 4. Done when
- No raw code like ON_HOLD or STOPPED_PENDING_SETTLEMENT is visible anywhere.
- Every word in the list above is replaced on every screen.
- Type check and build pass.

## Completion Record

**Verification status** - Completed.

**Files changed** - labels.ts, shared UI, page labels and routeKit.ts. Updated this note and Development History.

**Implementation summary** - Added a shared helper for staff-facing status and source names. Used it in badges, choices and the Home chart. Updated navigation, forms and screen text to use the agreed wording.

**Checks and tests** - Web build, API type check, origin test and live API smoke passed.

**Outstanding issues** - A full screen-by-screen browser walkthrough was not run.
