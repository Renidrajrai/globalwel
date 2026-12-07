# Business Domain

A **candidate** is a person. An **application** is one attempt by that person to obtain a job. A **preference** records a possible posting for that attempt. A **selection** records the final posting and price snapshot. These distinctions determine which records can be reused across attempts.

An **overseas agency** and a **company** participate in a dated relationship. A **demand** records recruitment under that relationship. A **job posting** carries a title, vacancy count and price history. A **referral partner** is the source of a referred application and can receive commission. It is a different role from the overseas agency.

CEO and STAFF are the two database user roles. Both perform operational intake, catalogue and interview work. CEO-only routes cover user administration, settlements, refund recording, commissions and company expenses. Access to individual resource reads and writes is specified in [[Resource Permissions]].

**Evidence labels.** Verified implementation means the local source or active SQL contains the behavior. Intended behaviour identifies a written requirement. Known discrepancy identifies conflicting evidence. Partially implemented describes a workflow with missing steps. Unknown / needs confirmation marks decisions or deployment facts that local files cannot establish.

## Source references

[schema.prisma](<../../api/prisma/schema.prisma>) · [finance.ts](<../../api/src/routes/finance.ts>) · [admin.ts](<../../api/src/routes/admin.ts>)
