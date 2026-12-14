# GW-REV-002 — Fix Left Menu and Dead Links

**Status:** Completed
**Priority:** High
**Difficulty:** Easy
**Created:** 8 December 2026
**Module:** Navigation

## 1. Problem (staff view)
- "Register applicant" (Intake) is the most used job, but it is not in the left menu. Staff must go to Home and find a button.
- The menu order does not follow the work: Agencies, Companies, Demands, Applicants, Applications, Finance.
- Some links go nowhere useful. The old /countries link sends staff to /demands?manageCountries=1, but the Demands page does not read that value. Nothing opens.
- "Manage Countries" is hidden inside the Agencies page.

## 2. Required changes
- Add "Register applicant" to the menu in modules.ts (path /intake). Put it first, after Home.
- Reorder the menu to follow the work: Register applicant, Applicants, Applications, Interviews (if it exists), Job orders (Demands), Companies, Agencies, Finance, then CEO-only: Users, Activity record.
- Make the Demands page open the Manage Countries panel when manageCountries=1 is in the address, or change the redirect to the page where Manage Countries really is.
- Add a visible "Manage Countries" button on the Job orders page too.
- Each menu item keeps its short description on Home.

## 3. Scope restrictions
Do not change page content. Do not remove any route. Keep the CEO-only pages CEO-only.

## 4. Done when
- A new staff member can start registering an applicant from the left menu in one click.
- No menu link or redirect opens a blank or wrong screen.

## Completion Record

**Verification status** - Completed.

**Files changed** - modules.ts, App.tsx, BusinessPages.tsx and DemandPages.tsx. Updated this note and Development History.

**Implementation summary** - Put Register applicant first, reordered the work links, kept Job titles beside Job orders, and directed both Countries links to the existing panel.

**Checks and tests** - Web build, API type check and origin test passed. Checked route targets in source.

**Outstanding issues** - Staff and CEO browser walkthroughs were not run.
