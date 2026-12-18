---
name: dashboard-testing
description: Add focused Vitest regression cases or verify a dashboard change across data processing, Express, React and the project's GitHub Actions checks.
---

# Verify a dashboard change

Start with the behavior that could regress. Identify an input, the expected result and an observable failure. Keep expected values independent of the code under test.

## Choose the test boundary

| Boundary               | Technique                                                                                                                                   | Useful cases                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Source processing      | Pass small, frozen records to `processUsageData`. Keep the supplied-file check in [dataset.test.ts](../../../server/tests/dataset.test.ts). | Reversed conflict order, exact copies, invalid calendar dates, impossible counts, null latency and signed credits |
| Coverage and analytics | Test pure functions with hand-calculated values.                                                                                            | Multiple regions on one day, a missing day, zero requests, unequal daily volumes and the threshold boundary       |
| Express                | Use Supertest with `createApp` from [app.ts](../../../server/src/app.ts).                                                                   | Inclusive bounds, combined filters, 400 versus empty results, exact CORS origins and preflight                    |
| React                  | Use Testing Library with Vitest and jsdom. Query by role and accessible name. Restore mocks and environment overrides after each test.      | Filter reset, stale responses, keyboard use, retries, malformed JSON and HTML returned with HTTP 200              |

For a weighted-rate regression, use one error in ten requests and zero in ninety. The combined rate is 1%. For a threshold check, a rise from 0.2% to 0.7% is exactly 0.5 percentage points. Compare before rounding and account for floating-point precision.

## Run and report

Run `npm run test:backend` or `npm run test:frontend` from the root. Run `npm test` for shared behavior. Use the [quality workflow](../../../.github/workflows/quality.yml) to reproduce CI jobs and the [root scripts](../../../package.json) for lint, type, formatting and build checks.

Use a browser for responsive layout and real cross-origin behavior. If an environment blocks local sockets, report the limitation and rerun the affected checks where available. Keep test failures visible.
