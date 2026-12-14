# GW-REV-001 — Remove Database Password From Repo

**Status:** Blocked
**Priority:** Urgent
**Difficulty:** Easy
**Created:** 8 December 2026
**Module:** Setup / Security

## 1. Problem
`docker-compose.yml` has the Postgres password written in plain text. It is synced to GitHub. Anyone who can see the repo can see it.

## 2. Required changes
- Replace the password in docker-compose.yml with a value read from `.env` (for example ${POSTGRES_PASSWORD}).
- Add the new variable names (no real values) to `api/.env.example`.
- Make `.env.example` match the real setup: database name, port, and the passport keys explained in simple words.
- Tell the owner in the completion record: change the real password, and that the old one is still in git history.

## 3. Scope restrictions
Do not change the database data. Do not reset the database. Do not rewrite git history without asking the owner.

## 4. Done when
- No real password appears in any tracked file.
- Docker still starts with a local .env file.
- .env is still in .gitignore.
 
## Completion Record

**Verification status** — The password removal is implemented. Live startup is blocked because Docker is offline.

**Files changed** — Both tracked copies of docker-compose.yml and api/.env.example, the ignored manpower-ms/.env, this note, and Development History.

**Implementation summary** — Compose reads the password from the local .env file. The examples name the database and port and explain the two passport keys.

**Checks and tests** — The old password was absent from every tracked working file. Git ignores both local environment files. Compose accepted the local settings. The API type check, origin test and web build passed.

**Outstanding issues** — Start Docker to verify database startup. Change the actual database password and update the local Compose password and API database URL. The old password remains in Git history.