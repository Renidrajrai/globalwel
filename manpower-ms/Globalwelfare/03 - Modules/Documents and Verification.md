# Documents and Verification

**Verified implementation.** Uploading is a two-step operation. The browser sends raw bytes, MIME type and filename to `POST /api/files`. The file handler writes a randomly named file and records its size, checksum, uploader and storage key in StoredFile. The returned ID is then attached to a passport, candidate document use, application document or receipt. A failure between steps can leave unattached storage.

For an application document the POST requires a file and type, accepts dates and defaults verification to PENDING. A serializable transaction clears the current flag for that type and adds a higher version. The other attachment route links a reusable CandidateDocument after checking it belongs to the application's candidate. In the workspace the PCC and medical checklist becomes relevant after posting selection. Current version, verification and expiry contribute to the displayed checklist. The UI treats some uploaded items as complete. A human-entered status or checklist badge is not evidence of external issuer verification.

Passport lookup uses a normalized number and issuing-country code in a keyed hash. The stored number uses AES-GCM encryption. The dedicated history endpoint exposes the decrypted number only to the CEO. The file endpoint enforces different rules: CEO may retrieve any known file, while STAFF requires a link to a passport, candidate document, application document, payment receipt or refund receipt. A company-expense link alone does not grant STAFF access. Inspect each response and file route separately when changing privacy rules.

**Access-control discrepancy.** The generic resource reader uses its field list to limit writes, while reads return Prisma rows with selected special-case filtering. The passport-history projection therefore cannot establish which metadata a generic resource read exposes. Review server projections before expanding access. This observation comes from static source inspection.

Tests to inspect include file access in API smoke, search smoke and the SQL version constraints. See [[Files API]], [[Intake API]] and [[Requests and Permissions]].

## Source references

[api.ts](<../../web/src/lib/api.ts>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [files.ts](<../../api/src/routes/files.ts>) · [intake.ts](<../../api/src/routes/intake.ts>) · [passport.ts](<../../api/src/lib/passport.ts>) · [api-smoke.ts](<../../api/scripts/api-smoke.ts>)

## 2026-12-19 · GW-REV-019

Use Add photo on the applicant profile for an explicit PROFILE_PHOTO version. Application attachments and passport scans never supply the avatar. Previous profile versions are retained. See [[GW-REV-019 — Recruitment UI and Workflow Refinement]].
