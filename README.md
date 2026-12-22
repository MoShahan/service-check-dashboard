# ServiceLens

**Service analytics, simplified.**

ServiceLens is an interactive dashboard for monitoring service traffic, reliability, costs and data quality. It uses React, Vite, Tailwind CSS, Express and strict TypeScript.

**[Open the live dashboard](https://service-lens-web.vercel.app/)** · [Check API health](https://service-lens-api.onrender.com/api/health)

[Getting started](#getting-started) · [November demo](#november-demo) · [Mobile views](#mobile-views) · [Data handling](#data-handling) · [Deployment](#deployment)

![Desktop dashboard showing 44,229,319 requests, a 0.38% error rate, $16,582.97 in recorded cost and a daily traffic chart for eight services](./docs/screenshots/dashboard.png)

_The October overview flags `search` for investigation. Its error rate rose from 0.63% in the first week to 2.70% in the last week._

## Using the dashboard

The dashboard opens with **October**, the original dataset supplied for the project. Choose **November Demo** in the header to explore a separate synthetic dataset. The question mark beside the switch explains the difference.

Switching datasets clears the current service, search and date filters. The date inputs, charts, [metrics](./server/src/analytics.ts), quality report and CSV export all use the selected file. **Reset** and **Refresh** keep that file selected.

- Start with **Service insight** to see the largest qualifying error-rate increase. Select **View service** or a service name in the breakdown to inspect its traffic over the same dates.
- Open **All services** and check one or more names. The dashboard updates as you select them. Choose **Done** to close the list or **All services** to clear just the service selection.
- Search within the selected services and choose an inclusive date range. **Reset** clears all filters. **Export CSV** downloads the filtered service breakdown.
- In **Daily requests**, an amber dot marks a partial daily total. A gap means the day has no observations.
- Switch to **Table** for exact counts, missing services and single-series p95 latency. Use **View full table** to see all selected dates on the page. **Collapse table** restores the compact view. Ranges of six days or fewer already appear in full.
- Select **Requests** to see the busiest day first or **Missing services** to see the day with the most missing services. **Date** restores chronological order. Select the same heading again to reverse the order. Unavailable request and p95 values stay at the bottom when sorting those columns.
- Sort the service table by a column heading, or use the sort controls on a phone. Expand **Data quality** for coverage, exclusions and measurement assumptions.

### November demo

The demo adds `checkout-api` and `inventory-api` to the eight original services. Open **Data quality** to see why 49 of 289 rows were excluded. The validator found 15 exact duplicates, 22 conflicting rows and 12 invalid rows. The remaining 240 records cover 235 of 300 expected service-days because some services report from multiple regions.

| Where to look  | What to check                                                             |
| -------------- | ------------------------------------------------------------------------- |
| November 12–13 | All ten services have missing data. The daily table shows **N/A**.        |
| November 14    | All ten services report zero requests. The error rate is unavailable.     |
| November 18    | Two services report zero requests and eight are missing.                  |
| November 19    | Every request to `web-gateway` fails.                                     |
| Full month     | **Service insight** flags the late increase in errors for `checkout-api`. |

### Mobile views

The October overview shows traffic across all eight services. Selecting `search` and switching to **Table** reveals that p95 latency climbed from 713 ms on October 25 to 1,389 ms on October 30.

<p align="center">
  <img src="./docs/screenshots/mobile-overview.png" width="42%" alt="Mobile overview with service and date filters, three summary cards and a daily requests chart" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/mobile-search.png" width="42%" alt="Mobile search service view for October 25–30 with daily request counts and p95 latency in milliseconds" />
</p>

## Getting started

Use Node.js 22.12 or newer and npm. From a fresh checkout of [ServiceLens](https://github.com/MoShahan/service-lens), run the following commands.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Vite proxies `/api` to Express on port 3001 by default. For a different local port, copy [.env.example](./.env.example) to `.env` at the repository root, set `PORT` and restart both processes.

To try the production build locally, run the following command after installation.

```sh
npm start
```

Open http://127.0.0.1:3001 or the port you configured.

## API

- [`GET /api/health`](https://service-lens-api.onrender.com/api/health) returns `{"status":"ok"}`.
- [`GET /api/services`](https://service-lens-api.onrender.com/api/services) returns the full list of normalized service names in `services` and the dataset bounds in `from` and `to`.
- [`GET /api/dashboard`](https://service-lens-api.onrender.com/api/dashboard) returns `metrics`, `daily`, `serviceBreakdown`, `insight` and `quality`. The counts under `quality.source` describe the entire file. The observed and expected service-days under `quality.selection` reflect the filters.

Both `/api/services` and `/api/dashboard` accept `dataset=october` (the default) or `dataset=november`. Each request selects one file independently. For example, [view November 12–14 locally](http://127.0.0.1:3001/api/dashboard?dataset=november&from=2026-11-12&to=2026-11-14) to compare missing days with zero traffic.

Combine any of the following optional filters on the dashboard endpoint.

- `service` selects an exact name. Repeat it to include several services, as in `?service=search&service=notifications`. Names are case-insensitive and each service is counted once. Omit this filter to include all services.
- `search` narrows the selection to names containing the search text, ignoring case.
- `from` and `to` are inclusive calendar dates in `YYYY-MM-DD` format.

For example, [view October 19 for the web gateway locally](http://127.0.0.1:3001/api/dashboard?service=web-gateway&from=2026-10-19&to=2026-10-19) to see how a missing observation appears. A valid search with no matches returns HTTP 200, `null` metrics and empty series.

Errors use an `error` object with a stable `code` and a readable `message`. Invalid dates, reversed ranges, unknown services, unsupported filters and repeated parameters other than `service` return HTTP 400 with field-level `issues`. Unknown API paths return 404, unsupported methods return 405 and unexpected failures return 500.

## Deployment

Deployment uses two services from the same repository. Keep the **root directory** set to the repository root on both platforms. This gives each build access to the npm workspaces and `package-lock.json`.

| Host   | What it runs                         | Production environment variable                               |
| ------ | ------------------------------------ | ------------------------------------------------------------- |
| Vercel | React static site from `dist/client` | `VITE_API_BASE_URL=https://service-lens-api.onrender.com/api` |
| Render | Express API from `dist/server`       | `CLIENT_ORIGIN=https://service-lens-web.vercel.app`           |

If you deploy your own copy, replace these URLs with the domains assigned to your services. Keep these settings on the hosts so `npm run dev` continues to use the local API.

### 1. Deploy the API on Render

1. Choose the project name or custom domain you intend to use for the Vercel site.
2. In Render, create a [Blueprint](https://render.com/docs/blueprint-spec) from the repository. [render.yaml](./render.yaml) defines a free Node web service called `service-lens-api`.
3. When prompted for `CLIENT_ORIGIN`, enter the expected Vercel HTTPS origin, with no path. Render supplies `PORT`. The service listens on `0.0.0.0` and serves only the API.
4. Open `/api/health` on your Render domain and verify that it returns `{"status":"ok"}`.

The Blueprint builds with `npm ci --include=dev && npm run build --workspace server` and starts with `npm run serve`. The [free instance can sleep when idle](https://render.com/docs/free), so the first request may take about a minute.

### 2. Deploy the frontend on Vercel

1. Import the same repository in Vercel. [vercel.json](./vercel.json) configures the [Vite deployment](https://vercel.com/docs/frameworks/frontend/vite) to install dependencies with `npm ci --include=dev`, build with `npm run build --workspace client` and publish `dist/client`.
2. Before deploying, set `VITE_API_BASE_URL` in Vercel's Production environment to the Render HTTPS URL with `/api` appended. Vite includes this value in the browser bundle. Keep secrets out of `VITE_` variables.
3. Deploy and copy the stable production domain from Vercel. If it differs from the expected one, update `CLIENT_ORIGIN` on Render and restart the API. Changes to `VITE_API_BASE_URL` require rebuilding the frontend.

### 3. Verify and share

Open the production Vercel URL and confirm that the service list and usage totals load. In the browser's Network panel, verify that `/api/services` and `/api/dashboard` return JSON from the Render domain. Share the Vercel production URL with reviewers.

For optional Vercel previews, set `VITE_API_BASE_URL` for the Preview environment too. Add each trusted preview origin to `PREVIEW_ORIGINS` on Render as a comma-separated list of exact HTTPS origins. A stable branch URL avoids updating this list for each commit. Wildcard domains are rejected.

## Quality checks

| Command                                          | Purpose                             |
| ------------------------------------------------ | ----------------------------------- |
| `npm run lint`                                   | Lint both workspaces                |
| `npm run lint:frontend` / `npm run lint:backend` | Lint a single workspace             |
| `npm run typecheck`                              | Check TypeScript in both workspaces |
| `npm test`                                       | Run all tests                       |
| `npm run test:frontend` / `npm run test:backend` | Run tests for one workspace         |
| `npm run format`                                 | Format project files                |
| `npm run format:check`                           | Check formatting                    |
| `npm run build`                                  | Build the client and server         |

Husky runs lint-staged on pre-commit. Staged TypeScript files are formatted and linted. GitHub Actions runs separate quality jobs in [.github/workflows/quality.yml](./.github/workflows/quality.yml).

The production build job starts the compiled server twice to exercise the combined dashboard and the API-only configuration used on Render. It checks both datasets, all three endpoints, frontend access, CORS and whether both source files stay private. It also checks that starting another server on an occupied port fails.

## Project structure

- `client/` — React application and frontend tests
- `client/src/styles.css` — Tailwind CSS 4 entry point and theme tokens, processed by the Vite plugin
- `client/src/components/ui.ts` — shared Tailwind utilities for dashboard components
- `server/` — Express application and backend tests
- `service-usage.json` — original October dataset
- `service-usage-november.json` — synthetic November demo dataset

## Data handling

The [ER diagram](./docs/er-diagram.md) shows how source rows, service-days, usage records and diagnostics relate. The [proposed PostgreSQL schema](./docs/database-schema.md) maps that model to six tables and includes example queries for totals and missing days. The dashboard runs without a database.

Run `npm run data:check` for October or `npm run data:check -- november` for the demo. Express validates each file separately at startup and keeps both in memory. Both source files are read-only. Row numbers start at 1 in each file.

- Validate calendar dates, service and region names, numeric measurements and request counts. Exclude invalid rows with a reason. Errors must be between zero and the number of requests.
- Keep one copy of each identical record. The second October 12 payments record duplicates row 90.
- Trim and lowercase service names. When distinct rows share a date, service and region, keep a row only if it is the sole one originally using the normalized name. Otherwise set the entire conflicting group aside.
- On October 19 this rule keeps row 147 and excludes row 152 (`Payments-API`). Its intended service is uncertain, so the report leaves a gap for `web-gateway`.
- Preserve both missing latency values as `null`. Retain the October 9 search cost of −$130.28 as a possible credit and flag it for review.

The October dataset yields **239 accepted rows from 241**. Coverage counts each service once per calendar day across regions. It uses recognizable service names and dates from the input, including rows with invalid measurements, to establish the expected range. The report covers **239 of 240 service-days** across eight services from October 1–30, 2026. Missing observations stay missing.

![Service breakdown for eight services with Data quality expanded to explain the missing October 19 web-gateway observation and the two excluded rows](./docs/screenshots/service-breakdown.png)

## Dashboard calculations

The summary and daily series use the same filtered records. The error rate divides total errors by total requests and expresses the result as a percentage. Zero requests produce a `null` rate. Recorded cost includes credits and is summed in cents before conversion to USD.

The daily series covers every calendar day between the first and last recognizable source dates within the selected range. Partial totals include only reported counts. The table lists each missing service and shows the count beside the names.

A recorded zero counts as an observation. When all selected services are missing on a day, the API returns `null` requests. The chart leaves a gap and the table shows **N/A**. If the entire selection has no observations, the dashboard opens the daily table and omits the summary metrics.

The service breakdown reports requests, errors, error rate, cost and missing dates for each selected service. Daily p95 latency is available only when the selection covers one service in one region.

The comparison uses the first and last seven calendar days of the filtered range. A service needs at least 14 days in the range, an observation on every day in both windows and positive total requests in each window. A gap between the windows remains visible in the coverage report.

The dashboard highlights the largest increase of at least **0.5 percentage points** and includes both date windows and their weighted rates. `no-alert` means at least one comparison was possible but none reached the threshold. `insufficient-data` means no service qualified for comparison.

## Future improvement

Store the selected filters in the page URL so an operations lead can share the exact service and date range with a teammate investigating an incident.
