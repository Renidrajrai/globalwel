# GW-INT-001A — Interview Business Workflow

**Related task:** [[GW-INT-001 - Interview Scheduling]]  
**Module:** Interview Management  
**Source of truth:** Approved Global Welfare business rules

## 1. Purpose

The Interview Management module helps staff arrange and manage interviews for applicants who have applied for jobs represented by Global Welfare Demands.

The interview workflow should follow the existing recruitment structure.

Staff should not need to understand internal Job Posting IDs or manually connect an applicant to a Demand.

They should select a Demand and work with its associated applicants.

## 2. Main business entities

### Demand

A Demand represents a recruitment requirement received from an overseas agency/company relationship.

It contains the Demand reference, dates, status and business notes.

For Global Welfare's intended normal workflow:

**One Demand = One Job.**

Each Demand is expected to have one associated Job Posting.

### Job Posting

A Job Posting represents the actual job under a Demand.

It contains the job title, vacancies, salary, destination country and requirements.

The existing database connects Job Posting to Demand using `demandId`.

The Demand creation API currently requires exactly one posting, although the underlying Prisma relationship technically supports multiple.

### Candidate

A Candidate represents the person.

The Candidate record stores personal information and contact details, with separate passport and document records.

### Application

An Application represents the Candidate's application to a job.

An Application is the important record for interview scheduling.

The Application stores:

- Application code.
    
- Candidate ID.
    
- Application status.
    
- Passport reference where applicable.
    
- Selected Job Posting where applicable.
    
- Job Posting preferences.
    
- Other recruitment and financial relationships.
    

One Candidate can have more than one Application.

Do not treat Candidate ID and Application ID as interchangeable.

### Application Interview

An Application Interview represents an interview associated with an Application and its Job Posting.

An Application may have multiple interviews over time, such as technical, employer and final interviews.

The current `ApplicationInterview` model stores the interview type, date, completion date, result, notes and recording user.

## 3. Business relationship

The normal business flow is:

```
flowchart TD
    A[Agency and Company relationship]
    B[Demand]
    C[One Job Posting]
    D[Applications]
    E[Candidates]
    F[Interviews]

    A --> B
    B --> C
    C --> D
    D --> E
    D --> F
```

The database supports additional relationships such as multiple application preferences and a selected posting.

The interview process must use those existing relationships rather than creating another applicant-to-demand relationship.

## 4. Overall interview scheduling workflow

### Step 1 — Open Interviews

Staff opens the Interviews module.

The existing calendar displays scheduled interviews.

Staff can either click an existing calendar date or use the Schedule Interview action.

### Step 2 — Search Demand

Staff searches using information they understand:

- Demand reference.
    
- External Demand reference, when available.
    
- Company name.
    
- Agency name.
    
- Job title.
    

Search results should show enough information to distinguish similar Demands.

For example:

|Demand|Company|Agency|Job|
|---|---|---|---|
|DEM-001|ABC Company|ABC Agency|Welder|
|DEM-002|XYZ Company|XYZ Agency|Electrician|

These values are illustrative only.

### Step 3 — Select Demand

Once the correct Demand is selected, display:

- Demand reference.
    
- Company.
    
- Agency.
    
- Job title.
    
- Relevant Demand information.
    

The system retrieves its associated Job Posting.

The user must not have to search for the posting separately.

### Step 4 — Resolve the Job Posting

Expected normal case:

One selected Demand returns exactly one Job Posting.

Automatically use that posting.

If no Job Posting exists, show:

"This Demand does not have an associated job posting."

If more than one Job Posting exists, show a data-integrity warning.

Do not silently choose the first posting or show a second posting-selection workflow when the business rule says one Demand has one job.

### Step 5 — Retrieve applicants

Retrieve Applications associated with the selected Job Posting.

The qualifying relationships are:

1. An Application has an `ApplicationJobPreference` connecting it to the Job Posting.
    
2. An Application has the selected Job Posting through `selectedJobPostingId`.
    

An Application matching both conditions must still appear once.

An Application matching neither condition must not appear.

Do not retrieve every applicant belonging to the same agency or company.

### Step 6 — Review applicants

Staff reviews the applicant table.

The table should identify each Application separately.

It should provide useful information such as:

- Applicant name.
    
