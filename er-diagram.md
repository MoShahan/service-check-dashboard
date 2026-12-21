# Service Usage Dashboard ER diagram

Each accepted usage record describes **one service in one region on one calendar day**. Express reads [service-usage.json](./service-usage.json) at startup and builds the model in memory. The diagram shows logical relationships. The application uses no database.

```mermaid
erDiagram
    SERVICE ||--|{ SERVICE_DAY : "is expected on"
    SERVICE_DAY ||--o{ USAGE_RECORD : "has observations"
    REGION ||--o{ USAGE_RECORD : "groups observations"
    SOURCE_ROW ||..o| USAGE_RECORD : "yields"
    SOURCE_ROW ||--o{ DIAGNOSTIC : "triggers"

    SERVICE {
        string service PK "Trimmed lowercase name"
    }

    SERVICE_DAY {
        string service PK, FK
        date date PK "YYYY-MM-DD"
    }

    REGION {
        string region PK "Trimmed region name"
    }

    USAGE_RECORD {
        string service PK, FK
        date date PK, FK
        string region PK, FK
        int requests "Zero or more"
        int errors "Between zero and requests"
        number p95_ms "Nullable latency in milliseconds"
        number cost_usd "Signed USD amount"
    }

    SOURCE_ROW {
        int row PK "One-based position in the JSON array"
        json value "Original input"
    }

    DIAGNOSTIC {
        int row PK, FK
        string category PK "Diagnostic group"
    }
```

## How to read the relationships

- **Keys.** `PK` marks a primary key and `FK` marks a foreign key. Together, `service`, `date` and `region` uniquely identify an accepted usage record.
- **Cardinality.** `||` means exactly one, `o|` zero or one, `|{` one or more, and `o{` zero or more. The dashed line shows how a source row can yield one accepted record or none. Its row number is available to diagnostics during processing.
- **Coverage.** A service has one expected service-day for every date in the source range. A service-day with no accepted records is missing. One or more regional observations count as one observed day, even when requests are zero.
- **Uniqueness.** The [loader](./server/src/data.ts) removes exact duplicates before grouping records by normalized service, date and region. When measurements conflict, it keeps the sole row whose original service name already matches the normalized name. If there is no unique match, it excludes the entire group.
- **Diagnostics.** A source row can produce several findings. The loader groups them under `invalid`, `duplicates`, `conflicts`, `normalizedNames`, `missingLatency` and `negativeCosts`. Missing latency and negative cost alone leave the record eligible for totals.

## October example

On October 19, the loader kept row 147 for `payments-api` and set aside row 152, labeled `Payments-API`. No accepted record exists for `web-gateway` that day. Across eight services and 30 days, [coverage](./server/src/coverage.ts) therefore reports **239 of 240 service-days**.

The [analytics module](./server/src/analytics.ts) calculates the dashboard totals, daily series, service breakdown and weekly comparison from the filtered records. These results are computed on request.
