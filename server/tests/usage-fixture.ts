import type { UsageRecord } from '../src/data.js';

export function usageRow(
  service: string,
  day: number,
  measurements: Partial<Omit<UsageRecord, 'service' | 'date'>> = {},
) {
  return Object.freeze({
    service,
    date: `2026-02-${String(day).padStart(2, '0')}`,
    region: 'ap-south-1',
    requests: 1000,
    errors: 0,
    p95_ms: 120,
    cost_usd: 1,
    ...measurements,
  } satisfies UsageRecord);
}
