# 00 - Home

Global Welfare manages Nepal-based recruitment from a candidate’s first intake through job selection, deployment and financial reconciliation. Start with the business action you are changing.

| Question | Start here |
| --- | --- |
| How do a person, passport and application fit together? | [[Applicants and Applications]] |
| Which employer can recruit for a demand? | [[Agencies and Demands]] |
| What happens when a candidate selects a job? | [[Recruitment and Departure]] |
| How does the calendar schedule or update an interview? | [[Interviews and Calendar]] |
| Who can see documents or money? | [[Documents and Verification]] · [[Finance and Payments]] · [[Requests and Permissions]] |
| What does a route accept and persist? | [[Endpoint Index]] · [[Database Relationships]] |
| How do I run or diagnose the app? | [[Local Operations]] |
| Which decisions need confirmation? | [[Decisions and Discrepancies]] · [[Development History]] |

**Verified stack.** React 19, React Router 7 and Tailwind 4 run in a Vite 8 client. Express 4 validates requests with Zod 4 and uses Prisma 6 with PostgreSQL. Uploaded bytes live on the API filesystem. The local Compose definition provides PostgreSQL 16.

**Development commands.** From the active application directory, run `npm run dev` separately in `api/` and `web/`. For static checks use `npm run typecheck` in the API and `npm run build` in the web client.

**Working limits.** The bulk interview UI and server contracts differ. The schema and demand creation policy also express different cardinalities. See [[Decisions and Discrepancies]] before changing either.

**For coding agents.** Follow one module link, inspect its cited implementation and the matching endpoint, then check database constraints for the affected operation. [[Vault Maintenance]] describes how to update these notes.

## Source references

[App.tsx](<../web/src/App.tsx>) · [app.ts](<../api/src/app.ts>) · [schema.prisma](<../api/prisma/schema.prisma>)
