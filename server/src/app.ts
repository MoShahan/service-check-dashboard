import cors from 'cors';
import express from 'express';
import { ZodError } from 'zod';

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
          ? 'Supported filters are service, search, from and to'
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

export function createApp(usage: UsageDataset, clientOrigins: string[] = []) {
  const app = express();
  const source = summarizeSource(usage);

  app.disable('x-powered-by');
  if (clientOrigins.length) {
    app.use('/api', cors({ origin: clientOrigins, methods: ['GET', 'HEAD'] }));
  }

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.get('/api/services', (_request, response) => {
    const { from, to, byService } = usage.coverage;
    response.json({ services: byService.map(({ service }) => service), from, to });
  });

  app.get('/api/dashboard', (request, response) => {
    const dashboard = getDashboardAnalytics(usage, request.query);
    let expectedServiceDays = 0;
    let observedServiceDays = 0;
    for (const { coverage } of dashboard.serviceBreakdown) {
      expectedServiceDays += coverage.expectedDays;
      observedServiceDays += coverage.observedDays;
    }

    response.json({
      ...dashboard,
      quality: { source, selection: { expectedServiceDays, observedServiceDays } },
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
