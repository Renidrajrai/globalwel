# Administration API

See [[Administration and Reporting]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## GET `/api/admin/users`

List user accounts.

**Access** · CEO.

**Prisma delegates directly referenced** · `user`.

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/admin.ts`, line 26.

## POST `/api/admin/users`

Create an account with a hashed password.

**Access** · CEO.

**JSON body** · `email` (text · trimmed.toLowerCase().email().max(254)), `fullName` (text · trimmed.min(2).max(200)), `password` (text.min(12).max(256)), `role` (nativeEnum(Role).default('STAFF')).

**Prisma delegates directly referenced** · `user`.

**Success envelope** · `201 {data}`.

Client files referencing this path · `web/src/pages/ops.tsx`.

Handler in `api/src/routes/admin.ts`, line 34.

## PATCH `/api/admin/users/:id`

Update account details, access or password.

**Access** · CEO.

**JSON body** · `fullName` (text · trimmed.min(2).max(200) · optional), `status` (nativeEnum(UserStatus) · optional), `role` (nativeEnum(Role) · optional), `password` (text.min(12).max(256) · optional).

**Prisma delegates directly referenced** · `user`.

**Handler restrictions** · 409 when a CEO tries to remove their own CEO role or disable their own account. A new password revokes the user's other sessions. Create and update are written to the activity record (`USER_CREATED`, `USER_UPDATED`).

**Success envelope** · `200 {data}`.

Client files referencing this path · `web/src/pages/administration/UsersPage.tsx`.

Handler in `api/src/routes/admin.ts`, line 43.

## Source references

[admin.ts](<../../api/src/routes/admin.ts>) · [ops.tsx](<../../web/src/pages/ops.tsx>)
