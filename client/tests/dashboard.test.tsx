import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';

import type { Dashboard } from '../src/dashboard';

const options = { services: ['search', 'web-gateway'], from: '2026-10-01', to: '2026-10-30' };
const metrics = {
  totalRequests: 14000,
  totalErrors: 63,
  errorRatePercent: 0.45,
  recordedCostUsd: 120.4,
};
const comparison = {
  first: { from: '2026-10-01', to: '2026-10-07', errorRatePercent: 0.2 },
  last: { from: '2026-10-08', to: '2026-10-14', errorRatePercent: 0.7 },
  changePercentagePoints: 0.5,
};
const dashboard: Dashboard = {
  metrics,
  daily: Array.from({ length: 14 }, (_, i) => ({
    date: `2026-10-${String(i + 1).padStart(2, '0')}`,
    requests: 1000,
    p95Ms: i === 0 ? null : 120,
    missingServices: [],
  })),
  serviceBreakdown: [
    {
      service: 'search',
      metrics,
      coverage: { expectedDays: 14, observedDays: 14, missingDates: [] },
      comparison: { status: 'compared', ...comparison },
    },
  ],
  insight: {
    status: 'increase',
    service: 'search',
    comparedServices: 1,
    thresholdPercentagePoints: 0.5,
    ...comparison,
  },
  quality: {
    source: {
      inputRows: 16,
      acceptedRows: 14,
      excludedRows: 2,
      invalidRows: 0,
      duplicateRows: 1,
      conflictingRows: 1,
      normalizedNames: 1,
      missingLatency: 1,
      negativeCosts: 1,
    },
    selection: { expectedServiceDays: 14, observedServiceDays: 14 },
  },
};
const empty: Dashboard = {
  metrics: null,
  daily: [],
  serviceBreakdown: [],
  insight: { status: 'insufficient-data', comparedServices: 0, thresholdPercentagePoints: 0.5 },
  quality: {
    source: dashboard.quality.source,
    selection: { expectedServiceDays: 0, observedServiceDays: 0 },
  },
};

type DashboardResponse = (
  query: URLSearchParams,
  signal?: AbortSignal | null,
) => Response | Promise<Response>;

