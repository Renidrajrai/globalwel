# Local Operations

**Local stack.** The app contains separate npm projects in web and api. Compose defines a PostgreSQL 16 database with a persistent volume. With dependencies and a configured development database, start each service with `npm run dev` in its own directory. Vite's strict local port is 5173 and its API proxy targets 4000. Check `GET /api/health` for Express liveness; it does not query PostgreSQL.

**Configuration.** DATABASE_URL selects PostgreSQL. PORT sets the API listener. NODE_ENV selects environment behavior. WEB_ORIGINS or WEB_ORIGIN configures browser origins. SESSION_IDLE_MINUTES and SESSION_ABSOLUTE_HOURS limit sessions. PASSPORT_HMAC_KEY and PASSPORT_ENC_KEY support passport lookup and encryption. FILES_DIR determines the private byte store. CEO_EMAIL, CEO_NAME and CEO_PASSWORD are used by account provisioning scripts. See the schema in config/env.ts for validation. Do not put values in notes.

| Goal | Directory and script | What it establishes |
| --- | --- | --- |
| Type and build checks | api · `npm run typecheck`; web · `npm run build` | TypeScript and frontend bundling |
| Inspect schema and migration state | api · `npm run db:validate`, `npm run db:status` | Schema syntax and the selected database's migration ledger |
| Check database invariants | api · `npm run db:test` | SQL assertions inside a rolled-back transaction |
| Check behavior | api · `test:origin`, `test:search`, `test:catalogue`, `test:api` via npm run | Origin handling, candidate search, catalogue rules, API and finance permissions. Some scripts create fixture records. Use a test database. |

**Troubleshooting.** A successful health response with failing login can mean the API is running while PostgreSQL is unreachable. Check the database service and the configured target. A 403 on a write calls for checking session, origin, CSRF and role. A calendar that loads dates but fails to list postings matches the missing bulk routes in [[Interviews and Calendar]]. For a schema-out-of-date error compare the active schema and applied migrations. For a missing download check both StoredFile and file storage.

**Deployment and backup.** Local compose covers the database. A database dump is present under the repository's backups directory; it was not opened. Restoring a database alone cannot restore uploaded bytes. Production topology, backup schedule and restore success are unknown. No migrations, database tests, seeds, connections or restores were run for these notes.

## Source references

[docker-compose.yml](<../../docker-compose.yml>) · [package.json](<../../api/package.json>) · [package.json](<../../web/package.json>) · [env.ts](<../../api/src/config/env.ts>) · [vite.config.ts](<../../web/vite.config.ts>) · [app.ts](<../../api/src/app.ts>) · [DATABASE.md](<../../docs/DATABASE.md>)
