# Database v1.1

Phase 1 of the ERD v1.1 implementation is database-only. The API and web app still target the archived v0.3 model and will be updated in later phases.

## Local target

- Database: `globalwelfare_v2_dev`
- Schema: `public`
- Migration: `api/prisma/migrations/20261127_init_v1_1`
- Legacy assets: `api/prisma/legacy-v0.3/`

Do not point v1.1 migrations at an existing populated database. The deploy target must be verified empty before the baseline migration is applied.

## Seed

Seed data is DEMO-only and must not be used as real business data.

Required environment variables:

- `CEO_EMAIL`
- `CEO_NAME`
- `CEO_PASSWORD` (at least 8 characters; rotate to 12+ when possible)

The CEO password is never hardcoded. Passwords are Argon2id hashes.

## Commands

From `api/`:

```bash
npx prisma format
npx prisma validate
npx prisma generate
npx prisma migrate status
npm run db:test
npm run seed
npm run ceo:bootstrap
npm run ceo:verify
npm run db:verify
```

`npm run db:test` runs `db/tests.sql` inside a transaction and rolls back, so it leaves no records behind.

`npm run ceo:bootstrap` updates the single existing CEO in place, or creates one only when none exists. Normal seed never resets an existing CEO password.

## Database-enforced rules

- Non-overlapping historical agency/company link periods.
- Non-overlapping job price version periods.
- One current passport per candidate and one current document version per type.
- Non-negative vacancies, prices, payments, charges, commissions and expenses.
- One payment allocation target: one installment or one additional charge.
- Payment allocations must equal the receipt total and must not over-allocate an obligation.
- Active payment-plan stages must total 100 percent.
- Application installments must preserve 100 percent and the agreed amount snapshot.
- Refund payments cannot exceed refund due; commission payments cannot exceed agreed commission.
- Company expense categories must match application/general expense scope.
- Selected job postings, selected passports and referral commissions use genuine composite foreign keys.

## Model inventory

Core structure: `User`, `Session`, `AuditLog`, `Country`, `OverseasAgency`, `Company`, `AgencyCompanyLink`, `Demand`, `JobTitle`, `JobPosting`, `JobPriceVersion`, `PriceComponent`.

Candidates and applications: `Candidate`, `ReferralPartner`, `StoredFile`, `CandidatePassport`, `CandidateDocument`, `Application`, `ApplicationJobPreference`, `ApplicationCandidateDocument`, `ApplicationDocument`, `ApplicationTimelineEvent`, `ApplicationInterview`, `ApplicationDeployment`.

Payments and finance: `PaymentPlanTemplate`, `PaymentPlanStage`, `ApplicationPaymentPlan`, `ApplicationInstallment`, `CandidatePayment`, `PaymentAllocation`, `ApplicationPriceComponent`, `CompanyExpense`, `ApplicationAdditionalCharge`, `ApplicationSettlement`, `SettlementLine`, `RefundPayment`, `PartnerCommission`, `CommissionPayment`.

Categories: `ExpenseCategory`.