function renderDashboard(respond: DashboardResponse = () => Response.json(dashboard)) {
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    if (typeof input !== 'string') throw new Error('Expected a dashboard API URL');
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/health')) return Promise.resolve(Response.json({ status: 'ok' }));
    if (url.pathname.endsWith('/services')) return Promise.resolve(Response.json(options));
    return Promise.resolve(respond(url.searchParams, init?.signal));
  });
  vi.stubGlobal('fetch', fetchMock);
  const user = userEvent.setup();
  render(<App />);
  return user;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dashboard controls', () => {
  it('combines service, date and encoded search filters and resets to the dataset bounds', async () => {
    const requests: URLSearchParams[] = [];
    const user = renderDashboard((query) => {
      requests.push(query);
      return Response.json(query.has('search') ? empty : dashboard);
    });
    const search = screen.getByRole('searchbox', { name: 'Search services' });
    const service = screen.getByRole('combobox', { name: 'Service' });
    const start = screen.getByLabelText('Start date');
    const end = screen.getByLabelText('End date');
    await screen.findByLabelText('Usage summary');
    expect(start).toHaveValue(options.from);
    expect(end).toHaveValue(options.to);

    await user.selectOptions(service, 'search');
    fireEvent.change(start, { target: { value: '2026-10-02' } });
    fireEvent.change(end, { target: { value: '2026-10-14' } });
    await user.type(search, 'A & B');
    expect(await screen.findByText('No matching services')).toBeInTheDocument();
    expect(Object.fromEntries(requests.at(-1) ?? [])).toEqual({
      service: 'search',
      search: 'A & B',
      from: '2026-10-02',
      to: '2026-10-14',
    });

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    await screen.findByLabelText('Usage summary');
    expect(requests.at(-1)?.size).toBe(0);
    expect(search).toHaveValue('');
    expect(service).toHaveValue('');
    expect(start).toHaveValue(options.from);
    expect(end).toHaveValue(options.to);
  });

  it('keeps a reversed range out of the API and lets the keyboard reset it', async () => {
    const requests: string[] = [];
    const user = renderDashboard((query) => {
      requests.push(query.toString());
      return Response.json(dashboard);
    });
    await screen.findByLabelText('Usage summary');
    const search = screen.getByRole('searchbox');
    search.focus();
    await user.tab();
    expect(screen.getByRole('combobox', { name: 'Service' })).toHaveFocus();
    await user.tab();
    const start = screen.getByLabelText('Start date');
    expect(start).toHaveFocus();
    fireEvent.change(start, { target: { value: '2026-10-15' } });
    await user.tab();
    const end = screen.getByLabelText('End date');
    expect(end).toHaveFocus();
    fireEvent.change(end, { target: { value: '2026-10-14' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/end date/i);
    expect(requests).toEqual(['', 'from=2026-10-15']);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Reset' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(start).toHaveValue(options.from);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await screen.findByLabelText('Usage summary');
  });

  it('aborts a superseded request and ignores its late response', async () => {
    let complete: ((value: Response) => void) | undefined;
    const pending = new Promise<Response>((resolve) => {
      complete = resolve;
    });
    const signals: (AbortSignal | null | undefined)[] = [];
    const user = renderDashboard((query, signal) => {
      signals.push(signal);
      return query.has('service') ? Response.json(dashboard) : pending;
    });
    expect(screen.getByText('Loading dashboard…')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'search' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Service' }), 'search');
    await screen.findByLabelText('Usage summary');
    expect(signals[0]?.aborted).toBe(true);
    await act(async () => {
      complete?.(Response.json(empty));
      await pending;
    });
    expect(screen.getByLabelText('Usage summary')).toHaveTextContent('14,000');
  });

  it('clears a search without moving keyboard focus away from the field', async () => {
    const user = renderDashboard();
    await screen.findByLabelText('Usage summary');
    const search = screen.getByRole('searchbox');
    await user.type(search, 'sea');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Clear search' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(search).toHaveFocus();
    expect(search).toHaveValue('');
    await screen.findByLabelText('Usage summary');
  });
});

describe('dashboard evidence and recovery', () => {
  it('shows formatted metrics, weekly evidence and a keyboard path into a service', async () => {
    const user = renderDashboard();
    const summary = await screen.findByLabelText('Usage summary');
    expect(summary).toHaveTextContent('14,000');
    expect(summary).toHaveTextContent('0.45%');
    expect(summary).toHaveTextContent('$120.40');
    const insight = screen.getByRole('region', { name: 'Service insight' });
    expect(insight).toHaveTextContent('0.50 percentage points');
    expect(insight).toHaveTextContent('0.20%');
    expect(insight).toHaveTextContent('0.70%');
    within(insight).getByRole('button', { name: 'View service' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Service' })).toHaveValue('search');
    await screen.findByRole('button', { name: 'Show all services' });
  });

  it('supports sorting, a daily table with unavailable p95 and expandable quality details', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const user = renderDashboard();
    await screen.findByLabelText('Usage summary');
    const table = screen.getByRole('table', { name: /service breakdown/i });
    const requests = within(table).getByRole('columnheader', { name: 'Requests' });
    expect(requests).toHaveAttribute('aria-sort', 'descending');
    within(requests).getByRole('button').focus();
    await user.keyboard('{Enter}');
    expect(requests).toHaveAttribute('aria-sort', 'ascending');
    const daily = screen.getByRole('table', { name: /daily requests/i });
    expect(within(daily).getByRole('row', { name: /Oct 1 1,000 N\/A/ })).toBeInTheDocument();
    await user.click(screen.getByText('Data quality', { selector: 'summary span' }));
    expect(screen.getByText(/1 exact duplicate/)).toBeVisible();
  });

  it('distinguishes a completed comparison below the threshold from insufficient coverage', async () => {
    renderDashboard(() =>
      Response.json({
        ...dashboard,
        insight: { status: 'no-alert', comparedServices: 1, thresholdPercentagePoints: 0.5 },
      }),
    );
    expect(await screen.findByText('No significant increase')).toBeVisible();
    expect(screen.queryByText('Not enough data')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View service' })).not.toBeInTheDocument();
  });

  it('preserves zero requests and a signed credit when the error rate is unavailable', async () => {
    const zero = {
      totalRequests: 0,
      totalErrors: 0,
      recordedCostUsd: -130.28,
      errorRatePercent: null,
    };
    renderDashboard(() =>
      Response.json({
        ...dashboard,
        metrics: zero,
        insight: empty.insight,
        daily: [{ date: '2026-10-09', requests: 0, p95Ms: null, missingServices: [] }],
      }),
    );
    const summary = await screen.findByLabelText('Usage summary');
    expect(within(summary).getByText('0')).toBeVisible();
    expect(within(summary).getByText('N/A')).toBeVisible();
    expect(summary).toHaveTextContent('-$130.28');
    expect(screen.getByText('Not enough data')).toBeVisible();
  });

  it('distinguishes an absent service-day from a filter with no matches', async () => {
    renderDashboard(() =>
      Response.json({
        ...empty,
        daily: [{ date: '2026-10-19', requests: null, missingServices: ['web-gateway'] }],
        serviceBreakdown: [
          {
            service: 'web-gateway',
            metrics: null,
            coverage: { observedDays: 0, expectedDays: 1, missingDates: ['2026-10-19'] },
            comparison: { status: 'insufficient-data', reason: 'range-too-short' },
          },
        ],
      }),
    );
    expect(await screen.findByText('No observations for these dates')).toBeVisible();
    expect(screen.getByText('0/1 day')).toBeVisible();
    expect(screen.queryByText('No matching services')).not.toBeInTheDocument();
  });

  it.each([
    () => new Response('<html>Static site fallback</html>'),
    () => Response.json({ ...dashboard, daily: [{ requests: 'invalid' }] }),
    () => Response.json({}, { status: 500 }),
    () => Promise.reject(new Error('Offline')),
  ])('allows retry after a failed or malformed response (%#)', async (failure) => {
    let first = true;
    const user = renderDashboard(() => {
      if (!first) return Response.json(dashboard);
      first = false;
      return failure();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/load the dashboard/i);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByLabelText('Usage summary')).toBeInTheDocument());
  });
});
