# GW-REV-004 — Safer Forms (No Lost Data, NPR Default, Login Timeout)

**Status:** Completed
**Priority:** Medium
**Difficulty:** Easy
**Created:** 8 December 2026
**Module:** Forms / Login

## 1. Problems (staff view)
- On the big forms (for example Create demand), one click outside the box closes it and everything typed is lost.
- Staff must type the currency (NPR) in many forms. Easy to type it wrongly.
- After 30 minutes without activity the session ends, but screens only show red errors like "You are not signed in." There is no way back.

## 2. Required changes
- Big forms: clicking outside must NOT close the form if anything was typed. Ask first: "Close and lose what you typed?" Use a small in-page box, not window.confirm.
- Support the Esc key the same way.
- Currency: default to NPR and show it as a fixed label ("NPR") unless the job really uses another currency. Use a dropdown (NPR, USD, EUR, MYR, AED, QAR, SAR) where it must be changed.
- Login timeout: if the server says 401, send the person to the login page with the message "You were signed out. Please sign in again." After login, return them to the same page.
- Optional: warn at 25 minutes of no activity.

## 3. Scope restrictions
Do not change session length without asking. Do not change the security of the login.

## 4. Done when
- Accidental outside click no longer loses data.
- No staff member needs to type "NPR".
- Expired login always leads to the login page.

## Completion Record

**Verification status** — Completed.

**Files changed** — FormBackdrop.tsx, CurrencySelect.tsx, ui.tsx, BusinessPages.tsx, DemandPages.tsx, InterviewsPage.tsx, ops.tsx, PriceVersionModal.tsx, IntakePage.tsx, api.ts, AuthContext.tsx, RequireAuth.tsx and LoginPage.tsx. Also updated this note and Development History.

**Implementation summary** — Added a close warning for edited forms, currency controls and a return to the same page after session expiry.

**Checks and tests** — Web build, API type check and origin smoke test passed.

**Outstanding issues** — Live session expiry and browser interaction were not tested.
