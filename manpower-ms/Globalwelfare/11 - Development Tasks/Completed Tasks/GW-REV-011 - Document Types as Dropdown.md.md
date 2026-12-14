# GW-REV-011 — Document Types as Dropdown

**Status:** Completed
**Priority:** Medium
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Application documents

## 1. Problem (staff view)
"Upload document" asks staff to type the document type and a version number. People will write "PCC", "Police", "police report", "Police Report" in different ways, and the system treats them as different documents. Version numbers can be wrong.

## 2. Required changes
- Make "Document type" a dropdown: Passport, Police report, Medical report, Photo, Education certificate, Experience letter, Employment contract, Visa, Work permit, Other (then a text box).
- Show Issue date and Valid until date only for documents that have them (Passport, Police report, Medical report, Visa, Work permit).
- Set the version number automatically (next number for that type). Remove the box.
- Do not invent a standard validity period (SRS rule). Staff enter the date shown on the paper.
- Show a clear tag on the list: "Valid", "Ends soon", "Expired" from the Valid until date.

## 3. Scope restrictions
Old documents with free-text types must still display. No database reset.

## 4. Done when
- New documents always use a standard type and automatic version.
- Expired and ending-soon documents are easy to see.

## Completion Record

**Verification status** — Completed.

**Files changed** — ops.tsx. Also updated this note and Development History.

**Implementation summary** — Added document choices, Other, date fields for dated types, and expiry tags. Reused automatic version numbers. Ends soon means within 30 days.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Live upload was not tested.
