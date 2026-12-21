import { describe, expect, it } from 'vitest';

import { calculateMetrics, getDashboardAnalytics } from '../src/analytics.js';
import { processUsageData } from '../src/data.js';

import { usageRow } from './usage-fixture.js';

describe('dashboard metrics', () => {
  it('weights errors by traffic and includes credits to the cent', () => {
    const metrics = calculateMetrics([
      usageRow('search', 1, { requests: 10, errors: 1, cost_usd: 0.3 }),
      usageRow('search', 2, { requests: 90, cost_usd: -0.2 }),
    ]);

    expect(metrics).toEqual({
      totalRequests: 100,
      totalErrors: 1,
      errorRatePercent: 1,
      recordedCostUsd: 0.1,
    });
  });

  it('distinguishes an empty selection from an observed day with zero requests', () => {
    expect(calculateMetrics([])).toBeNull();
    expect(calculateMetrics([usageRow('search', 1, { requests: 0 })])).toEqual({
      totalRequests: 0,
      totalErrors: 0,
      errorRatePercent: null,
      recordedCostUsd: 1,
    });
  });
});

describe('daily traffic and service coverage', () => {
  it('keeps gaps, zero traffic and unavailable latency distinct in calendar order', () => {
    const usage = processUsageData([
      usageRow('search', 3, { requests: 0, p95_ms: null }),
      usageRow('search', 1, { requests: 25 }),
    ]);

    expect(getDashboardAnalytics(usage).daily).toEqual([
      { date: '2026-02-01', requests: 25, p95Ms: 120, missingServices: [] },
      { date: '2026-02-02', requests: null, p95Ms: null, missingServices: ['search'] },
      { date: '2026-02-03', requests: 0, p95Ms: null, missingServices: [] },
    ]);
  });

  it('reconciles partial daily totals with the breakdown and omits a combined p95', () => {
    const usage = processUsageData([
      usageRow('search', 1, { requests: 10, errors: 1 }),
      usageRow('search', 2, { requests: 40 }),
      usageRow('billing', 1, { requests: 50, errors: 2 }),
    ]);
    const dashboard = getDashboardAnalytics(usage);

    expect(dashboard.metrics).toEqual({
      totalRequests: 100,
      totalErrors: 3,
      errorRatePercent: 3,
      recordedCostUsd: 3,
    });
    expect(dashboard.daily).toEqual([
      { date: '2026-02-01', requests: 60, missingServices: [] },
      { date: '2026-02-02', requests: 40, missingServices: ['billing'] },
    ]);
    expect(dashboard.serviceBreakdown).toMatchObject([
      {
        service: 'billing',
        metrics: { totalRequests: 50, errorRatePercent: 4, recordedCostUsd: 1 },
        coverage: { expectedDays: 2, observedDays: 1, missingDates: ['2026-02-02'] },
      },
      {
        service: 'search',
        metrics: { totalRequests: 50, errorRatePercent: 2, recordedCostUsd: 2 },
        coverage: { expectedDays: 2, observedDays: 2, missingDates: [] },
      },
    ]);
  });

  it('sums multiple regions without averaging their p95 or double counting a day', () => {
    const usage = processUsageData([
      usageRow('search', 1, { requests: 60, p95_ms: 80 }),
      usageRow('search', 1, { region: 'eu-west-1', requests: 40, p95_ms: 240 }),
    ]);
    const { daily, serviceBreakdown } = getDashboardAnalytics(usage);

    expect(daily).toEqual([{ date: '2026-02-01', requests: 100, missingServices: [] }]);
    expect(serviceBreakdown).toMatchObject([
      { metrics: { totalRequests: 100 }, coverage: { expectedDays: 1, observedDays: 1 } },
    ]);
  });
});

// Each week has one 400-request day and six 100-request days.
function fortnight(service: string, lastErrors: number) {
  return [
    usageRow(service, 1, { requests: 400, errors: 2 }),
    ...Array.from({ length: 12 }, (_, index) => usageRow(service, index + 2, { requests: 100 })),
    usageRow(service, 14, { requests: 400, errors: lastErrors }),
  ];
}

