# GW-INT-001B — Interview Scheduling Page UI

**Related task:** [[GW-INT-001 - Interview Scheduling]]  
**Business workflow:** [[GW-INT-001A - Business Workflow]]

## 1. Purpose

Replace the small Schedule Interview modal with a dedicated scheduling page.

The current dialog uses a small area and is not suitable for selecting and reviewing many applicants.

The new page should provide enough space for:

- Demand search.
    
- Selected Demand information.
    
- Applicant table.
    
- Multiple applicant selection.
    
- Interview details.
    
- Final review and confirmation.
    

It should be straightforward for staff to use during everyday office work.

## 2. Navigation

Maintain the existing Interviews page as the calendar and interview-management page.

Add a separate scheduling route, proposed as:

`/interviews/schedule`

The exact route must follow the existing router conventions.

### Entry points

1. Clicking Schedule Interview opens the dedicated scheduling page.
    
2. Clicking a calendar date opens the scheduling page with that date preselected.
    
3. The scheduling page has a clear Back to Interviews action.
    
4. Returning to Interviews should refresh the calendar after a successful save.
    

If a calendar date was selected before navigation, preserve it as the initial scheduling date.

Do not make the user select the date again unnecessarily.

## 3. Page layout

Use a full-width page under the existing AppShell.

Suggested structure:

```
--------------------------------------------------
Schedule Interviews                 Back to Interviews
--------------------------------------------------

1. SELECT DEMAND

[ Search Demand by reference, company, agency or job ]

[ Demand results ]

--------------------------------------------------
SELECTED DEMAND

Demand Reference
Company                       Agency
Associated Job

--------------------------------------------------
2. SELECT APPLICANTS

Search applicants             12 applicants / 4 selected

[ ] Select all visible

--------------------------------------------------
| Select | Applicant | Candidate | Application |
| Phone  | Status    | Passport  | Interviews  |
--------------------------------------------------
|        Applicant rows                    |
--------------------------------------------------

--------------------------------------------------
3. INTERVIEW DETAILS

Date and time                  Interview type
Notes

--------------------------------------------------
4. REVIEW AND SCHEDULE

Demand summary
Selected applicant count
Date and time
Interview type

                         Schedule Interviews
--------------------------------------------------
```

This is a conceptual layout. Follow the existing design system and component structure rather than copying the text diagram literally.

## 4. Demand search

The initial page state should show the Demand search area.

The search field should support:

- Demand reference.
    
- External reference.
    
- Company name.
    
- Agency name.
    
- Job title.
    

Search should use real database data.

Display search results in a readable list or table.

Each result should provide enough information for staff to identify the correct Demand:

- Demand reference.
    
- Company.
    
- Agency.
    
- Job title.
    
- Applicant count, where accurately available.
    

Do not use dummy data.

Do not automatically select the first search result.

When staff selects a Demand:

- Display the Demand summary prominently.
    
- Retrieve its Job Posting.
    
- Automatically resolve the single expected posting.
    
- Continue to applicant selection.
    

If the Demand has no posting, display a helpful error.

If it has multiple postings, display the data-integrity warning defined in [[GW-INT-001A - Business Workflow]].

Do not display an independent Job Posting search field.

## 5. Applicant selection area

After a valid Demand and its single Job Posting are loaded, display the applicant selection section.

The table should use the available page width.

Recommended columns:

|Column|Information|
|---|---|
|Select|Individual checkbox|
|Applicant|First name and last name|
|Candidate code|Candidate identifier|
|Application code|Application identifier|
|Phone|Contact number|
|Status|Existing Application status|
|Passport|On file / Missing|
|Interviews|Previous interview count|

Avoid excessive columns or unnecessary personal data.

A document-status summary can be added only if it can be accurately derived from existing data and remains compact.

Do not display passport numbers or document images.

## 6. Applicant search and filtering

Provide one search input above the table.

Search fields:

- Candidate first name.
    
- Candidate last name.
    
- Candidate code.
    
- Application code.
    
- Phone number.
    

Only search Applications associated with the currently selected posting.

Do not search the entire Candidate database.

