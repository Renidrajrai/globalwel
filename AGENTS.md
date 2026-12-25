# Global Welfare

Start with [00 - Home](<manpower-ms/Globalwelfare/00 - Home.md>) in the existing Obsidian vault, then consult only the relevant module and reference notes. The active application is in `manpower-ms/`.

Use “Applicants and Applications” for intake, “Agencies and Demands” for catalogue changes, “Interviews and Calendar” for scheduling, “Documents and Verification” for sensitive files, and “Finance and Payments” for financial workflows. Check “Requests and Permissions” and the endpoint or database reference when changing boundaries.

Current code, active migrations and tests establish implementation. Record differences from approved intent. Update affected notes after significant code, API, schema, permission or workflow changes. Follow “Vault Maintenance” for verification and privacy.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
