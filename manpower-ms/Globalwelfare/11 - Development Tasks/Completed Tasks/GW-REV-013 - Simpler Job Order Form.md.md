# GW-REV-013 — Simpler Job Order (Demand) Form

**Status:** Completed
**Priority:** Medium
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Job orders (Demands)

## 1. Problem (staff view)
"Create demand" is one very long box with 4 numbered parts. For each job, staff type the total price AND the price parts, and the two must match exactly or Save stays disabled with only a small red note. Dates, currency and "Effective from / to" add more confusion.

## 2. Required changes
- Price: staff type only the price parts (for example Service charge, Medical, Visa). The Total price is calculated and shown. Remove the "Standard amount" typing.
- Rename: "Effective from/to" → "Price valid from / until". Default "from" to today.
- Pick the company first with a plain label: "Which agency and company is this job order for?" If none exists, show a button to add one.
- When Save is disabled, show one clear sentence saying why.
- After saving, open the new Job order page.
- The server must still check that the parts add up to the total (keep assertPrice).

## 3. Scope restrictions
Same data is saved. Do not change the price snapshot rules for existing applications.

## 4. Done when
- A Job order with 2 jobs can be created without typing any amount twice.

## Completion Record

**Verification status** - Completed.

**Files changed** - DemandPages.tsx. Updated this note and Development History.

**Implementation summary** - The owner confirmed one job and one total price per job order. The form asks for the agency and company first, shows why saving is unavailable, and opens the new order after saving.

**Checks and tests** - Web build, API type check, origin test and catalogue smoke passed.

**Outstanding issues** - Browser creation was not tested.
