# Service Usage Dashboard database schema

The dashboard currently reads [service-usage.json](./service-usage.json) into memory. This **proposed PostgreSQL schema** maps the [ER diagram](./er-diagram.md) to six tables for a single dataset. Running the application requires no database setup.

## Tables and keys

| Table          | One row represents                                          | Primary key                   |
| -------------- | ----------------------------------------------------------- | ----------------------------- |
| `source_row`   | An original JSON array element, including rejected input    | `row_no`                      |
| `service`      | A normalized service name                                   | `service`                     |
| `region`       | A trimmed region name                                       | `region`                      |
| `service_day`  | One expected day for one service, even when data is missing | `service, usage_date`         |
| `usage_record` | An accepted observation for one service, date and region    | `service, usage_date, region` |
| `diagnostic`   | One type of finding about one source row                    | `row_no, category`            |

The distinction between `service_day` and `usage_record` preserves gaps. On October 19, 2026, `web-gateway` has an expected day with no observation. A row with zero requests would count as an observed day.

## PostgreSQL definitions

### Source and coverage

`row_no` starts at 1 and identifies a row within the supplied file. The original file remains the byte-for-byte source. The database stores the parsed JSON value.

```sql
CREATE SCHEMA dashboard;

CREATE TABLE dashboard.source_row (
    row_no integer PRIMARY KEY CHECK (row_no > 0),
    payload jsonb NOT NULL
);

CREATE TABLE dashboard.service (
    service text PRIMARY KEY,
    CHECK (service <> '' AND service = lower(btrim(service)))
);

CREATE TABLE dashboard.region (
    region text PRIMARY KEY,
    CHECK (region <> '' AND region = btrim(region))
);

CREATE TABLE dashboard.service_day (
    service text NOT NULL REFERENCES dashboard.service (service),
    usage_date date NOT NULL,
    PRIMARY KEY (service, usage_date)
);
```

### Accepted observations

The JSON field `date` maps to `usage_date`. The other six measurement and identity fields retain their source names. The unique `row_no` reference lets reviewers trace each accepted observation back to its source.

```sql
CREATE TABLE dashboard.usage_record (
    service text NOT NULL,
    usage_date date NOT NULL,
    region text NOT NULL REFERENCES dashboard.region (region),
    row_no integer NOT NULL UNIQUE REFERENCES dashboard.source_row (row_no),
    requests bigint NOT NULL CHECK (requests BETWEEN 0 AND 9007199254740991),
    errors bigint NOT NULL,
    p95_ms double precision CHECK (p95_ms >= 0 AND p95_ms < 'Infinity'::double precision),
    cost_usd numeric(18, 2) NOT NULL CHECK (cost_usd <> 'NaN'::numeric),
    PRIMARY KEY (service, usage_date, region),
    CHECK (errors BETWEEN 0 AND requests),
    FOREIGN KEY (service, usage_date)
        REFERENCES dashboard.service_day (service, usage_date)
);
```

- The request limit matches JavaScript's largest safe integer. Errors cannot exceed requests.
- `p95_ms` is nullable. A missing percentile leaves the other measurements usable.
- `cost_usd` stores signed amounts to the cent. The October 9 search record retains its possible credit of −$130.28.
- The primary key supports lookups by service and date range. An additional index on `usage_date` may help if date-only queries become expensive on larger datasets.

### Data-quality findings

The category names match the diagnostic groups in the [data loader](./server/src/data.ts). A row can have several findings and at most one exclusion reason.

```sql
CREATE TABLE dashboard.diagnostic (
    row_no integer NOT NULL REFERENCES dashboard.source_row (row_no),
    category text NOT NULL CHECK (category IN (
        'invalid', 'duplicates', 'conflicts',
        'normalizedNames', 'missingLatency', 'negativeCosts'
    )),
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    PRIMARY KEY (row_no, category),
    CHECK (jsonb_typeof(details) = 'object')
);

CREATE UNIQUE INDEX diagnostic_one_exclusion_per_row
    ON dashboard.diagnostic (row_no)
    WHERE category IN ('invalid', 'duplicates', 'conflicts');
```

For example, row 91 has category `duplicates` and details `{"duplicateOf": 90}`. Row 152 has category `conflicts` with `{"relatedRows": [147], "keptRow": 147}`. It also has a `normalizedNames` finding because its original spelling was `Payments-API`.

## Import rules

An importer would reuse the existing [validation and conflict rules](./server/src/data.ts) and write the snapshot in one transaction.

1. Preserve every input element and its one-based position in `source_row`.
2. Build the [coverage calendar](./server/src/coverage.ts) from recognizable service names and valid dates, including rows with invalid measurements. Insert each normalized name into `service`, then populate `service_day` for every service and every date in the inclusive range.
3. Remove exact copies by comparing all seven validated fields before normalization. For a collision after normalization, keep the sole candidate whose original service spelling already matches the normalized name. If there is no unique match, quarantine the whole group.
4. Insert each distinct trimmed region into `region`. When inserting accepted records into `usage_record`, retain the source row number from the loader's candidate object.
5. Save all findings in `diagnostic`. Before committing, confirm that each input row has exactly one outcome, either one accepted record or one exclusion. Warnings can accompany either outcome.

## Example queries

### Dashboard totals

Calculate the weighted error rate from summed counts. A zero request total produces a null rate. The dashboard rounds the percentage for display.

```sql
SELECT
    sum(requests) AS total_requests,
    sum(errors) AS total_errors,
    100.0 * sum(errors) / NULLIF(sum(requests), 0) AS error_rate_percent,
    sum(cost_usd) AS recorded_cost_usd
FROM dashboard.usage_record
WHERE usage_date BETWEEN DATE '2026-10-01' AND DATE '2026-10-30';
```

### Missing service-days

One accepted observation in any region satisfies coverage for the day.

```sql
SELECT d.service, d.usage_date
FROM dashboard.service_day AS d
WHERE NOT EXISTS (
    SELECT 1
    FROM dashboard.usage_record AS u
    WHERE u.service = d.service AND u.usage_date = d.usage_date
)
ORDER BY d.usage_date, d.service;
```

For the supplied October dataset, the [regression tests](./server/tests/dataset.test.ts) expect **239 accepted rows from 241 inputs**, **239 of 240 service-days**, **44,229,319 requests**, **167,518 errors**, a **0.38%** displayed error rate and **$16,582.97** in recorded cost. The only missing service-day is `web-gateway` on October 19.
