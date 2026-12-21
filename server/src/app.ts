import cors from 'cors';
import express from 'express';
import { z, ZodError } from 'zod';

import { getDashboardAnalytics } from './analytics.js';

import type { UsageDataset } from './data.js';
import type { NextFunction, Request, Response } from 'express';

function summarizeSource({ diagnostics }: UsageDataset) {
  return {
    inputRows: diagnostics.inputRows,
    acceptedRows: diagnostics.acceptedRows,
    excludedRows: diagnostics.excludedRows,
    invalidRows: diagnostics.invalid.length,
    duplicateRows: diagnostics.duplicates.length,
    conflictingRows: diagnostics.conflicts.length,
    normalizedNames: diagnostics.normalizedNames.length,
    missingLatency: diagnostics.missingLatency.length,
    negativeCosts: diagnostics.negativeCosts.length,
  };
}

function handleApiError(error: unknown, request: Request, response: Response, next: NextFunction) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    const issues = error.issues.map((issue) => ({
      field: issue.path.join('.') || 'query',
      message:
        issue.code === 'unrecognized_keys'
          ? 'Supported parameters are dataset, service, search, from and to'
          : issue.message,
    }));
    response.status(400).json({
      error: { code: 'INVALID_FILTERS', message: 'Check the dashboard filters.', issues },
    });
    return;
  }

  console.error('API request failed', request.method, request.path, error);
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Unable to process the request. Please try again.' },
  });
}

export function createApp(
  october: UsageDataset,
  clientOrigins: string[] = [],
  november?: UsageDataset,
) {
  const app = express();
  const datasets = {
    october: { usage: october, source: summarizeSource(october) },
    november: november && { usage: november, source: summarizeSource(november) },
  };
  const datasetQuery = z.object({
    dataset: z
      .enum(['october', 'november'])
      .default('october')
      .transform((name, context) => {
        const selected = datasets[name];
        if (selected) return selected;
        context.addIssue({ code: 'custom', message: 'Dataset unavailable' });
        return z.NEVER;
      }),
  });

  app.disable('x-powered-by');
  if (clientOrigins.length) {
    app.use('/api', cors({ origin: clientOrigins, methods: ['GET', 'HEAD'] }));
  }

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.get('/api/services', (request, response) => {
    const { dataset } = datasetQuery.parse(request.query);
    const { from, to, byService } = dataset.usage.coverage;
    response.json({ services: byService.map(({ service }) => service), from, to });
  });

  app.get('/api/dashboard', (request, response) => {
    const { dataset, ...filters } = request.query;
    const { dataset: selected } = datasetQuery.parse({ dataset });
    const dashboard = getDashboardAnalytics(selected.usage, filters);
    let expectedServiceDays = 0;
    let observedServiceDays = 0;
    for (const { coverage } of dashboard.serviceBreakdown) {
      expectedServiceDays += coverage.expectedDays;
      observedServiceDays += coverage.observedDays;
    }

    response.json({
      ...dashboard,
      quality: {
        source: selected.source,
        selection: { expectedServiceDays, observedServiceDays },
      },
    });
  });

  app.all(['/api/health', '/api/services', '/api/dashboard'], (_request, response) => {
    response
      .set('Allow', 'GET, HEAD')
      .status(405)
      .json({
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET or HEAD for this endpoint.' },
      });
  });

  app.use('/api', (_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'API endpoint not found.' },
    });
  });
  app.use('/api', handleApiError);

  return app;
}
