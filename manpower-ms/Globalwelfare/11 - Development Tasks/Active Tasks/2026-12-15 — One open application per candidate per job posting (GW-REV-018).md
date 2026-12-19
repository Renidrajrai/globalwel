## 2026-12-15 — One open application per candidate per job posting (GW-REV-018)

**Decision:** Prevent a candidate from creating another open application for the same exact `jobPostingId` while an earlier application for that posting has an open status. Different postings may have open applications for the same candidate at the same time.

**Open statuses:** `ACTIVE`, `ON_HOLD`, `STOPPED_PENDING_SETTLEMENT`.

**Duplicate matching:** Check both application job preferences and the final selected job posting. A closed application does not block a new application for that posting. Match by `jobPostingId`, not job title or company name.

**Reason:** The previous one-open-application-per-candidate rule is too broad for recruitment where one applicant can pursue different jobs concurrently. The new rule prevents repeated records for the same recruitment opportunity without blocking separate opportunities.

**Passport rule clarified:** A passport record is not automatically a usable current passport. For a new application, a usable passport must be marked current and not expired using Kathmandu date logic. Expired/historical records remain visible as history but must not make an application ACTIVE. No passport is offered as a choice only when no passport records exist; a candidate with old records but no usable current passport may proceed only through an acknowledged ON_HOLD path while obtaining an updated passport.

**Implementation restrictions:** No schema migration, unique index, or historical data cleanup. Existing duplicate records must be reported, not modified automatically. Backend validation remains authoritative and must be tested for concurrent submissions.

**Supersedes:** The GW-REV-017 WP7 rule of one open application per candidate. GW-REV-017's already completed work packages remain valid; only the WP7 business rule is superseded. Preserve the historical note and update its status transparently.

**Owner direction recorded:** 15 December 2026, based on the user's revised workflow decision.