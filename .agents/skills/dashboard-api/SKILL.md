---
name: dashboard-api
description: Implement or change Express routes, service and date filters, API response validation and the React client's request contract.
---

# Connect the dashboard to Express

Inspect [app.ts](../../../server/src/app.ts) for implemented routes, [index.ts](../../../server/src/index.ts) for startup and [api.ts](../../../client/src/api.ts) for client requests. Check the actual route list before treating a planned endpoint as available.

## Route responsibilities

| Method and path      | Contract                                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`    | Preserve the JSON response `{"status":"ok"}` for the UI and Render.                                                                      |
| `GET /api/services`  | Provide normalized service options and dataset date bounds independently of the current selection.                                       |
| `GET /api/dashboard` | Combine optional `service`, `search`, `from` and `to` filters. Return metrics, daily series, breakdown, insight and quality information. |

When adding data routes, pass the startup dataset into the app or route factory so tests can supply controlled fixtures. Keep file access out of request handlers. Serve summaries and explain exclusions without exposing the raw file.

## Validate both ends

- Use Zod for Express query values. Match exact service options and case-insensitive service-name searches. Validate real calendar dates, include both endpoints and reject reversed ranges.
- Return 400 for an invalid date or unknown service. A valid search with no matches should produce a successful empty result. Return safe, actionable errors without server paths or stack traces.
- Use `apiUrl('/dashboard')` or the corresponding endpoint suffix. The helper supplies the API prefix. Encode filters with `URLSearchParams`, omit unset values and pass an abort signal for changing filters.
- Validate JSON from the network before consuming it. Write cases for a successful response, malformed input, empty results and a failed request. Follow the [ESLint-only default](../../../AGENTS.md#routine-checks) when editing tests.
