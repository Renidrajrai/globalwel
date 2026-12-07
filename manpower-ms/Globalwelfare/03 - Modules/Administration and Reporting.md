# Administration and Reporting

**Verified implementation.** LoginPage submits credentials through AuthContext. The CEO user administration screen uses `GET/POST /api/admin/users` and `PATCH /api/admin/users/:id`. The router independently requires CEO. Creation validates email, full name, password length and role. Read the selected output fields before exposing any new account attributes.

The authenticated shell and HomePage consume operational analytics. Summary reports counts and conditionally includes expense data for CEO. Search requires at least two query characters and shapes results by user role. Application performance returns monthly counts and status groups. AuditPage reads audit records via the resource router. Audit access is separate from an application's business timeline.

See [[Administration API]], [[Analytics API]], [[Authentication API]] and [[Resource Permissions]].

## Source references

[HomePage.tsx](<../../web/src/pages/HomePage.tsx>) · [ops.tsx](<../../web/src/pages/ops.tsx>) · [AppShell.tsx](<../../web/src/components/AppShell.tsx>) · [admin.ts](<../../api/src/routes/admin.ts>) · [finance.ts](<../../api/src/routes/finance.ts>)
