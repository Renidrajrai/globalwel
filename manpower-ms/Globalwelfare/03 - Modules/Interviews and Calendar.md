# Interviews and Calendar

**Verified implementation.** `/interviews` opens InterviewsPage. The component requests interviews for a six-week Monday-first grid. Nepal-local midnights define the inclusive start and exclusive end. It fetches successive pages of up to 200 rows, groups results by Kathmandu date and filters the visible list when a day is clicked. Today selects the current Kathmandu date and displays its month and interviews. A tinted cell and count badge mark scheduled rows. Search also affects those counts.

Each ApplicationInterview belongs to an application and may reference a posting. Demand and company context come through that posting. The single-application creation route checks that a supplied posting is a recorded preference. The update route accepts schedule, completion time, result and notes. It records timeline changes and checks for a concurrent update. The calendar maps a completed round without a final outcome to awaiting decision. Recording an interview result and selecting the application's final posting are separate operations.

**Scheduling and editing.** `/interviews/schedule` looks up Demands, resolves the selected Demand's single posting, loads its eligible applications and submits selected application IDs to `/api/intake/interviews/bulk`. The first application gets the chosen start time. Each subsequent interview starts 20 minutes later in submitted order. The selected Demand stays highlighted in the list and Back to Interviews returns to the calendar. The Details dialog uses the registered PATCH and reloads after saving. View Application opens `/applications/:id` using the interview's application ID.

**Evidence.** The API smoke script covers bulk and single-round creation, date listing, option lookup and updates. GW-INT-002 verified browser behavior against fixture API responses. Live database verification is pending. See [[Intake API]] and [[Development History]].

## Source references

[InterviewsPage.tsx](<../../web/src/pages/InterviewsPage.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)
