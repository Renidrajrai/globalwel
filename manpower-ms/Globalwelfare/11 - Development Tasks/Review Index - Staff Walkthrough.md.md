# Staff Walkthrough Review — Index

**Created:** 8 December 2026
**Reviewed by:** Claude (viewed the app as a staff member with no coding knowledge, simple English needed)

## What was reviewed
Login, Home, Register applicant (Intake), Applicants, Applications, Agencies, Companies, Demands, Finance, Users, Audit log, and the database rules. The Interviews page was not visible in the GitHub sync, so it was not reviewed.

## Order of work (easy to hard)
| No. | Task | Difficulty | Priority |
|---|---|---|---|
| 001 | Remove database password from repo | Easy | Urgent |
| 002 | Fix the left menu and dead links | Easy | High |
| 003 | Simple words and friendly status names | Easy | High |
| 004 | Safer forms (no lost data, NPR default, login timeout) | Easy | Medium |
| 005 | Live database and API check | Medium | High |
| 006 | Date and time pickers | Medium | High |
| 007 | Show names, not #numbers | Medium | Medium |
| 008 | Find existing applicant by name or phone | Medium | High |
| 009 | Search applications by person name | Medium | High |
| 010 | Add a Job Titles page | Medium | High |
| 011 | Document types as a dropdown | Medium | Medium |
| 012 | "Needs attention" box on Home | Medium | Medium |
| 013 | Simpler Demand (job order) form | Medium | Medium |
| 014 | Simpler Finance screen | Medium | Medium |
| 015 | "What to do next" box on Application page | Medium-Hard | High |
| 016 | Rules for closing an application | Hard | High |

## Blocked (needs the owner to decide)
- B-001 Recording money before a payment plan exists
- B-002 Passport numbers visible to Staff
- B-003 Nepali language and Nepali (BS) dates

## Rules for every task
- Use very simple English. Short sentences. No technical words on screen.
- Change only what the task says. Keep working features working.
- No database reset, no seed, no new dependencies for simple things.
- Preserve existing uncommitted and untracked work.
- Run type checks and tests after each task. Write a Completion Record in the same style as GW-INT-002.