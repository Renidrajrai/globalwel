# Interviews and Calendar

**Verified implementation.** `/interviews` opens InterviewsPage. The component requests interviews for a six-week Monday-first grid. Nepal-local midnights define the inclusive start and exclusive end. It fetches successive pages of up to 200 rows, groups results by Kathmandu date and filters the visible list when a day is clicked. A tinted cell and count badge mark scheduled rows. Search also affects those counts.

Each ApplicationInterview belongs to an application and may reference a posting. Demand and company context come through that posting. The single-application creation route checks that a supplied posting is a recorded preference. The update route accepts schedule, completion time, result and notes. It records timeline changes and checks for a concurrent update. The calendar maps a completed round without a final outcome to awaiting decision. Recording an interview result and selecting the application's final posting are separate operations.

**Partially implemented.** ScheduleDialog first requests postings, then applicants for the chosen posting, then submits selected application IDs. The current intake router has no GET `/interview-postings`, GET `/interview-postings/:id/applicants`, or POST `/interviews/bulk`. These calls fall through to 404 on this backend. The existing interview-options lookup and single-application POST are distinct contracts. UpdateInterviewDialog uses the registered PATCH and reloads after saving.

**Evidence.** The API smoke script exercises single-round creation, date listing, option lookup and updates. Passing browser interaction and bulk scheduling were not established. See [[Intake API]] and [[Development History]].

## Source references

[InterviewsPage.tsx](<../../web/src/pages/InterviewsPage.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
