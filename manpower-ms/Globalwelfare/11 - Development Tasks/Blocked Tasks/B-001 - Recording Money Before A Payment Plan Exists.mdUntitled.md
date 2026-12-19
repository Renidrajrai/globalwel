# B-001 — Recording Money Before A Payment Plan Exists

**Status:** Blocked — needs owner decision
**Priority:** High
**Difficulty:** Hard
**Created:** 8 December 2026
**Module:** Finance

## Problem
"Record payment" needs the money to be split across payment parts or extra charges, and the database requires the split to equal the amount. If an application has no price yet, or no payment plan, there is nothing to allocate to, so staff cannot record money they have really received.

## Question for the owner
When money arrives before the final job and price are chosen, what should staff do?
- Option 1: Not allowed. Staff must choose the final job first (then no code change, only better messages, see GW-REV-014).
- Option 2: Allowed. Save it as "Money received, not yet matched" and match it later.

## Verified 18 Dec 2026 (GW-FIN-001 WP0)
The exact blocker is money received when **no eligible obligation exists**: no triggered-or-pending payment part and no approved additional charge. An approved additional charge can already receive money without a payment plan. Option 2 needs a separate unapplied-receipt record, because the database requires every receipt to equal its allocations. Do not create dummy payment parts or charges. Decision tracked as FIN-D1 and FIN-D2 in [[Finance-owner-decisions-2026-12-18]].

## Next step
Owner answers. Then write the task.