- Candidate code.
    
- Application code.
    
- Phone.
    
- Application status.
    
- Passport availability.
    
- Previous interview history.
    

Where actual document information is available, a simple document-status indication may also be displayed.

Do not expose passport numbers, private document contents or document images in this table.

### Step 7 — Select applicants

Staff can select one or multiple applications.

Select All should apply to the currently visible, filtered applicants.

The page must clearly show the selected count.

Selections must be cleared when switching to a different Demand.

### Step 8 — Enter interview details

Staff enters a shared interview date and time for the selected Applications.

The interview types are:

- Employer interview.
    
- Technical interview.
    
- Final interview.
    

Notes are optional.

The system schedules one ApplicationInterview record for every selected Application.

### Step 9 — Review and confirm

Before submission, display:

- Demand reference.
    
- Company and agency.
    
- Job title.
    
- Selected applicant count.
    
- Selected applicants.
    
- Interview date and time.
    
- Interview type.
    
- Notes.
    

Staff confirms the scheduling operation.

### Step 10 — Save and return

After successful scheduling:

- All interviews are saved.
    
- Corresponding application timeline events are created.
    
- The Interviews page refreshes.
    
- The correct calendar date is highlighted.
    
- Interview counts are refreshed.
    
- Staff receives a clear success message.
    

## 5. Important document eligibility rules

An applicant does not need to have all documents ready before an interview can be scheduled.

**Missing passport is not an interview scheduling blocker.**

The existing application creation logic can create an Application with:

- `status = ON_HOLD`
    
- `holdReason = No passport on file`
    

Those Applications must still be available for interview selection.

The purpose of the interview is to progress the recruitment process. Document completion can happen alongside or after interview activities, according to the actual business workflow.

Do not add new mandatory document requirements in Interview Management.

### Document information

The page may show whether a passport is on file.

Other document information can be displayed only where the existing records support it.

Do not infer that a candidate's documents are complete merely because some documents exist.

Do not introduce a new document-completeness calculation without an approved required-document checklist.

Document status is informational only in this task.

## 6. Interview stages

The currently supported interview types should remain:

|Interview type|Meaning|
|---|---|
|Employer interview|Interview with or for the overseas employer|
|Technical interview|Interview assessing job-related technical ability|
|Final interview|Final interview stage before a decision|

An Application can have more than one interview over time.

Scheduling a new interview must not automatically change the Application status or mark the applicant as selected.

Interview scheduling and interview outcome are separate actions.

## 7. Kathmandu time rule

All staff-facing interview dates and times use Nepal local time.

Timezone: `Asia/Kathmandu`  
Offset: UTC+05:45.

The backend stores the correct UTC instant.

The UI displays the corresponding Nepal time.

Never apply the UTC+05:45 offset twice.

The calendar must group interviews by Nepal calendar date, not by an unrelated browser or server timezone.

## 8. Error conditions

The system must distinguish:

|Condition|Correct message or behaviour|
|---|---|
|Demand does not exist|Demand not found|
|Demand has no posting|No associated job posting|
|Demand has multiple postings|Data-integrity warning|
|Posting has no applications|No applicants have applied to this job|
|Applicant query has no results|No matching applicants|
|Backend unavailable|Could not load applicants; retry|
|Selected Application is unrelated to posting|Reject the request|
|No applicant selected|Prevent submission|
|Interview creation fails|Report error without partial creation|

Never use a generic "Job Posting Not Found" message for every situation.

## 9. Business rules that must not change accidentally

- A Demand represents one job.
    
- Applications are separate from Candidates.
    
- Applications may contain multiple job preferences.
    
- Applicants without passports can attend interviews.
    
- Interview types are preserved.
    
- An interview does not automatically select an applicant.
    
- An interview does not automatically change recruitment status.
    
- Scheduling several applicants must not create unrelated Applications.
    
- One failed Application in a bulk scheduling request must not leave a partially scheduled batch.
    

## 10. Future considerations — outside GW-INT-001

These are not implementation requirements for this task:

- Interview result reporting.
    
- Interview reminders.
    
- Interview attendance tracking.
    
- Video/online interview links.
    
- Automatic employer notifications.
    
- Advanced interview analytics.
    

Do not implement these merely because the current interview workflow is being improved.