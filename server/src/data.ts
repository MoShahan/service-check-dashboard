import { readFile } from 'node:fs/promises';

import { z } from 'zod';

import { getCoverage } from './coverage.js';

const serviceDay = z.object({
  date: z.iso.date(),
  service: z.string().regex(/\S/, 'Service cannot be blank'),
});

const usageRow = z
  .strictObject({
    ...serviceDay.shape,
    region: z.string().regex(/\S/, 'Region cannot be blank'),
    requests: z.int().nonnegative(),
    errors: z.int().nonnegative(),
    p95_ms: z.number().nonnegative().nullable(),
    cost_usd: z.number(),
  })
  .refine((row) => row.errors <= row.requests, {
    path: ['errors'],
    message: 'Errors exceed requests',
  });

export type UsageRecord = z.infer<typeof usageRow>;
export type UsageDataset = ReturnType<typeof processUsageData>;

type Source = {
  row: number;
  date: string;
  service: string;
  originalService: string;
  region: string;
};

type Candidate = { source: Source; record: UsageRecord };

function normalizeService(name: string) {
  return name.trim().toLowerCase();
}

function resolveConflict(group: Candidate[]) {
  if (group.length === 1) return group[0];
  // Only a unique, already canonical name can break a tie. Never rely on input order.
  const canonical = group.filter(({ source }) => source.originalService === source.service);
  return canonical.length === 1 ? canonical[0] : undefined;
}

export function processUsageData(input: unknown) {
  const rows = z.array(z.unknown()).parse(input);
  const sourceDays: z.infer<typeof serviceDay>[] = [];
  const seen = new Map<string, number>();
  const groups = new Map<string, Candidate[]>();
  const invalid: { row: number; reason: string }[] = [];
  const duplicates: (Source & { duplicateOf: number })[] = [];
  const conflicts: (Source & { relatedRows: number[]; keptRow: number | null })[] = [];
  const missingLatency: Source[] = [];
  const negativeCosts: (Source & { cost_usd: number })[] = [];
  const normalizedNames: Source[] = [];

  for (const [index, raw] of rows.entries()) {
    const row = index + 1;
    // Keep recognizable service-days in the coverage baseline even if a metric is invalid.
    const identity = serviceDay.safeParse(raw);
    if (identity.success) {
      const { date, service } = identity.data;
      sourceDays.push({ date, service: normalizeService(service) });
    }

    const result = usageRow.safeParse(raw);
    if (!result.success) {
      const reason = result.error.issues
        .map((issue) => `${issue.path.join('.') || 'record'}: ${issue.message}`)
        .join(', ');
      invalid.push({ row, reason });
      continue;
    }

    const { date, service: originalService } = result.data;
    const region = result.data.region.trim();
    const service = normalizeService(originalService);
    const source = { row, date, service, originalService, region };
    if (originalService !== service) normalizedNames.push(source);

    // Schema parsing fixes field order. Compare all seven values before changing service names.
    const fingerprint = JSON.stringify(result.data);
    const duplicateOf = seen.get(fingerprint);
    if (duplicateOf !== undefined) {
      duplicates.push({ ...source, duplicateOf });
      continue;
    }
    seen.set(fingerprint, row);

    const key = JSON.stringify([date, service, region]);
    const group = groups.get(key) ?? [];
    group.push({ source, record: { ...result.data, service, region } });
    groups.set(key, group);
  }

  const accepted: Candidate[] = [];
  for (const group of groups.values()) {
    const winner = resolveConflict(group);
    for (const candidate of group) {
      const { source, record } = candidate;
      if (candidate !== winner) {
        conflicts.push({
          ...source,
          relatedRows: group.filter((item) => item !== candidate).map((item) => item.source.row),
          keptRow: winner?.source.row ?? null,
        });
        continue;
      }
      accepted.push(candidate);
      if (record.p95_ms === null) missingLatency.push(source);
      if (record.cost_usd < 0) negativeCosts.push({ ...source, cost_usd: record.cost_usd });
    }
  }

  const records = accepted.sort((a, b) => a.source.row - b.source.row).map(({ record }) => record);
  return {
    records,
    diagnostics: {
      inputRows: rows.length,
      acceptedRows: records.length,
      excludedRows: rows.length - records.length,
      invalid,
      duplicates,
      conflicts,
      normalizedNames,
      missingLatency,
      negativeCosts,
    },
    coverage: getCoverage(sourceDays, records),
  };
}

const datasetFiles = {
  october: 'service-usage.json',
  november: 'service-usage-november.json',
} as const;

export async function loadUsageData(dataset: keyof typeof datasetFiles = 'october') {
  const file = new URL(`../../${datasetFiles[dataset]}`, import.meta.url);
  const text = await readFile(file, 'utf8');
  const input: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
  return processUsageData(input);
}