For larger lists, use database-level filtering and pagination.

Do not run a large unbounded query and assume the number of records will always remain small.

## 7. Select All behaviour

Provide a checkbox above the applicant rows.

Expected behaviour:

- Select All selects the applicants currently visible after filtering.
    
- Clearing Select All clears the currently visible selections.
    
- Individual selection remains possible.
    
- The checkbox shows an indeterminate state when some visible applicants are selected.
    
- Show an accurate total selected count.
    
- Avoid duplicate Application IDs.
    

Search filtering should not accidentally discard selections from the same Demand.

The current selected Applications must be cleared when the selected Demand changes.

Selection must always remain restricted to the selected Demand's Job Posting.

## 8. Passport and document indication

Show passport availability as an informational status.

Examples:

- Passport on file.
    
- Passport missing.
    

An applicant without a passport must still be selectable.

An Application with an `ON_HOLD` status caused by a missing passport must not be automatically excluded.

Do not introduce a disabled checkbox, warning gate or mandatory-document condition.

If other document information is displayed, it must reflect actual recorded information. Do not label documents "complete" without an approved checklist.

## 9. Interview details

Keep these fields:

### Date and time

Use a `datetime-local` control or existing equivalent.

Default to the date selected from the calendar when provided.

Use Kathmandu local time (`Asia/Kathmandu`).

### Interview type

Preserve:

- Employer interview.
    
- Technical interview.
    
- Final interview.
    

Do not replace these with a different terminology or status model.

### Notes

Optional text field.

Maximum 1000 characters.

Use the existing backend validation limit.

## 10. Scheduling summary

Before submission, show:

- Selected Demand.
    
- Company.
    
- Agency.
    
- Job title.
    
- Number of selected Applications.
    
- Applicant names or a compact selected-applicant summary.
    
- Interview date.
    
- Interview time.
    
- Interview type.
    
- Notes, when entered.
    

The Schedule Interviews action must remain disabled when:

- No Demand is selected.
    
- No valid single Job Posting is resolved.
    
- No applicants are selected.
    
- Date and time are missing.
    
- A request is already processing.
    

After the user submits, prevent repeated clicks.

## 11. Successful scheduling behaviour

After the bulk request succeeds:

1. Show a success message with the scheduled applicant count.
    
2. Navigate back to the Interviews page.
    
3. Refresh the calendar and interview list.
    
4. Show the interview entries under the correct Nepal calendar date.
    
5. Reflect the correct interview count.
    
6. Clear the previous selection state.
    

Do not claim success before the backend confirms the operation.

## 12. Empty and error states

Provide separate states for:

- No Demand search results.
    
- Demand found but no associated posting.
    
- Multiple postings attached to a Demand.
    
- Posting with no Applications.
    
- Applicant search with no matches.
    
- API loading.
    
- API error.
    
- Bulk scheduling failure.
    

Use clear messages and provide retry or navigation actions where appropriate.

## 13. Preserve the existing visual design

Use the established Global Welfare design system.

Preserve:

- Barley-white page background.
    
- Matcha green primary actions.
    
- White text on selected/primary buttons.
    
- Black/dark text on ordinary surfaces.
    
- Existing typography and spacing conventions.
    
- Existing shared form, table and feedback components.
    

Do not introduce a second design system.

Do not redesign the Interviews calendar as part of this scheduling-page task.

The main Interviews page should retain its existing visual style, date highlighting, interview outcome colours and month navigation.

## 14. Responsive behaviour

The desktop layout should give the applicant table comfortable width.

On smaller screens:

- Keep applicant identity readable.
    
- Avoid forcing the whole page into a narrow modal.
    
- Use responsive table behaviour consistent with existing application tables.
    
- Keep the scheduling action accessible.
    
- Do not let long notes or applicant names break the layout.
    

## 15. UI scope boundaries

Only modify the Interviews page, new scheduling page, required router registration and directly related shared components/API functions.

Do not redesign Demands, Applicants, Agencies or the application detail page.

Do not add decorative dashboard cards, unrelated metrics or unnecessary animations.