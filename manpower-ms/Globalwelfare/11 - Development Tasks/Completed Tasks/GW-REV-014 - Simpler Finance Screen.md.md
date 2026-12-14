# GW-REV-014 — Simpler Finance Screen

**Status:** Completed
**Priority:** Medium
**Difficulty:** Medium
**Created:** 8 December 2026
**Module:** Finance

## 1. Problem (staff view)
Finance has up to 11 tabs: Payment plans, Plan stages, Application plans, Installments, Payments, Additional charges, Expense categories, Company expenses, Settlements, Refunds, Commissions, Overview. Staff cannot tell which one to use. "Record payment" also forces staff to split the money into parts and make them add up.

## 2. Required changes
- Group into 4 simple tabs: "Money received", "Company costs", "Refunds", "Agent payments". Put plan setup (templates, stages) under a CEO-only "Settings" tab.
- In "Record payment": if the application has only one open payment part, fill it automatically. Staff only type the amount received. Show the split only if the money covers more than one part.
- Show a plain message when something is missing, with a button: "This application has no price yet. Choose the final job first." (link to the right place).
- "Create payment plan" errors must say what to do ("No payment plan fits this price. Ask the CEO to set one up.").
- Use simple words (see GW-REV-003).

## 3. Scope restrictions
Do not change money calculations, database rules, or who can see what (CEO-only parts stay CEO-only). Do not change the 3-stage plan decision.

## 4. Done when
- Staff can record a payment in under one minute with 3 fields.
- No tab name needs explaining.

## Completion Record

**Verification status** — Completed.

**Files changed** — ops.tsx, finance.ts and the task notes.

**Implementation summary** — Grouped finance views, added automatic allocation for one open payment part, and clarified missing-price and plan messages.

**Checks and tests** — Web build, API type check and origin test passed.

**Outstanding issues** — Live payment entry and timing were not tested.
