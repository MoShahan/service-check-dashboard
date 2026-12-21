import { z } from 'zod';

import type { UsageRecord } from './data.js';

type ServiceCoverage = {
  service: string;
  observedDays: number;
  missingDates: readonly string[];
};

type AnalyticsInput = {
  records: readonly UsageRecord[];
  coverage: {
    calendar: readonly string[];
    byService: readonly ServiceCoverage[];
  };
};

type UsageSelection = {
  records: readonly UsageRecord[];
  dates: readonly string[];
  services: readonly ServiceCoverage[];
};

type DailyUsage = {
  date: string;
  requests: number | null;
  p95Ms?: number | null;
  missingServices: string[];
};

const windowDays = 7;
const thresholdPercentagePoints = 0.5;

const serviceName = z.string().trim().toLowerCase();
const filterSchema = z
  .strictObject({
    service: z
      .union([serviceName, z.array(serviceName).min(1)])
      .transform((names) => new Set(typeof names === 'string' ? [names] : names))
      .optional(),
    search: z.string().trim().toLowerCase().optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    message: 'End date must be on or after the start date',
  });

export type DashboardFilters = z.input<typeof filterSchema>;

export function filterUsage(
  { records, coverage }: AnalyticsInput,
  filters: unknown = {},
): UsageSelection {
  const available = new Set(coverage.byService.map((item) => item.service));
  const {
    service: selectedNames,
    search,
    from,
    to,
  } = filterSchema
    .refine(({ service }) => !service || [...service].every((name) => available.has(name)), {
      path: ['service'],
      message: 'Unknown service',
    })
    .parse(filters);

  // Select services before filtering dates so a missing service-day stays visible.
  const services = coverage.byService.filter(
    ({ service }) =>
      (!selectedNames || selectedNames.has(service)) && (!search || service.includes(search)),
  );
  const names = new Set(services.map((item) => item.service));
  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const dates = services.length ? coverage.calendar.filter(inRange) : [];
  const selected = records.filter((row) => names.has(row.service) && inRange(row.date));

  return { records: selected, services, dates };
}

export function calculateMetrics(records: readonly UsageRecord[]) {
  if (records.length === 0) return null;

  let totalRequests = 0;
  let totalErrors = 0;
  let costCents = 0;
  for (const row of records) {
    totalRequests += row.requests;
    totalErrors += row.errors;
    costCents += Math.round(row.cost_usd * 100);
  }

  return {
    totalRequests,
    totalErrors,
    errorRatePercent: totalRequests === 0 ? null : (100 * totalErrors) / totalRequests,
    recordedCostUsd: costCents / 100,
  };
}

export function aggregateDaily({ records, dates, services }: UsageSelection): DailyUsage[] {
  const requestsByDate = new Map<string, number>();
  // A daily percentile belongs to one service in one region.
  const singleSeries =
    services.length === 1 && new Set(records.map((row) => row.region)).size === 1;
  const latencyByDate = new Map<string, number | null>();
  for (const { date, requests, p95_ms } of records) {
    requestsByDate.set(date, (requestsByDate.get(date) ?? 0) + requests);
    if (singleSeries) latencyByDate.set(date, p95_ms);
  }

  return dates.map((date) => ({
    date,
    requests: requestsByDate.get(date) ?? null,
    ...(singleSeries ? { p95Ms: latencyByDate.get(date) ?? null } : {}),
    missingServices: services
      .filter(({ missingDates }) => missingDates.includes(date))
      .map(({ service }) => service),
  }));
}

function summarizeWindow(records: readonly UsageRecord[], dates: readonly string[]) {
  const from = dates.at(0);
  const to = dates.at(-1);
  if (!from || !to) return null;

  const metrics = calculateMetrics(records.filter((row) => row.date >= from && row.date <= to));
  if (!metrics || metrics.errorRatePercent === null) return null;

  const { totalRequests, totalErrors, errorRatePercent } = metrics;
  return { from, to, totalRequests, totalErrors, errorRatePercent };
}

function compareErrorRates(
  records: readonly UsageRecord[],
  dates: readonly string[],
  missingDates: readonly string[],
) {
  if (dates.length < 2 * windowDays) {
    return { status: 'insufficient-data', reason: 'range-too-short' } as const;
  }

  const start = dates.slice(0, windowDays);
  const end = dates.slice(-windowDays);
  if (missingDates.some((date) => start.includes(date) || end.includes(date))) {
    return { status: 'insufficient-data', reason: 'incomplete-coverage' } as const;
  }

  const first = summarizeWindow(records, start);
  const last = summarizeWindow(records, end);
  if (!first || !last) {
    return { status: 'insufficient-data', reason: 'zero-requests' } as const;
  }

  // Subtract the fractions before division so a rise from 0.2% to 0.7% meets the 0.5 threshold.
  const difference =
    last.totalErrors * first.totalRequests - first.totalErrors * last.totalRequests;
  const changePercentagePoints = (100 * difference) / (first.totalRequests * last.totalRequests);
  return { status: 'compared', first, last, changePercentagePoints } as const;
}

export function getServiceBreakdown({ records, services, dates }: UsageSelection) {
  if (!dates.length) return [];

  const selectedDates = new Set(dates);
  const byService = new Map<string, UsageRecord[]>();
  for (const row of records) {
    const group = byService.get(row.service) ?? [];
    group.push(row);
    byService.set(row.service, group);
  }

  return services.map((item) => {
    const rows = byService.get(item.service) ?? [];
    const missingDates = item.missingDates.filter((date) => selectedDates.has(date));
    return {
      service: item.service,
      metrics: calculateMetrics(rows),
      coverage: {
        expectedDays: dates.length,
        observedDays: dates.length - missingDates.length,
        missingDates,
      },
      comparison: compareErrorRates(rows, dates, missingDates),
    };
  });
}

function getInsight(breakdown: ReturnType<typeof getServiceBreakdown>) {
  const eligible = breakdown.flatMap(({ service, comparison }) => {
    if (comparison.status !== 'compared') return [];
    const { first, last, changePercentagePoints } = comparison;
    return [{ service, first, last, changePercentagePoints }];
  });
  const summary = { comparedServices: eligible.length, thresholdPercentagePoints };
  const strongest = eligible.sort((a, b) => b.changePercentagePoints - a.changePercentagePoints)[0];

  if (!strongest) return { status: 'insufficient-data', ...summary } as const;
  if (strongest.changePercentagePoints < thresholdPercentagePoints) {
    return { status: 'no-alert', ...summary } as const;
  }
  const { first, last } = strongest;
  const errorRateRatio =
    first.totalErrors === 0
      ? null
      : (last.totalErrors * first.totalRequests) / (first.totalErrors * last.totalRequests);
  return { status: 'increase', ...summary, ...strongest, errorRateRatio } as const;
}

export function getDashboardAnalytics(dataset: AnalyticsInput, filters: unknown = {}) {
  const selection = filterUsage(dataset, filters);
  const serviceBreakdown = getServiceBreakdown(selection);
  return {
    metrics: calculateMetrics(selection.records),
    daily: aggregateDaily(selection),
    serviceBreakdown,
    insight: getInsight(serviceBreakdown),
  };
}
