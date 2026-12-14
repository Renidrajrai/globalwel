# GW-REV-008 — Find Existing Applicant by Name, Phone or Code

**Status:** Completed
**Priority:** High
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Register applicant (Intake), Applicants

## 1. Problem (staff view)
In Register applicant, if the passport lookup finds nothing, the page offers "Existing applicant → Applicant ID". Staff do not know this number. Also, from an Applicant's page there is no way to start a new application for them. Staff must go back to Intake and do the passport lookup again.

## 2. Required changes
- Replace "Applicant ID" with a search box: type name, phone, or applicant code. Show a short list (name, code, phone). Click one to continue.
- Reuse the existing candidate search (candidateSearchWhere) instead of making a new one.
- On the Applicant detail page, add a button "New application for this person". It opens Register applicant at the passport step with the person already chosen (use an address value such as ?candidateId=).
- Keep the passport lookup as the first and main way.

## 3. Scope restrictions
Do not change how new applicants and passports are saved. Do not show full passport numbers to Staff in the search list.

## 4. Done when
- Staff can pick an existing person without knowing any ID.
- "New application" from the Applicant page works and does not create a duplicate person.

## Completion Record

**Verification status** — Completed.

**Files changed** — resources.ts, ops.tsx and IntakePage.tsx. Also updated this note and Development History.

**Implementation summary** — Staff can search for an existing person or open registration from that person's page.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Live registration was not tested.
