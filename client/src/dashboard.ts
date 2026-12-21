import { z } from 'zod';

const count = z.int().nonnegative();
const rate = z.number().min(0).max(100);
const day = z.iso.date();
const serviceName = z.string().min(1);

export const serviceListSchema = z.object({
  services: z.array(serviceName),
  from: day.nullable(),
  to: day.nullable(),
});

const metrics = z.object({
  totalRequests: count,
  totalErrors: count,
  errorRatePercent: rate.nullable(),
  recordedCostUsd: z.number(),
});

const dailyUsage = z.object({
  date: day,
  requests: count.nullable(),
  p95Ms: z.number().nonnegative().nullable().optional(),
  missingServices: z.array(serviceName),
});

const period = z.object({
  from: day,
  to: day,
  errorRatePercent: rate,
});

const comparison = {
  first: period,
  last: period,
  changePercentagePoints: z.number(),
};

const breakdown = z.object({
  service: serviceName,
  metrics: metrics.nullable(),
  coverage: z.object({ expectedDays: count, observedDays: count, missingDates: z.array(day) }),
  comparison: z.discriminatedUnion('status', [
    z.object({ status: z.literal('compared'), ...comparison }),
    z.object({
      status: z.literal('insufficient-data'),
      reason: z.enum(['range-too-short', 'incomplete-coverage', 'zero-requests']),
    }),
  ]),
});

const insightSummary = { comparedServices: count, thresholdPercentagePoints: z.number() };

export const dashboardSchema = z.object({
  metrics: metrics.nullable(),
  daily: z.array(dailyUsage),
  serviceBreakdown: z.array(breakdown),
  insight: z.discriminatedUnion('status', [
    z.object({
      status: z.literal('increase'),
      service: serviceName,
      errorRateRatio: z.number().gt(1).nullish(),
      ...insightSummary,
      ...comparison,
    }),
    z.object({ status: z.literal('no-alert'), ...insightSummary }),
    z.object({ status: z.literal('insufficient-data'), ...insightSummary }),
  ]),
  quality: z.object({
    source: z.object({
      inputRows: count,
      acceptedRows: count,
      excludedRows: count,
      invalidRows: count,
      duplicateRows: count,
      conflictingRows: count,
      normalizedNames: count,
      missingLatency: count,
      negativeCosts: count,
    }),
    selection: z.object({ expectedServiceDays: count, observedServiceDays: count }),
  }),
});

export type ServiceList = z.infer<typeof serviceListSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
export type DailyUsage = z.infer<typeof dailyUsage>;
export type ServiceRow = z.infer<typeof breakdown>;
export type Dataset = 'october' | 'november';

export type Filters = { services: string[]; search: string; from: string; to: string };
export const defaultFilters: Filters = { services: [], search: '', from: '', to: '' };

export function datasetPath(
  endpoint: '/services' | '/dashboard',
  dataset: Dataset,
  filters: Filters = defaultFilters,
): `/${string}` {
  const query = new URLSearchParams();
  if (dataset === 'november') query.set('dataset', dataset);
  const { services, ...fields } = filters;
  for (const name of services) query.append('service', name);
  for (const [key, value] of Object.entries(fields)) {
    if (value.trim()) query.set(key, value.trim());
  }
  return query.size ? `${endpoint}?${query}` : endpoint;
}
