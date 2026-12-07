# Requests and Permissions

**Verified implementation.** Vite proxies browser `/api` traffic to Express in development. `App.tsx` maps routes inside the authenticated shell. `AuthProvider` loads `/auth/me`, holds the role and CSRF token, and supplies `can` to the UI. The shared `api` helper prefixes `/api`, sends credentials, adds the CSRF header on writes, and turns error JSON into an ApiError. Operational pages use `useApiData` or component state and reload after successful writes.

Express attaches a request ID, applies Helmet, parses raw file requests (25 MB) or JSON (100 KB), reads cookies, checks the origin, resolves the session and checks CSRF before dispatch. Login verifies the password, issues an HTTP-only strict same-site cookie and stores its hash in Session. The production cookie is secure. Revocation, expiry, idle timeout and disabled users invalidate sessions. Missing auth returns 401, a role or origin mismatch returns 403. Authenticated unsafe requests require the session CSRF value except login. An absent Origin header alone does not authenticate a request.

`requireRole` and the resource registry enforce server-side permissions. Route handlers usually call `parse` and Prisma inside the `h` wrapper. Expected errors carry a status and optional field messages. Unexpected failures reach the app error handler, which returns a request ID. The route serializer converts Date to ISO text, BigInt and Prisma Decimal to strings, and removes passwordHash recursively. Business timeline rows and administrative audit rows serve different readers.

**Integrations.** The identified persistence boundaries are PostgreSQL and local file storage. Deployment milestones and payment/refund entries represent staff-recorded events. External payment capture, airline booking and government verification services were not identified in the inspected routes.

See [[Endpoint Index]], [[Resource Permissions]] and [[Documents and Verification]].

## Source references

[vite.config.ts](<../../web/vite.config.ts>) · [AuthContext.tsx](<../../web/src/auth/AuthContext.tsx>) · [api.ts](<../../web/src/lib/api.ts>) · [useApi.ts](<../../web/src/lib/useApi.ts>) · [app.ts](<../../api/src/app.ts>) · [session.ts](<../../api/src/auth/session.ts>) · [middleware.ts](<../../api/src/auth/middleware.ts>) · [routeKit.ts](<../../api/src/lib/routeKit.ts>)
