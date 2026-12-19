
# GW-REV-018 — Obsidian placement and paste instructions

Vault root: `manpower-ms/Globalwelfare/`

1. Copy `Active Tasks/GW-REV-018 - Passport and Same-Posting Duplicate Guard.md.md` into:  
    `11 - Development Tasks/Active Tasks/`
2. Open `11 - Development Tasks/00 - Backlog.md.md` and add the row from `Backlog insertion - GW-REV-018.md`.
3. Open `08 - Decisions/Decisions and Discrepancies.md` and append the full text from `Decision log addendum - 2026-12-15.md`.
4. Open the existing GW-REV-017 task note in `11 - Development Tasks/Active Tasks/` and append the text from `GW-REV-017 supersession addendum.md`. Update its WP7 status so it no longer claims the old rule is current. Do not delete the old history.
5. Keep the task in Active Tasks. Do not move it to Completed or Blocked.
6. Do not update implementation completion records in the module/API/development history yet. Codex should update those only after each authorised work package has actually been implemented and verified.

Then give Codex the full `Codex/Codex Prompt - GW-REV-018.md` and the main task note. Tell it to do Phase 0 only and stop. Paste its report back into ChatGPT before authorising WP1.

## Future backlog ideas from the assessment (not part of GW-REV-018)

Keep these as candidate future tasks; do not implement them as part of this work:

- Passport, visa and medical expiry alerts with destination-specific validity rules.
- Soft duplicate warnings using phone and/or name plus date of birth; warnings, not automatic rejection.
- Recruitment-stage owner and due date, with a stalled-applications view.
- Destination-specific compliance checklist and evidence tracking (medical, orientation, insurance, welfare/social-security contributions, labour approval, contract and visa evidence as applicable).
- Complaint/grievance record and follow-up workflow.
- Fee-cap or cost-compliance warning only after current official rules, route and destination are verified.
- Kanban/pipeline view: defer until status transitions and stage ownership are stable.

Important: this is an idea list, not a statement that every listed item is legally mandatory in every destination or recruitment route. Verify current Department of Foreign Employment requirements and destination-specific rules before turning any compliance item or fee into an enforced system rule. Do not hard-code a quoted fixed fee from the Claude assessment.