describe('error-rate insight', () => {
  it('flags the exact 0.5 percentage point increase across two weighted weeks', () => {
    const usage = processUsageData(fortnight('search', 7));

    expect(getDashboardAnalytics(usage).insight).toEqual({
      status: 'increase',
      service: 'search',
      comparedServices: 1,
      thresholdPercentagePoints: 0.5,
      changePercentagePoints: 0.5,
      errorRateRatio: 3.5,
      first: {
        from: '2026-02-01',
        to: '2026-02-07',
        totalRequests: 1000,
        totalErrors: 2,
        errorRatePercent: 0.2,
      },
      last: {
        from: '2026-02-08',
        to: '2026-02-14',
        totalRequests: 1000,
        totalErrors: 7,
        errorRatePercent: 0.7,
      },
    });
  });

  it('compares weekly rates when the two weeks have different request volumes', () => {
    const rows = fortnight('search', 14);
    rows[13] = usageRow('search', 14, { requests: 1400, errors: 14 });
    const { insight } = getDashboardAnalytics(processUsageData(rows));

    expect(insight).toMatchObject({ status: 'increase', errorRateRatio: 3.5 });
  });

  it('reports an increase without a multiplier when the first week had no errors', () => {
    const rows = fortnight('search', 7);
    rows[0] = usageRow('search', 1, { requests: 400, errors: 0 });
    const { insight } = getDashboardAnalytics(processUsageData(rows));

    expect(insight).toMatchObject({
      status: 'increase',
      first: { errorRatePercent: 0 },
      last: { errorRatePercent: 0.7 },
      errorRateRatio: null,
    });
  });

  it('ranks only eligible services and respects the selected service', () => {
    const usage = processUsageData([
      ...fortnight('billing', 7),
      ...fortnight('search', 10),
      ...fortnight('payments', 90).filter((row) => row.date !== '2026-02-10'),
    ]);

    expect(getDashboardAnalytics(usage).insight).toMatchObject({
      status: 'increase',
      service: 'search',
      comparedServices: 2,
      changePercentagePoints: 0.8,
    });
    expect(getDashboardAnalytics(usage, { service: 'billing' }).insight).toMatchObject({
      service: 'billing',
      comparedServices: 1,
      changePercentagePoints: 0.5,
    });
    const selected = getDashboardAnalytics(usage, { service: ['billing', 'payments'] });
    expect(selected.insight).toMatchObject({ service: 'billing', comparedServices: 1 });
  });

  it('allows a gap between windows and reports no alert below the threshold', () => {
    const usage = processUsageData([
      ...Array.from({ length: 7 }, (_, i) => usageRow('search', i + 1, { errors: 2 })),
      ...Array.from({ length: 7 }, (_, i) => usageRow('search', i + 9, { errors: 6 })),
    ]);
    const { insight, serviceBreakdown } = getDashboardAnalytics(usage);

    expect(insight).toMatchObject({ status: 'no-alert', comparedServices: 1 });
    expect(serviceBreakdown).toMatchObject([
      {
        coverage: { missingDates: ['2026-02-08'] },
        comparison: { status: 'compared', changePercentagePoints: 0.4 },
      },
    ]);
  });

  it('requires 14 calendar days after filtering', () => {
    const usage = processUsageData(fortnight('search', 7));
    const result = getDashboardAnalytics(usage, { from: '2026-02-02' });

    expect(result.insight).toMatchObject({ status: 'insufficient-data', comparedServices: 0 });
    expect(result.serviceBreakdown).toMatchObject([
      { comparison: { status: 'insufficient-data', reason: 'range-too-short' } },
    ]);
  });

  it.each(['2026-02-04', '2026-02-11'])('rejects a comparison missing %s', (date) => {
    const usage = processUsageData(fortnight('search', 7).filter((row) => row.date !== date));
    const { insight, serviceBreakdown } = getDashboardAnalytics(usage);

    expect(insight).toMatchObject({ status: 'insufficient-data', comparedServices: 0 });
    expect(serviceBreakdown).toMatchObject([
      { comparison: { status: 'insufficient-data', reason: 'incomplete-coverage' } },
    ]);
  });

  it('cannot compare a fully observed week with zero traffic', () => {
    const usage = processUsageData([
      ...Array.from({ length: 7 }, (_, i) => usageRow('search', i + 1, { requests: 0 })),
      ...fortnight('search', 7).slice(7),
    ]);
    const { insight, serviceBreakdown } = getDashboardAnalytics(usage);

    expect(insight).toMatchObject({ status: 'insufficient-data', comparedServices: 0 });
    expect(serviceBreakdown).toMatchObject([
      { comparison: { status: 'insufficient-data', reason: 'zero-requests' } },
    ]);
  });
});
