import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { processUsageData } from '../src/data.js';

import { usageRow } from './usage-fixture.js';

const searchDay = usageRow('search-api', 2, {
  requests: 10,
  errors: 1,
  p95_ms: null,
  cost_usd: 0.3,
});
const usage = processUsageData([
  usageRow('search-api', 4),
  usageRow(' Search-API ', 1),
  searchDay,
  searchDay,
  usageRow('search-api', 3, { requests: 90, cost_usd: -0.2 }),
  usageRow('billing-api', 2, { requests: 600 }),
  usageRow('billing-api', 3, { requests: 1, errors: 2 }),
]);
const app = createApp(usage);

describe('GET /api/services', () => {
  it('lists each normalized service once with the full calendar bounds', async () => {
    await request(app)
      .get('/api/services')
      .expect(200, {
        services: ['billing-api', 'search-api'],
        from: '2026-02-01',
        to: '2026-02-04',
      });
  });

  it('returns empty options and null bounds for an empty dataset', async () => {
    await request(createApp(processUsageData([])))
      .get('/api/services')
      .expect(200, { services: [], from: null, to: null });
  });
});

describe('GET /api/dashboard', () => {
  it('reports unfiltered totals and counts missing service-days across the dataset', async () => {
    const response = await request(app).get('/api/dashboard').expect(200);
    const body: unknown = response.body;

    expect(body).toMatchObject({
      metrics: { totalRequests: 2700, totalErrors: 1, recordedCostUsd: 3.1 },
      quality: { selection: { expectedServiceDays: 8, observedServiceDays: 5 } },
    });
  });

  it('applies all filters inclusively while keeping source diagnostics independent', async () => {
    const metrics = {
      totalRequests: 100,
      totalErrors: 1,
      errorRatePercent: 1,
      recordedCostUsd: 0.1,
    };

    await request(app)
      .get('/api/dashboard')
      .query({ service: ' Search-API ', search: 'API', from: '2026-02-02', to: '2026-02-03' })
      .expect('Content-Type', /json/)
      .expect(200, {
        metrics,
        daily: [
          { date: '2026-02-02', requests: 10, p95Ms: null, missingServices: [] },
          { date: '2026-02-03', requests: 90, p95Ms: 120, missingServices: [] },
        ],
        serviceBreakdown: [
          {
            service: 'search-api',
            metrics,
            coverage: { expectedDays: 2, observedDays: 2, missingDates: [] },
            comparison: { status: 'insufficient-data', reason: 'range-too-short' },
          },
        ],
        insight: {
          status: 'insufficient-data',
          comparedServices: 0,
          thresholdPercentagePoints: 0.5,
        },
        quality: {
          source: {
            inputRows: 7,
            acceptedRows: 5,
            excludedRows: 2,
            invalidRows: 1,
            duplicateRows: 1,
            conflictingRows: 0,
            normalizedNames: 1,
            missingLatency: 1,
            negativeCosts: 1,
          },
          selection: { expectedServiceDays: 2, observedServiceDays: 2 },
        },
      });
  });

  it('keeps a missing day visible for a case-insensitive partial service search', async () => {
    const response = await request(app)
      .get('/api/dashboard')
      .query({ search: ' BILL ', from: '2026-02-03', to: '2026-02-03' })
      .expect(200);
    const body: unknown = response.body;

    expect(body).toMatchObject({
      metrics: null,
      daily: [{ date: '2026-02-03', requests: null, missingServices: ['billing-api'] }],
      serviceBreakdown: [
        {
          service: 'billing-api',
          metrics: null,
          coverage: { expectedDays: 1, observedDays: 0, missingDates: ['2026-02-03'] },
        },
      ],
      quality: { selection: { expectedServiceDays: 1, observedServiceDays: 0 } },
    });
  });

  it.each(['search=absent', 'service=search-api&search=billing', 'to=2026-01-31'])(
    'returns an empty dashboard for valid filters with no matches (%s)',
    async (query) => {
      const response = await request(app).get(`/api/dashboard?${query}`).expect(200);
      const body: unknown = response.body;

      expect(body).toMatchObject({
        metrics: null,
        daily: [],
        serviceBreakdown: [],
        insight: { status: 'insufficient-data', comparedServices: 0 },
        quality: { selection: { expectedServiceDays: 0, observedServiceDays: 0 } },
      });
    },
  );

  it.each([
    ['service=unknown', 'service'],
    ['service=%20', 'service'],
    ['from=2026-02-29', 'from'],
    ['to=tomorrow', 'to'],
    ['from=2026-02-03&to=2026-02-02', 'to'],
    ['service=billing-api&service=search-api', 'service'],
    ['search=bill&search=api', 'search'],
    ['region=ap-south-1', 'query'],
  ])('identifies the invalid field for %s', async (query, field) => {
    const response = await request(app).get(`/api/dashboard?${query}`).expect(400);
    const body: unknown = response.body;
    const message: unknown = expect.stringMatching(/\S/);

    expect(body).toMatchObject({
      error: {
        code: 'INVALID_FILTERS',
        message: 'Check the dashboard filters.',
        issues: [{ field, message }],
      },
    });
  });
});

describe('API errors', () => {
  it('returns a JSON error for unknown routes', async () => {
    await request(app)
      .get('/api/unknown')
      .expect(404, { error: { code: 'NOT_FOUND', message: 'API endpoint not found.' } });
  });

  it('advertises supported methods for a read-only route', async () => {
    await request(app)
      .post('/api/dashboard')
      .expect('Allow', 'GET, HEAD')
      .expect(405, {
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET or HEAD for this endpoint.' },
      });
  });

  it('keeps unexpected failures out of the response', async () => {
    const failingApp = createApp({
      ...usage,
      get records(): typeof usage.records {
        throw new Error('Internal fixture failure');
      },
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await request(failingApp)
        .get('/api/dashboard')
        .expect(500, {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Unable to process the request. Please try again.',
          },
        });
    } finally {
      log.mockRestore();
    }
  });
});
