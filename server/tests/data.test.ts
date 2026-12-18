import { describe, expect, it } from 'vitest';

import { processUsageData } from '../src/data.js';

import type { UsageRecord } from '../src/data.js';

function payment(overrides: Partial<UsageRecord> = {}) {
  return Object.freeze({
    date: '2026-10-19',
    service: 'payments-api',
    region: 'ap-south-1',
    requests: 100,
    errors: 2,
    p95_ms: 180,
    cost_usd: 12.5,
    ...overrides,
  } satisfies UsageRecord);
}

describe('service identity and duplicate handling', () => {
  it('normalizes a service without mutating its source or losing the original spelling', () => {
    const original = payment({ service: '  Payments-API  ' });
    const { records, diagnostics } = processUsageData(Object.freeze([original]));

    expect(records).toEqual([payment()]);
    expect(diagnostics.normalizedNames).toMatchObject([
      { row: 1, originalService: '  Payments-API  ', service: 'payments-api' },
    ]);
  });

  it('counts an exact duplicate once and links it to the first source row', () => {
    const original = payment({ date: '2026-10-12' });
    const duplicate = Object.freeze({ ...original });
    const { records, diagnostics } = processUsageData([original, payment(), duplicate]);

    expect(records).toEqual([original, payment()]);
    expect(diagnostics.duplicates).toMatchObject([{ row: 3, duplicateOf: 1 }]);
    expect(diagnostics.conflicts).toEqual([]);
    expect(diagnostics.excludedRows).toBe(1);
  });

  const canonical = payment();
  const conflicting = payment({ service: 'Payments-API', requests: 600 });

  it.each([
    { rows: [canonical, conflicting], keptRow: 1, excludedRow: 2 },
    { rows: [conflicting, canonical], keptRow: 2, excludedRow: 1 },
  ])('keeps the sole canonical spelling in row $keptRow', ({ rows, keptRow, excludedRow }) => {
    const { records, diagnostics } = processUsageData(rows);

    expect(records).toEqual([canonical]);
    expect(diagnostics.conflicts).toMatchObject([
      { row: excludedRow, originalService: 'Payments-API', keptRow, relatedRows: [keptRow] },
    ]);
    expect(diagnostics.duplicates).toEqual([]);
  });

  it('quarantines both measurements when neither has a stronger claim', () => {
    const { records, diagnostics } = processUsageData([payment(), payment({ errors: 3 })]);

    expect(records).toEqual([]);
    expect(diagnostics.conflicts).toMatchObject([
      { row: 1, relatedRows: [2], keptRow: null },
      { row: 2, relatedRows: [1], keptRow: null },
    ]);
    expect(diagnostics.excludedRows).toBe(2);
  });
});

describe('measurement quality', () => {
  it('preserves null latency and all other measurements', () => {
    const row = payment({ p95_ms: null });
    const { records, diagnostics } = processUsageData([row]);

    expect(records).toEqual([row]);
    expect(diagnostics.missingLatency).toMatchObject([{ row: 1 }]);
    expect(diagnostics.excludedRows).toBe(0);
  });

  it('flags a negative cost while keeping its original sign and amount', () => {
    const row = payment({ service: 'search', cost_usd: -130.28 });
    const { records, diagnostics } = processUsageData([row]);

    expect(records).toEqual([row]);
    expect(diagnostics.negativeCosts).toMatchObject([
      { row: 1, service: 'search', cost_usd: -130.28 },
    ]);
    expect(diagnostics.excludedRows).toBe(0);
  });

  it('treats recorded zeros as valid observations', () => {
    const row = payment({ requests: 0, errors: 0, p95_ms: 0, cost_usd: 0 });
    const { records, diagnostics, coverage } = processUsageData([row]);

    expect(records).toEqual([row]);
    expect(diagnostics.missingLatency).toEqual([]);
    expect(diagnostics.negativeCosts).toEqual([]);
    expect(coverage.observedServiceDays).toBe(1);
  });

  it.each([
    { field: 'date', value: '2026-02-29' },
    { field: 'service', value: '  ' },
    { field: 'region', value: '' },
    { field: 'requests', value: -1 },
    { field: 'requests', value: 5.5 },
    { field: 'errors', value: -1 },
    { field: 'errors', value: 101 },
    { field: 'p95_ms', value: -1 },
    { field: 'p95_ms', value: undefined },
    { field: 'cost_usd', value: Infinity },
  ])('excludes $field = $value and identifies the bad source row', ({ field, value }) => {
    const invalid = Object.freeze({ ...payment(), [field]: value });
    const { records, diagnostics } = processUsageData([payment(), invalid]);

    expect(records).toEqual([payment()]);
    expect(diagnostics.invalid).toHaveLength(1);
    expect(diagnostics.invalid[0]?.row).toBe(2);
    expect(diagnostics.invalid[0]?.reason).toContain(field);
  });
});

describe('service-day coverage', () => {
  it('leaves the web-gateway gap visible instead of reassigning a conflicting payment', () => {
    const gateway = payment({ date: '2026-10-18', service: 'web-gateway' });
    const { coverage } = processUsageData([
      gateway,
      payment({ date: '2026-10-18' }),
      payment(),
      payment({ service: 'Payments-API', requests: 600 }),
    ]);

    expect(coverage.expectedServiceDays).toBe(4);
    expect(coverage.observedServiceDays).toBe(3);
    expect(coverage.byService).toContainEqual({
      service: 'web-gateway',
      observedDays: 1,
      missingDates: ['2026-10-19'],
    });
  });

  it('keeps distinct regions but counts one service-day across them', () => {
    const rows = [payment(), payment({ region: 'eu-west-1' })];
    const { records, coverage } = processUsageData(rows);

    expect(records).toEqual(rows);
    expect(coverage.observedServiceDays).toBe(1);
  });

  it('includes absent dates and days with invalid measurements in the expected range', () => {
    const rejected = payment({ date: '2026-10-21', errors: 101 });
    const { coverage } = processUsageData([payment(), rejected]);

    expect(coverage.expectedServiceDays).toBe(3);
    expect(coverage.byService[0]?.missingDates).toEqual(['2026-10-20', '2026-10-21']);
  });
});
