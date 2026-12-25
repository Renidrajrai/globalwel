# Development Backlog

## Active / Ready for Implementation

|Task ID|Task|Priority|Status|Specification|
|---|---|---|---|---|
|GW-INT-001|Demand-first Interview Scheduling|High|Specification ready — implementation pending|[[GW-INT-001 - Interview Scheduling]]|

### GW-INT-001 — Interview Scheduling

**Objective:** Replace the current applicant-first and Job Posting-first scheduling process with a Demand-first workflow.

**Main outcomes:**

- Search and select a Demand.
    
- Automatically resolve its associated job posting.
    
- Display applications associated with that posting.
    
- Allow multiple applicants to be selected.
    
- Allow applicants without passports to be scheduled.
    
- Schedule selected applications together.
    
- Use a dedicated scheduling page instead of the small dialog.
    
- Preserve the existing Interviews calendar and interview types.
    

**Dependencies:**

- Confirm the active local codebase and Git branch.
    
- Inspect the current interview API and database relationships.
    
- Verify with existing development data.
    

**Specification:** [[GW-INT-001 - Interview Scheduling]]

**Supporting notes:**

- [[GW-INT-001A - Business Workflow]]
    
- [[GW-INT-001B - Scheduling Page UI]]
    
- [[GW-INT-001C - Technical and API Specification]]
    
- [[GW-INT-001D - Acceptance and Test Plan]]
    
### GW-INT-002 — Interview Page Polish

- **Status:** Ready for implementation
    
- **Priority:** Small
    
- **Task:** Improve Demand hover/selected states, add a Back to Interviews button, enlarge Interview Details and add View Application, and fix the Today calendar button.
    
- **Specification:** [[GW-INT-002 - Interview Page Polish]]

**Completion rule:** Do not move this task to Completed until implementation, backend verification, frontend verification and the complete scheduling workflow have been tested.
GW-INT-001 remains active. Demand-first implementation is in the local working tree. Live API and browser acceptance await a reachable development database and frontend.

|GW-REV-017|Applicant Registration and Application Workflow Polish|High|Active - WP7 blocked on existing open applications|[[GW-REV-017 - Applicant Registration and Application Workflow Polish]]|


# Backlog update — GW-REV-018

Add this row to `11 - Development Tasks/00 - Backlog.md.md` under the active/ready section:

|GW-REV-018|Passport Selection, Same-Posting Duplicate Guard and Applicant UI Polish|High|Active - WP1–WP7 verified locally 18 Dec 2026; awaiting owner review|[[GW-REV-018 — Passport Selection, Same-Posting Duplicate Guard and Applicant UI Polish]]|

Keep GW-REV-017 in the backlog only as a historical/active task for its already completed work, but update its WP7 status to **Superseded by GW-REV-018 per-posting rule**. Do not leave the old one-open-application-per-candidate rule labelled as the current business rule.

Do not mark GW-REV-018 completed or move it to Completed during setup. No implementation has been authorised yet.

## 2026-12-19 · GW-REV-019

Open for browser verification and owner review. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
