# Recruitment and Departure

Start with [[Agencies and Demands]] to establish a dated employer relationship, open demand, posting and price. [[Applicants and Applications]] describes recording preferences and choosing a final job. [[Interviews and Calendar]] describes rounds against an application. [[Documents and Verification]] and [[Finance and Payments]] can advance alongside recruitment.

```mermaid
flowchart TD
    A["Candidate intake"] --> B["Application and preferences"]
    B --> C["Interview rounds"]
    B --> D["Select preferred posting"]
    D --> E["Snapshot agreed price"]
    E --> F["Application payment plan"]
    B --> G["Record documents"]
    B --> H["Record deployment milestones"]
    H --> I["Application timeline"]
```

The diagram shows data dependencies. The workspace's deployment form submits `PUT /api/intake/applications/:id/deployment`. The handler upserts one ApplicationDeployment per application and writes a timeline event in the same transaction. The fields cover dispatch, departure, arrival and joining. Inspect the request validator before treating a suggested stage order as an enforced gate. The implementation does not establish that every interview must precede price selection or every payment must precede a deployment update.

## Source references

[ops.tsx](<../../web/src/pages/ops.tsx>) · [intake.ts](<../../api/src/routes/intake.ts>) · [schema.prisma](<../../api/prisma/schema.prisma>)

## 2026-12-19 · GW-REV-019

Final job selection releases the other choices for new attempts unless another open application covers them. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
