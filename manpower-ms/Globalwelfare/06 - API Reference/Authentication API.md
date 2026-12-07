# Authentication API

See [[Requests and Permissions]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## POST `/api/auth/login`

Sign in and issue a session cookie.

**Access** · Public, login rate limit.

**JSON body** · `email` (text · trimmed.toLowerCase().email().max(254)), `password` (text.min(1).max(256)).

**Prisma delegates directly referenced** · `user`.

**Success envelope** · `200 {user, role, csrfToken}`.

**Handler restrictions** · 400 Enter a valid email and password. 401 Email or password is incorrect.

Client files referencing this path · `web/src/auth/AuthContext.tsx`.

Handler in `api/src/routes/auth.ts`, line 31.

## GET `/api/auth/me`

Return the current session identity and CSRF token.

**Access** · Authenticated CEO or STAFF.

**Success envelope** · `200 {user, role, csrfToken}`.

Client files referencing this path · `web/src/auth/AuthContext.tsx`.

Handler in `api/src/routes/auth.ts`, line 57.

## POST `/api/auth/logout`

Revoke the current session and clear the cookie.

**Access** · Authenticated CEO or STAFF.

**Success envelope** · `200 {ok}`.

Client files referencing this path · `web/src/auth/AuthContext.tsx`.

Handler in `api/src/routes/auth.ts`, line 62.

## Source references

[auth.ts](<../../api/src/routes/auth.ts>) · [AuthContext.tsx](<../../web/src/auth/AuthContext.tsx>)
