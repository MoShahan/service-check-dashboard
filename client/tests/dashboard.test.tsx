import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';

import { serviceFilter, toggleServices } from './service-picker';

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
    errorRateRatio: 3.5,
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
  vi.unstubAllEnvs();
});

describe('dashboard controls', () => {
  it.each([undefined, 'https://api.example.com/api'])(
    'only requests services and dashboard data on load and refresh with base %s',
    async (base) => {
      vi.stubEnv('VITE_API_BASE_URL', base);
      const user = renderDashboard();
      const prefix = base ?? '/api';
      const expected = [`${prefix}/dashboard`, `${prefix}/services`];
      const requests = vi.mocked(fetch);
      await screen.findByLabelText('Usage summary');
      expect(requests.mock.calls.map(([url]) => url).sort()).toEqual(expected);
      expect(requests.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);

      requests.mockClear();
      await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
      await screen.findByLabelText('Usage summary');
      expect(requests.mock.calls.map(([url]) => url).sort()).toEqual(expected);
    },
  );

  it('combines service, date and encoded search filters and resets to the dataset bounds', async () => {
    const requests: URLSearchParams[] = [];
    const user = renderDashboard((query) => {
      requests.push(query);
      return Response.json(query.has('search') ? empty : dashboard);
    });
    const search = screen.getByRole('searchbox', { name: 'Search services' });
    const service = serviceFilter();
    const start = screen.getByLabelText('Start date');
    const end = screen.getByLabelText('End date');
    await screen.findByLabelText('Usage summary');
    expect(start).toHaveValue(options.from);
    expect(end).toHaveValue(options.to);

    await toggleServices(user, 'search');
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveAccessibleName(/Showing only search/);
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
    expect(title).toHaveAccessibleName('Service Usage Dashboard');
    await screen.findByLabelText('Usage summary');
    expect(requests.at(-1)?.size).toBe(0);
    expect(search).toHaveValue('');
    expect(service).toHaveTextContent('All services');
    expect(start).toHaveValue(options.from);
    expect(end).toHaveValue(options.to);
  });

  it('keeps the service selection open for keyboard changes and restores focus on Escape', async () => {
    const requests: URLSearchParams[] = [];
    const user = renderDashboard((query) => {
      requests.push(query);
      return Response.json(dashboard);
    });
    await screen.findByLabelText('Usage summary');
    const trigger = serviceFilter();
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const search = screen.getByRole('checkbox', { name: 'search' });
    search.focus();
    await user.keyboard('[Space]');
    expect(search).toBeChecked();
    await user.tab();
    await user.keyboard('[Space]');
    expect(requests.at(-1)?.getAll('service')).toEqual(['search', 'web-gateway']);
    await user.keyboard('[Space]{Escape}');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(requests.at(-1)?.getAll('service')).toEqual(['search']);

    await toggleServices(user, 'search');
    expect(trigger).toHaveTextContent('All services');
    expect(requests.at(-1)?.has('service')).toBe(false);
  });

  it('explains the icon-only reset control on hover', async () => {
    const user = renderDashboard();
    await screen.findByLabelText('Usage summary');
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toHaveTextContent(/^$/);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(reset);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Reset all filters');
    await user.unhover(reset);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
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
    expect(serviceFilter()).toHaveFocus();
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
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toHaveFocus();
    expect(reset).toHaveAccessibleDescription('Reset all filters');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(reset).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(start).toHaveValue(options.from);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await screen.findByLabelText('Usage summary');
  });

  it('ignores a late November response after switching back to October', async () => {
    let finish: ((response: Response) => void) | undefined;
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    let demoSignal: AbortSignal | null | undefined;
    const user = renderDashboard((query, signal) => {
      if (query.get('dataset') !== 'november') return Response.json(dashboard);
      demoSignal = signal;
      return pending;
    });
    await screen.findByLabelText('Usage summary');
    await user.click(screen.getByRole('button', { name: /November demo/i }));
    expect(screen.queryByLabelText('Usage summary')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export service breakdown/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /October original/i }));
    expect(demoSignal?.aborted).toBe(true);
    await act(async () => {
      finish?.(Response.json(empty));
      await pending;
    });
    expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('14,000');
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
    await waitFor(() => expect(serviceFilter()).toBeEnabled());
    await toggleServices(user, 'search');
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
  it('explains how the service is chosen on hover and keyboard focus', async () => {
    const user = renderDashboard();
    const insight = within(await screen.findByRole('region', { name: 'Service insight' }));
    const help = insight.getByRole('button', { name: 'How Service insight works' });
    expect(insight.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(help);
    const tip = insight.getByRole('tooltip');
    expect(tip).toHaveTextContent('error rate rose the most between the first and last 7 days');
    expect(tip).toHaveTextContent('at least 0.5 percentage points');
    await user.unhover(help);
    expect(insight.queryByRole('tooltip')).not.toBeInTheDocument();

    insight.getByRole('button', { name: 'View service' }).focus();
    await user.tab({ shift: true });
    expect(help).toHaveFocus();
    expect(help).toHaveAccessibleDescription(/first and last 7 days/);
    await user.keyboard('{Escape}');
    expect(insight.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(help).toHaveFocus();
  });

  it('lets touch users inspect the configured threshold even without an alert', async () => {
    const user = renderDashboard(() =>
      Response.json({
        ...dashboard,
        insight: { status: 'no-alert', comparedServices: 1, thresholdPercentagePoints: 0.75 },
      }),
    );
    const help = await screen.findByRole('button', { name: 'How Service insight works' });
    await user.pointer({ keys: '[TouchA]', target: help });
    expect(screen.getByRole('tooltip')).toHaveTextContent('at least 0.75 percentage points');
    await user.pointer({ keys: '[TouchA]', target: screen.getByRole('main') });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows formatted metrics, weekly evidence and a keyboard path into a service', async () => {
    const user = renderDashboard();
    const summary = await screen.findByLabelText('Usage summary');
    expect(summary).toHaveTextContent('14,000');
    expect(summary).toHaveTextContent('0.45%');
    expect(summary).toHaveTextContent('$120.40');
    const insight = screen.getByRole('region', { name: 'Service insight' });
    expect(insight).toHaveTextContent('The error rate rose to 3.5× its first-week level.');
    const rates = within(insight).getByRole('group', { name: 'Weekly error rates' });
    expect(rates).toHaveTextContent(/First week.*0\.20%.*Last week.*0\.70%/);
    within(insight).getByRole('button', { name: 'View service' }).focus();
    await user.keyboard('{Enter}');
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleName(/Showing only search/);
    expect(serviceFilter()).toHaveTextContent('search');
    await user.click(await screen.findByRole('button', { name: 'Show all services' }));
    expect(title).toHaveAccessibleName('Service Usage Dashboard');
    await screen.findByLabelText('Usage summary');
  });

  it('shows both weekly rates without a multiplier when the first week had no errors', async () => {
    renderDashboard(() =>
      Response.json({
        ...dashboard,
        insight: {
          ...dashboard.insight,
          first: { ...comparison.first, errorRatePercent: 0 },
          changePercentagePoints: 0.7,
          errorRateRatio: null,
        },
      }),
    );
    const insight = await screen.findByRole('region', { name: 'Service insight' });
    expect(insight).toHaveTextContent('The error rate rose from 0.00% to 0.70%.');
    expect(insight).not.toHaveTextContent(/×|Infinity|NaN/);
  });

  it('sorts daily totals numerically, keeps gaps last and restores chronological order', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const daily = [
      { date: '2026-10-01', requests: 9, missingServices: ['web-gateway'] },
      { date: '2026-10-02', requests: 1200, missingServices: [] },
      { date: '2026-10-03', requests: null, missingServices: ['search', 'web-gateway'] },
      { date: '2026-10-04', requests: 0, missingServices: [] },
    ];
    const user = renderDashboard(() => Response.json({ ...dashboard, daily }));
    const table = within(await screen.findByRole('table', { name: /daily requests/i }));
    const dates = () => table.getAllByRole('rowheader').map((cell) => cell.textContent);
    const date = table.getByRole('columnheader', { name: 'Date' });
    const requests = table.getByRole('columnheader', { name: 'Requests' });
    expect(date).toHaveAttribute('aria-sort', 'ascending');
    expect(table.queryByRole('button', { name: 'p95 (ms)' })).not.toBeInTheDocument();

    within(requests).getByRole('button').focus();
    await user.keyboard('{Enter}');
    expect(requests).toHaveAttribute('aria-sort', 'descending');
    expect(date).not.toHaveAttribute('aria-sort');
    expect(dates()).toEqual(['Oct 2', 'Oct 1', 'Oct 4', 'Oct 3']);
    await user.keyboard('{Enter}');
    expect(dates()).toEqual(['Oct 4', 'Oct 1', 'Oct 2', 'Oct 3']);

    const missing = table.getByRole('button', { name: 'Missing services' });
    await user.click(missing);
    expect(dates()).toEqual(['Oct 3', 'Oct 1', 'Oct 2', 'Oct 4']);
    expect(table.getByRole('row', { name: /Oct 3 N\/A search, web-gateway 2/ })).toBeVisible();
    await user.click(missing);
    expect(dates()).toEqual(['Oct 2', 'Oct 4', 'Oct 1', 'Oct 3']);

    await user.click(within(date).getByRole('button'));
    expect(dates()).toEqual(['Oct 1', 'Oct 2', 'Oct 3', 'Oct 4']);
    await user.click(within(date).getByRole('button'));
    expect(dates()).toEqual(['Oct 4', 'Oct 3', 'Oct 2', 'Oct 1']);
  });

  it('shows the top results and preserves the daily sort when expanding and collapsing', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const user = renderDashboard();
    const table = within(await screen.findByRole('table', { name: /daily requests/i }));
    const area = screen.getByRole('region', { name: 'Scrollable daily values' });
    area.scrollTop = 100;
    const latency = table.getByRole('columnheader', { name: 'p95 (ms)' });
    await user.click(within(latency).getByRole('button'));
    expect(area.scrollTop).toBe(0);
    expect(table.getAllByRole('rowheader').at(-1)).toHaveTextContent(/^Oct 1$/);

    await user.click(screen.getByRole('button', { name: 'View full table' }));
    expect(latency).toHaveAttribute('aria-sort', 'descending');
    await user.click(within(latency).getByRole('button'));
    await user.click(screen.getByRole('button', { name: 'Collapse table' }));
    expect(latency).toHaveAttribute('aria-sort', 'ascending');
    expect(table.getAllByRole('rowheader').at(-1)).toHaveTextContent(/^Oct 1$/);
  });

  it.each([
    [0.5, '+0.50 pp', 'text-danger', true],
    [0.1, '+0.10 pp', 'text-danger', false],
    [-0.1, '-0.10 pp', 'text-emerald-700', false],
    [0, '0.00 pp', 'text-body', false],
    [0.004, '0.00 pp', 'text-body', false],
    [-0.004, '0.00 pp', 'text-body', false],
  ] as const)('colors an error rate change of %s pp', async (points, label, color, flagged) => {
    renderDashboard(() =>
      Response.json({
        ...dashboard,
        serviceBreakdown: dashboard.serviceBreakdown.map((row) => ({
          ...row,
          comparison: { ...comparison, status: 'compared', changePercentagePoints: points },
        })),
      }),
    );
    const table = within(await screen.findByRole('table', { name: /service breakdown/i }));
    expect(table.getByText(label)).toHaveClass(color);
    expect(!!table.queryByLabelText('Increase met alert threshold')).toBe(flagged);
  });

  it('explains a week without requests on keyboard focus and dismisses the help on Escape', async () => {
    const user = renderDashboard(() =>
      Response.json({
        ...dashboard,
        insight: empty.insight,
        serviceBreakdown: dashboard.serviceBreakdown.map((row) => ({
          ...row,
          comparison: { status: 'insufficient-data', reason: 'zero-requests' },
        })),
      }),
    );
    const table = within(await screen.findByRole('table', { name: /service breakdown/i }));
    table.getByRole('button', { name: 'search' }).focus();
    await user.tab();
    const help = table.getByRole('button', { name: /error rate change N\/A for search/ });
    expect(help).toHaveFocus();
    expect(help).toHaveAccessibleDescription(/received no requests.*at least one request/);
    await user.keyboard('{Escape}');
    expect(help).toHaveFocus();
    expect(table.queryByRole('tooltip')).not.toBeInTheDocument();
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
    const change = within(table).getByRole('columnheader', { name: 'Error rate change' });
    await user.click(within(change).getByRole('button'));
    expect(change).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('combobox', { name: 'Sort services by' })).toHaveValue(
      'Error rate change',
    );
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
    vi.stubGlobal('ResizeObserver', undefined);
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
    const table = screen.getByRole('table', { name: /daily requests/i });
    expect(within(table).getByRole('row', { name: 'Oct 9 0 N/A None' })).toBeVisible();
    expect(screen.getByText('Not enough data')).toBeVisible();
  });

  it('counts a reported zero in the summary while leaving a missing day uncounted', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const zero = { totalRequests: 0, totalErrors: 0, errorRatePercent: null, recordedCostUsd: 0 };
    const gap = '2026-10-02';
    const data: Dashboard = {
      metrics: zero,
      insight: empty.insight,
      daily: [
        { date: '2026-10-01', requests: 0, missingServices: ['web-gateway'] },
        { date: gap, requests: null, missingServices: options.services },
      ],
      serviceBreakdown: [
        {
          service: 'search',
          metrics: zero,
          coverage: { observedDays: 1, expectedDays: 2, missingDates: [gap] },
          comparison: { status: 'insufficient-data', reason: 'range-too-short' },
        },
        {
          service: 'web-gateway',
          metrics: null,
          coverage: { observedDays: 0, expectedDays: 2, missingDates: ['2026-10-01', gap] },
          comparison: { status: 'insufficient-data', reason: 'range-too-short' },
        },
      ],
      quality: {
        source: dashboard.quality.source,
        selection: { expectedServiceDays: 4, observedServiceDays: 1 },
      },
    };
    renderDashboard(() => Response.json(data));
    const summary = await screen.findByLabelText('Usage summary');
    expect(summary).toHaveTextContent('Requests recorded for 1 of 2 services on 1 of 2 days');
    expect(within(summary).getByText('0')).toBeVisible();
    expect(within(summary).getByText('N/A')).toBeVisible();
    const table = within(screen.getByRole('table', { name: /daily requests/i }));
    expect(table.getByRole('row', { name: /Oct 1 0 web-gateway 1 missing/ })).toBeVisible();
    expect(
      table.getByRole('row', { name: /Oct 2 N\/A search, web-gateway 2 missing/ }),
    ).toBeVisible();
  });

  it('shows all missing dates and services when nothing reported in the selected range', async () => {
    vi.stubGlobal('ResizeObserver', vi.fn());
    const dates = ['2026-10-18', '2026-10-19'];
    const user = renderDashboard(() =>
      Response.json({
        ...empty,
        daily: dates.map((date) => ({ date, requests: null, missingServices: options.services })),
        serviceBreakdown: options.services.map((service) => ({
          service,
          metrics: null,
          coverage: { observedDays: 0, expectedDays: 2, missingDates: dates },
          comparison: { status: 'insufficient-data', reason: 'range-too-short' },
        })),
        quality: {
          source: dashboard.quality.source,
          selection: { expectedServiceDays: 4, observedServiceDays: 0 },
        },
      }),
    );
    expect(await screen.findByText('No observations for these dates')).toBeVisible();
    expect(screen.queryByLabelText('Usage summary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chart' })).not.toBeInTheDocument();
    const table = within(screen.getByRole('table', { name: /daily requests/i }));
    expect(table.getAllByRole('cell', { name: 'N/A' })).toHaveLength(2);
    expect(table.getAllByRole('cell', { name: /search, web-gateway 2 missing/ })).toHaveLength(2);
    await user.click(table.getByRole('button', { name: 'Date' }));
    expect(table.getAllByRole('rowheader').map((row) => row.textContent)).toEqual([
      'Oct 19',
      'Oct 18',
    ]);
    expect(screen.getByText(/0 of 4 service-days/)).toBeVisible();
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
