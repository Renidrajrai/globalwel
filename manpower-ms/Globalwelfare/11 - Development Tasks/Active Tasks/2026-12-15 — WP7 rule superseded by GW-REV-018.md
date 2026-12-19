
## 2026-12-15 — WP7 rule superseded by GW-REV-018

The earlier GW-REV-017 WP7 requirement for one open application per candidate is superseded. The agreed rule is one open application per candidate per exact job posting (`jobPostingId`). A candidate may have open applications for different postings concurrently.

Open statuses remain `ACTIVE`, `ON_HOLD`, and `STOPPED_PENDING_SETTLEMENT`. Check both preferences and the final selected posting. Closed applications do not block a new application for that posting.

No historical applications are to be closed, deleted, or altered automatically. Any pre-existing same-posting duplicates must be identified and reported without modifying them.

The already implemented GW-REV-017 work packages remain valid. Only WP7's original business rule is superseded. Do not carry the one-open-application-per-candidate rule forward into implementation or tests.