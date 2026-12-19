# B-002 — Passport Numbers Visible To Staff

**Status:** Fixed locally 18 December 2026 (owner asked that Home search not return full passport numbers to Staff)
**Priority:** Medium
**Difficulty:** Easy
**Created:** 8 December 2026
**Module:** Privacy

## Problem
The Home search (/analytics/applications) shows the full passport number to Staff. The Applicant passport tab hides it from Staff and only shows it to the CEO. The SRS says lookups should show only name and code.

## Question for the owner
Do Staff need to see the full passport number? 
- If no: show only the last 3 characters to Staff.
- If yes: allow it, and record each time it is viewed in the Activity record.

## Next step
Owner answers. Then make both places match.

## Resolution
`GET /api/analytics/search` now returns `•••` plus the last three characters to Staff and the full number to the CEO (`maskPassport` in `api/src/lib/passport.ts`). Staff can still search by a full passport number through the lookup hash. Covered by `npm run test:api`. Viewing is not separately logged.
