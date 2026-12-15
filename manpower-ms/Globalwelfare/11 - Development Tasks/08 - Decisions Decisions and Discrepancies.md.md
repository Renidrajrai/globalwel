## 2026-12-14 — One open application per candidate (GW-REV-017)
- Requested rule: a candidate may have only one open application at a time. Open statuses are ACTIVE, ON_HOLD and STOPPED_PENDING_SETTLEMENT.
- A new application is allowed only when no open application remains; closed application history is retained.
- Candidate profile status ACTIVE/INACTIVE is separate from application status.
- Implementation is application-level and reversible. No schema constraint or historical-data cleanup is included.
- Earlier decision D8 recorded this as pending business-owner confirmation. This task records the user's explicit requested behaviour; owner sign-off remains required before production rollout.
- Existing-data violations must be reported, not automatically corrected.