import { expect, it } from 'vitest';

import { getDashboardAnalytics } from '../src/analytics.js';
import { loadUsageData } from '../src/data.js';

const usage = await loadUsageData();

it('separates November demo exclusions from accepted observations and regional rows', async () => {
  const demo = await loadUsageData('november');
  const { diagnostics, coverage } = demo;
  expect(coverage).toMatchObject({
    from: '2026-11-01',
    to: '2026-11-30',
    days: 30,
    expectedServiceDays: 300,
    observedServiceDays: 235,
  });
  expect(coverage.byService).toHaveLength(10);
  expect(diagnostics).toMatchObject({ inputRows: 289, acceptedRows: 240, excludedRows: 49 });
  expect(diagnostics.duplicates).toHaveLength(15);
  expect(diagnostics.invalid).toHaveLength(12);
  expect(diagnostics.conflicts).toHaveLength(22);
  expect(diagnostics.conflicts.filter((row) => row.keptRow === null)).toHaveLength(14);
  expect(diagnostics.negativeCosts).toHaveLength(5);
  expect(diagnostics.missingLatency).toHaveLength(26);
  expect(demo.records.every((row) => row.date.startsWith('2026-11-'))).toBe(true);
  expect(usage.records.every((row) => row.date.startsWith('2026-10-'))).toBe(true);
});

it('distinguishes November gaps, zero traffic, partial days and a checkout error spike', async () => {
  const demo = await loadUsageData('november');
  const { daily, metrics, insight } = getDashboardAnalytics(demo);
  expect(daily).toHaveLength(30);
  expect(daily.filter((day) => day.requests === null).map((day) => day.date)).toEqual([
    '2026-11-12',
    '2026-11-13',
  ]);
  expect(daily[11]?.missingServices).toHaveLength(10);
  expect(daily[13]).toEqual({ date: '2026-11-14', requests: 0, missingServices: [] });
  expect(daily[17]).toMatchObject({ date: '2026-11-18', requests: 0 });
  expect(daily[17]?.missingServices).toHaveLength(8);
  expect(metrics?.totalErrors).toBeGreaterThan(167_518);
  expect(insight).toMatchObject({ status: 'increase', service: 'checkout-api' });
  const outage = getDashboardAnalytics(demo, {
    service: 'web-gateway',
    from: '2026-11-19',
    to: '2026-11-19',
  });
  expect(outage.metrics?.errorRatePercent).toBe(100);
});

it('reconciles the October source rows with accepted records and service coverage', () => {
  const { records, diagnostics, coverage } = usage;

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

it('reconciles October totals across the summary, daily traffic and service breakdown', () => {
  const { metrics, daily, serviceBreakdown } = getDashboardAnalytics(usage);
  const totalRequests = 44_229_319;
  const totalErrors = 167_518;
  const recordedCostUsd = 16_582.97;

  expect(metrics).toEqual({
    totalRequests,
    totalErrors,
    recordedCostUsd,
    errorRatePercent: (100 * totalErrors) / totalRequests,
  });
  expect(daily).toHaveLength(30);
  expect(daily.reduce((sum, day) => sum + (day.requests ?? 0), 0)).toBe(totalRequests);
  expect(daily.filter((day) => day.missingServices.length)).toMatchObject([
    { date: '2026-10-19', missingServices: ['web-gateway'] },
  ]);

  const services = serviceBreakdown.map((row) => row.metrics).filter((item) => item !== null);
  expect(services).toHaveLength(8);
  expect(services.reduce((sum, row) => sum + row.totalRequests, 0)).toBe(totalRequests);
  expect(services.reduce((sum, row) => sum + row.totalErrors, 0)).toBe(totalErrors);
  const serviceCost = services.reduce((sum, row) => sum + row.recordedCostUsd, 0);
  expect(serviceCost).toBeCloseTo(recordedCostUsd, 2);
});

it('identifies search as the largest October increase using both complete weeks', () => {
  const { insight } = getDashboardAnalytics(usage);

  expect(insight).toMatchObject({
    status: 'increase',
    service: 'search',
    comparedServices: 8,
    first: { from: '2026-10-01', to: '2026-10-07' },
    last: { from: '2026-10-24', to: '2026-10-30' },
  });
});
