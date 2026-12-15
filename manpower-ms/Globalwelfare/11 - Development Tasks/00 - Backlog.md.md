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
