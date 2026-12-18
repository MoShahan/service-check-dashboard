---
name: dashboard-analytics
description: Implement or verify server-side dashboard metrics, filtered time series, service breakdowns and alerts for worsening error rates.
---

# Calculate dashboard metrics

Use the accepted `UsageRecord` values from [the loader](../../../server/src/data.ts). Keep calculations in pure TypeScript functions that accept a record set and filters. Apply the same service, search and inclusive date constraints before building the cards, daily series, table and insight.

## Reconcile the views

- Sum requests. Compute error rate as `100 × sum(errors) / sum(requests)`. A zero denominator produces an unavailable rate. Carry full precision until presentation.
- Sum recorded USD in integer cents, including flagged credits. Make the response unit clear to the client.
- Group by calendar date without shifting time zones. Distinguish an observed zero from missing traffic. Flag partial coverage when an aggregate lacks some services.
- Show daily `p95_ms` for an individual source series. A global percentile cannot be reconstructed by averaging the supplied daily percentiles.

The unfiltered October reference totals are **44,229,319 requests**, **167,518 errors** and **$16,582.97**. Per-service and daily totals should reconcile with the cards. Keep example totals out of application logic. Follow the [ESLint-only default](../../../AGENTS.md#routine-checks) for routine edits.

## Identify a change worth investigating

Compare each service's first and last seven calendar days in the selected range. Require two non-overlapping windows, coverage on each day in both windows and positive total requests in each window. Use the same weighted error-rate formula in both windows.

Flag a rise of at least **0.5 percentage points**. Show the largest supported increase with the dates, both rates and the absolute change. Distinguish insufficient evidence from a comparison where no service reached the threshold. Avoid diagnosing a cause from the trend alone.
