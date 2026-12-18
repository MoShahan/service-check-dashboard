import { z } from 'zod';

import { calendarDates } from './coverage.js';

import type { processUsageData, UsageRecord } from './data.js';

type UsageDataset = Pick<ReturnType<typeof processUsageData>, 'records' | 'coverage'>;

const filterSchema = z
  .strictObject({
    service: z.string().trim().min(1).toLowerCase().optional(),
    search: z.string().trim().toLowerCase().optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    message: 'End date must be on or after the start date',
  });

export type DashboardFilters = z.input<typeof filterSchema>;

export function filterUsage({ records, coverage }: UsageDataset, filters: DashboardFilters = {}) {
  const { service, search, from, to } = filterSchema
    .refine(
      (query) =>
        !query.service || coverage.byService.some((item) => item.service === query.service),
      { path: ['service'], message: 'Unknown service' },
    )
    .parse(filters);

  // Select services before filtering dates so a missing service-day stays visible.
  const services = coverage.byService.filter(
    (item) => (!service || item.service === service) && (!search || item.service.includes(search)),
  );
  const names = new Set(services.map((item) => item.service));
  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const dates = services.length ? calendarDates(coverage.from, coverage.to).filter(inRange) : [];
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

export function aggregateDaily({ records, dates, services }: ReturnType<typeof filterUsage>) {
  const requestsByDate = new Map<string, number>();
  for (const { date, requests } of records) {
    requestsByDate.set(date, (requestsByDate.get(date) ?? 0) + requests);
  }

  return dates.map((date) => ({
    date,
    requests: requestsByDate.get(date) ?? null,
    missingServices: services
      .filter(({ missingDates }) => missingDates.includes(date))
      .map(({ service }) => service),
  }));
}

export function getDashboardAnalytics(dataset: UsageDataset, filters: DashboardFilters = {}) {
  const selection = filterUsage(dataset, filters);
  return {
    metrics: calculateMetrics(selection.records),
    daily: aggregateDaily(selection),
  };
}
