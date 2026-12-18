# Dashboard skills

Start with [AGENTS.md](./AGENTS.md) for shared project rules. Choose the skill that matches the task. Each link opens a standalone Markdown workflow in the shared `.agents/skills/` directory.

Follow the [routine checks policy](./AGENTS.md#routine-checks) across all skills. Only ESLint runs automatically after code edits.

| Skill                                                                | Use it when                                                          | Example request                                         |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- |
| [Usage data](./.agents/skills/usage-data/SKILL.md)                   | Validating records, resolving duplicates or diagnosing coverage gaps | Explain why October 19 has a missing service.           |
| [Dashboard analytics](./.agents/skills/dashboard-analytics/SKILL.md) | Calculating metrics, aggregating trends or comparing error rates     | Check whether the search error rate is getting worse.   |
| [Dashboard API](./.agents/skills/dashboard-api/SKILL.md)             | Connecting Express routes, filters and typed client requests         | Implement the services endpoint with date bounds.       |
| [Dashboard UI](./.agents/skills/dashboard-ui/SKILL.md)               | Building accessible filters, cards, charts and tables                | Make the daily traffic chart readable on mobile.        |
| [Dashboard testing](./.agents/skills/dashboard-testing/SKILL.md)     | Writing regression tests or verifying a change across workspaces     | Test conflicting payment rows in both input orders.     |
| [Vercel and Render](./.agents/skills/vercel-render/SKILL.md)         | Debugging builds, API URLs, CORS or deployment settings              | Find why the preview works locally but fails on Vercel. |

If your editor does not list the skills, include the matching file in your request. For example, “Read `AGENTS.md` and `.agents/skills/usage-data/SKILL.md`. Trace the October 12 duplicate without editing the dataset.”
