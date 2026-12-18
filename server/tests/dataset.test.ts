import { expect, it } from 'vitest';

import { loadUsageData } from '../src/data.js';

it('reconciles the October source rows with accepted records and service coverage', async () => {
  const { records, diagnostics, coverage } = await loadUsageData();

  expect(records).toHaveLength(239);
  expect(diagnostics).toMatchObject({
    inputRows: 241,
    acceptedRows: 239,
    excludedRows: 2,
    invalid: [],
    duplicates: [{ row: 91, duplicateOf: 90 }],
    conflicts: [{ row: 152, originalService: 'Payments-API', keptRow: 147 }],
    missingLatency: [{ row: 38 }, { row: 114 }],
    negativeCosts: [{ row: 67, cost_usd: -130.28 }],
  });
  expect(coverage).toMatchObject({
    from: '2026-10-01',
    to: '2026-10-30',
    days: 30,
    expectedServiceDays: 240,
    observedServiceDays: 239,
  });
  expect(coverage.byService).toHaveLength(8);
  expect(coverage.byService.filter((entry) => entry.missingDates.length)).toEqual([
    { service: 'web-gateway', observedDays: 29, missingDates: ['2026-10-19'] },
  ]);
});
