# GW-REV-015 — "What To Do Next" Box on Application Page

**Status:** Completed
**Priority:** High
**Difficulty:** Medium-Hard
**Created:** 8 December 2026
**Module:** Applications

## 1. Problem (staff view)
The Application page has up to 9 tabs and no guide. The real order of work is hidden: choose final job → price is set → payment plan → receive money → documents → interview → send to company → travel. A new staff member does not know the next step, and some buttons only work after earlier steps (for example, no price means no payment plan).

## 2. Required changes
- Add a box at the top of the Application page: "Next step". It shows ONE main next action and a button that goes to the right tab or opens the right form.
- Suggested order (use data already on the page):
  1. No passport → "Add the passport"
  2. No final job → "Choose the final job"
  3. No payment plan → "Create the payment plan"
  4. Documents missing or expired → "Add or renew documents"
  5. No interview done → "Schedule the interview"
  6. Not sent to company → "Mark as sent to company"
  7. Not travelled → "Add travel details"
  8. Otherwise → "Everything is done"
- Also show a small checklist of these steps with ticks.
- Keep every existing tab and button.
- Replace the large "Change status" button with a smaller "More actions" menu (see GW-REV-016).

## 3. Scope restrictions
The box only guides. It must not change data by itself.

## 4. Done when
- A new staff member can finish an application only by following the box.

## Completion Record

**Verification status** - Completed.

**Files changed** - ops.tsx, intake.ts and api-smoke.ts. Updated this note and Development History.

**Implementation summary** - The Next step checklist links to the existing workflows. Staff can choose a passport for an existing application. The server checks that the passport belongs to the applicant and records the change. Staff use More actions to change application status separately.

**Checks and tests** - Web build, API type check, origin test and live API smoke passed. The smoke test verified the saved passport and rejection of an invalid passport.

**Outstanding issues** - The end-to-end browser walkthrough was not run.
