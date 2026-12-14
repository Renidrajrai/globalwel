# GW-INT-002 — Interview Page Polish

**Status:** Ready for implementation  
**Priority:** Small  
**Created:** 7 December 2026  
**Module:** Interviews  
**Related task:** [[GW-INT-001 - Interview Scheduling]]

## 1. Purpose

Make a few small usability improvements to the existing Interview section before considering the module complete for now.

This task is a follow-up to GW-INT-001. It is not a redesign of the Interview module. Preserve the existing scheduling workflow, calendar layout, interview types, and working functionality.

## 2. Required Changes

### 2.1 Demand selection — hover and selected state

On the Schedule Interview page, the list of available Demands should remain visible.

Improve how the Demand list items respond to user interaction:

- When the mouse hovers over a Demand, apply a subtle background highlight.
    
- When a Demand is clicked and selected, keep it visually highlighted.
    
- Make the selected Demand visually distinguishable from the other Demands.
    
- Use a subtle transition so the highlight feels smooth.
    
- Keep the existing layout and colour scheme consistent with the rest of the application.
    
- Provide an appropriate keyboard-focus state as well.
    

Do not replace the Demand list or change the Demand selection workflow.

### 2.2 Add a Back to Interviews button

The dedicated Schedule Interview page currently does not provide an obvious way to return to the main Interviews page.

Add a **Back to Interviews** button near the top of the scheduling page.

Expected behaviour:

- Clicking it returns the user to the main Interviews calendar/list.
    
- Use the existing application navigation and routing.
    
- Keep the button visually consistent with the current page.
    
- Do not require the user to click the main navigation menu to return.
    

### 2.3 Improve the Interview Details dialog

When a user clicks an interview/candidate entry in the main Interviews page, the Interview Details dialog appears.

Make this dialog moderately wider and more comfortable to use.

Preserve its existing information and controls, including:

- Candidate information
    
- Interview date and time
    
- Applicant selection/outcome
    
- Interview status
    
- Notes
    
- Save changes
    
- Cancel
    

Do not remove or rename existing interview outcomes.

The dialog must remain responsive and usable on smaller screens.

#### Add a View Application button

Add a **View Application** button next to Save Changes.

Expected behaviour:

- Clicking it opens the specific Application associated with the selected interview.
    
- It must open the application's detail/workspace page, not the general Applications list.
    
- It must not open only the Candidate profile.
    
- Use the actual application ID associated with the interview.
    
- Reuse the existing application detail route and navigation conventions.
    
- The button must not accidentally submit or save the Interview Details form.
    

If the current interview data does not contain the required application ID, inspect the existing API response and add only the necessary data.

### 2.4 Fix the Today calendar button

The Today button on the main Interviews calendar does not reliably take the user to today's date and its interview list.

Correct its behaviour.

When the user clicks Today:

1. The calendar should navigate to the current month.
    
2. Today's date should become the selected date.
    
3. The selected-day interview list should show interviews scheduled for today.
    
4. The calendar and selected-day panel should stay in sync.
    

Important:

- Calculate today's date dynamically. Do not hardcode 7 December or any other date.
    
- Use `Asia/Kathmandu` as the application's interview timezone.
    
- Ensure the behaviour works when the calendar is currently displaying another month or year.
    
- If there are no interviews today, show the existing appropriate empty state.
    

## 3. Scope Restrictions

This is a minor UI and usability improvement task.

Do not:

- Redesign the Interviews calendar.
    
- Rebuild the Schedule Interview page.
    
- Change the Demand-first scheduling workflow.
    
- Change the applicant selection or bulk scheduling logic.
    
- Change interview types or outcome values.
    
- Change unrelated pages or modules.
    
- Introduce unnecessary database migrations.
    
- Reset or seed the database.
    
- Add new dependencies for simple UI behaviour.
    
- Replace existing components when a small targeted change is sufficient.
    

Preserve existing uncommitted and untracked work.

## 4. Acceptance Criteria

- Demand items have a subtle hover highlight.
    
- The selected Demand remains visually highlighted.
    
- The Schedule Interview page has a working Back to Interviews button.
    
- Interview Details dialog is more spacious and responsive.
    
- View Application opens the correct application's detail page.
    
- View Application does not submit the edit form.
    
- Today navigates to the actual current date.
    
- Today's interview list updates correctly.
    
- Kathmandu timezone behaviour is preserved.
    
- Existing scheduling, editing, and calendar functionality still works.
    
- Relevant type checks and tests pass.
    
- Browser verification is completed where the environment allows it.
    

## 5. Implementation Notes

Inspect the current implementation before editing. Reuse existing routes, components, styles, API responses, and navigation patterns wherever possible.

The original GW-INT-001 specifications remain the reference for the existing interview workflow. This task only adds the small improvements listed above.

## 6. Completion Record

**Verification status** — Implemented locally on 7 December 2026. Live database acceptance is pending.

**Files changed**

- [InterviewsPage.tsx](<../../../web/src/pages/InterviewsPage.tsx>)
- This completion record, [[Interviews and Calendar]], and [[Development History]]

**Implementation summary**

- Kept the current page of Demand results visible with hover, keyboard focus and persistent selected styling. Selecting a different visible Demand uses the existing selection and applicant-reset logic. Change Demand reopens search and pagination.
- Added Back to Interviews to the scheduling header using the existing return action.
- Widened Interview Details to 36 rem on desktop with a responsive width and wrapping actions. View Application uses the calendar response's `applicationId` and opens `/applications/:id` without submitting the form.
- Today calculates the current Kathmandu date at click time and uses the existing calendar date selection path to synchronize the month, selected day and list.

**Checks and tests**

- Passed `npm run build` in `web`, `npm run typecheck` and `npm run test:origin` in `api`, and `git diff --check` for the changed implementation and tracked notes. Vite reported its bundle size warning.

**Browser verification**

- Headless Chrome verified Demand hover, keyboard focus, persistent selection, and Back to Interviews.
- Verified the Details dialog at desktop and 320 px widths. View Application opened the exact fixture application, with its application ID distinct from the candidate and interview IDs. The browser issued no PATCH for navigation.
- With the browser timezone set to Los Angeles, verified Today from December to 1 January at midnight in Kathmandu. The selected day listed the interview at Nepal midnight and excluded the interview one second earlier. Also verified the empty state.
- With fixture API responses, verified automatic posting lookup, two-application scheduling, the calendar refresh after scheduling, and saving an interview through the existing PATCH.

**Outstanding issues**

- PostgreSQL did not respond on the configured local port. The database-backed `npm run test:api` and live scheduling and edit persistence remain pending. Browser checks used temporary fixtures.
