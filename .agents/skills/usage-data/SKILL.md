---
name: usage-data
description: Validate or debug the dashboard's read-only usage records, duplicate handling, service identities, coverage gaps and data-quality diagnostics.
---

# Trace a usage record

Start in [data.ts](../../../server/src/data.ts) and [coverage.ts](../../../server/src/coverage.ts). Run `npm run data:check` only when the user requests a data report. Keep `service-usage.json` byte-for-byte unchanged. Use small arrays as fixtures for `processUsageData`.

## Follow the processing order

1. Preserve the original one-based row number. Validate calendar dates, nonblank names, finite measurements and nonnegative integer counts. Reject rows where errors exceed requests. Record the reason for each exclusion.
2. Compare all seven validated fields before changing the service spelling. Report each exact duplicate against the first matching source row.
3. Group remaining candidates by date, trimmed lowercase service and trimmed region. Within a collision, keep a candidate only when exactly one original service spelling already matches the normalized name. Quarantine all tied candidates. Reordering the input must preserve the accepted measurements.
4. Keep `null` latency and negative costs on accepted rows. Flag them separately. A negative amount may be a credit. Preserve the sign and avoid claiming a confirmed cause.
5. Derive the expected calendar from recognizable source dates and services, including rows rejected for bad measurements. Count accepted service-days once across regions. Leave missing dates visible.

## Reconcile the result

For the supplied October file, [the dataset test](../../../server/tests/dataset.test.ts) expects 241 source rows, 239 accepted rows and 239 of 240 service-days. Row 91 duplicates row 90. Row 152 conflicts with row 147. Leave the October 19 `web-gateway` gap unresolved.

Check that accepted, invalid, duplicate and quarantined counts sum to the input count. Normalization and measurement warnings can overlap those categories. Use these counts as regression expectations only.
