# Vault Maintenance

Begin at [[00 - Home]]. Read the module for the user action, then its API and database references. The active app sits one directory above the vault. A duplicate tree is tracked under Global Welfare/system inside the Git root. Confirm the working directory, branch and changes before editing.

**Before a change**, inspect current UI callers, server mounts, role guards, validators, Prisma relations and active SQL. Check [[Decisions and Discrepancies]] for differences between desired and implemented behavior. Use the historical SRS, logical ERD, UI guide and Graphify report as supporting material.

**After a change**, review the actual diff. Update the affected module and endpoint entry, permissions table or relationship diagram as appropriate. Record consequential decisions and source references. Put work that remains incomplete in [[Development History]]. Record exactly which checks ran and their results.

Keep links relative to this checkout and note names unique for Obsidian. Keep applicant records, contact details, passport identifiers, private documents, credentials and environment values out of the vault. The vault is inside a Git worktree and OneDrive folder. Review any future proposal to track or share notes separately from personal workspace settings, uploads and backup files.

## Source references

[App.tsx](<../../web/src/App.tsx>) · [app.ts](<../../api/src/app.ts>) · [schema.prisma](<../../api/prisma/schema.prisma>) · [UI_GUIDE.md](<../../UI_GUIDE.md>) · [GRAPH_REPORT.md](<../../../graphify-out/GRAPH_REPORT.md>)
