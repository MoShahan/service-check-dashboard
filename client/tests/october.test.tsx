import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';

import { createApp } from '../../server/src/app';
import { processUsageData } from '../../server/src/data';
import App from '../src/App';
import * as csv from '../src/export';

import { serviceFilter, toggleServices } from './service-picker';

async function readDataset(name: string) {
  const file = resolve(import.meta.dirname, '../..', name);
  const input: unknown = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  return processUsageData(input);
}

// Exercise the HTTP contract in tests only. The browser bundle never imports source records.
beforeAll(async () => {
  const october = await readDataset('service-usage.json');
  const november = await readDataset('service-usage-november.json');
  const app = createApp(october, [], november);
  const fetchFromApp: typeof fetch = async (path) => {
    if (typeof path !== 'string') throw new Error('Expected an API path');
    const { pathname, search } = new URL(path, 'http://localhost');
    const result = await request(app).get(pathname + search);
    return new Response(result.text, { status: result.status });
  };
  vi.stubGlobal('fetch', fetchFromApp);
  vi.stubGlobal('ResizeObserver', undefined);
});

afterEach(cleanup);
afterAll(() => {
  vi.unstubAllGlobals();
});

function selectDay(date: string) {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: date } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: date } });
}

it('switches datasets and keeps November on reset and refresh', async () => {
  const user = userEvent.setup();
  render(<App />);
  const selector = within(screen.getByRole('group', { name: 'Dataset' }));
  const october = selector.getByRole('button', { name: /October original/i });
  const november = selector.getByRole('button', { name: /November demo/i });
  const service = serviceFilter();
  const start = screen.getByLabelText('Start date');
  const end = screen.getByLabelText('End date');
  const search = screen.getByRole('searchbox');
  expect(october).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('44,229,319');
  await toggleServices(user, 'search', 'notifications');
  selectDay('2026-10-19');
  await user.type(search, 'sea');
  await user.click(november);

  const summary = await screen.findByLabelText('Usage summary');
  expect(november).toHaveAttribute('aria-pressed', 'true');
  expect(october).toHaveAttribute('aria-pressed', 'false');
  expect(summary).toHaveTextContent('10 services on 28 of 30 days');
  expect(service).toHaveTextContent('All services');
  expect(search).toHaveValue('');
  expect(start).toHaveValue('2026-11-01');
  expect(end).toHaveValue('2026-11-30');
  expect(start).toHaveAttribute('min', '2026-11-01');
  expect(end).toHaveAttribute('max', '2026-11-30');
  const insight = screen.getByRole('region', { name: 'Service insight' });
  expect(within(insight).getByRole('heading', { name: 'checkout-api' })).toBeVisible();
  expect(screen.getByText(/235 of 300 service-days/)).toHaveTextContent('49 source rows excluded');
  const table = within(screen.getByRole('table', { name: /daily requests/i }));
  expect(table.getAllByRole('rowheader')).toHaveLength(30);
  expect(table.getByRole('row', { name: /Nov 12 N\/A .*10 missing/ })).toBeVisible();
  expect(table.getByRole('row', { name: 'Nov 14 0 None' })).toBeVisible();
  await toggleServices(user, 'checkout-api');
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('1 service on 28');
  await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('1 service on 28');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('10 services on 28');
  await user.click(october);
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('44,229,319');
  expect(start).toHaveValue('2026-10-01');
  expect(end).toHaveValue('2026-10-30');
  await user.click(service);
  expect(screen.queryByRole('checkbox', { name: 'checkout-api' })).not.toBeInTheDocument();
  expect(screen.getByText(/239 of 240 service-days/)).toBeVisible();
});

it('explains why missing days prevent a weekly comparison in November', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('table', { name: /service breakdown/i });
  expect(screen.queryByText('Why N/A?')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /November demo/i }));
  const table = await screen.findByRole('table', { name: /service breakdown/i });
  expect(screen.getByText('Why N/A?')).toBeVisible();
  expect(table).toHaveAccessibleDescription(/at least 14 days.*7 days of valid data.*one request/);
  const help = within(table).getByRole('button', { name: /error rate change N\/A for auth-api/ });
  await user.hover(help);
  expect(help).toHaveAccessibleDescription(/missing data for at least one day/);
  await user.unhover(help);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  expect(within(table).queryByRole('button', { name: /N\/A for checkout-api/ })).toBeNull();

  selectDay('2026-11-14');
  const shortRange = await screen.findByRole('button', { name: /N\/A for auth-api/ });
  await user.pointer({ keys: '[TouchA]', target: shortRange });
  expect(shortRange).toHaveAccessibleDescription(/Only 1 day selected.*at least 14 days/);
});

it('explains the original and demo datasets on hover and tap', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  const help = screen.getByRole('button', { name: 'About the datasets' });
  await user.hover(help);
  expect(screen.getByRole('tooltip')).toHaveTextContent('October uses the original data');
  expect(help).toHaveAccessibleDescription(/November is a separate synthetic demo/);
  await user.unhover(help);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  await user.pointer({ keys: '[TouchA]', target: help });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Nov 12 (no reports)');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('displays the accepted October totals and explains the missing service-day', async () => {
  const user = userEvent.setup();
  render(<App />);
  const summary = await screen.findByLabelText('Usage summary');
  expect(summary).toHaveTextContent('44,229,319');
  expect(summary).toHaveTextContent('167,518 failed requests');
  expect(summary).toHaveTextContent('0.38%');
  expect(summary).toHaveTextContent('$16,582.97');
  expect(screen.getByText(/239 of 240 service-days/)).toBeVisible();
  await user.click(screen.getByText('Data quality', { selector: 'summary span' }));
  expect(screen.getByText(/239 of 241 rows accepted/)).toHaveTextContent('1 exact duplicate');
  expect(screen.getByText(/is missing Oct 19/)).toHaveTextContent('web-gateway');
});

it('names the service in the dashboard heading when selecting a breakdown row', async () => {
  const user = userEvent.setup();
  render(<App />);
  const table = await screen.findByRole('table', { name: /service breakdown/i });
  await user.click(within(table).getByRole('button', { name: 'notifications' }));

  const title = screen.getByRole('heading', { level: 1 });
  expect(title).toHaveFocus();
  expect(title).toHaveAccessibleName(/Showing only notifications/);
  const service = serviceFilter();
  expect(service).toHaveTextContent('notifications');
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent(
    'Requests received by 1 service over 30 days',
  );

  await user.click(service);
  await user.click(screen.getByRole('button', { name: 'All services' }));
  expect(title).toHaveAccessibleName('Service Usage Dashboard');
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent(
    'Requests received across 8 services over 30 days',
  );
});

it('limits totals, coverage and daily gaps to multiple services and lets users remove one', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  await toggleServices(user, 'payments-api', 'web-gateway');

  expect(serviceFilter()).toHaveTextContent('2 selected');
  const title = screen.getByRole('heading', { level: 1 });
  expect(title).toHaveAccessibleName(/Showing only payments-api and web-gateway/);
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent(
    '2 services over 30 days',
  );
  expect(screen.getByText(/59 of 60 service-days/)).toBeVisible();
  const breakdown = within(screen.getByRole('table', { name: /service breakdown/i }));
  expect(
    breakdown
      .getAllByRole('rowheader')
      .map((cell) => cell.textContent)
      .sort(),
  ).toEqual(['payments-api', 'web-gateway']);
  const daily = within(screen.getByRole('table', { name: /daily requests/i }));
  expect(daily.queryByRole('columnheader', { name: 'p95 (ms)' })).not.toBeInTheDocument();
  expect(daily.getByRole('row', { name: /Oct 19 95,398 web-gateway 1 missing/ })).toBeVisible();

  selectDay('2026-10-19');
  const summary = await screen.findByLabelText('Usage summary');
  expect(summary).toHaveTextContent('Requests recorded for 1 of 2 services over 1 day');
  expect(summary).toHaveTextContent('95,398');
  expect(summary).toHaveTextContent('$96.98');
  await toggleServices(user, 'web-gateway');
  expect(title).toHaveAccessibleName(/Showing only payments-api/);
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('1 service over 1 day');
  expect(screen.getByRole('columnheader', { name: 'p95 (ms)' })).toBeVisible();
});

it('lists the selected services from the heading on hover, keyboard focus and tap', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  const names = ['payments-api', 'notifications', 'auth-api', 'search'];
  await toggleServices(user, ...names);
  await screen.findByLabelText('Usage summary');
  const title = screen.getByRole('heading', { level: 1 });
  const count = within(title).getByRole('button', { name: 'Showing only 4 services' });
  await user.hover(count);
  const list = within(screen.getByRole('tooltip'));
  for (const name of names) expect(list.getByText(name)).toBeVisible();
  expect(list.queryByText('web-gateway')).not.toBeInTheDocument();
  expect(title).toHaveAccessibleName('Service Usage Dashboard Showing only 4 services');
  expect(serviceFilter()).toHaveAttribute('aria-expanded', 'false');
  await user.unhover(count);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  screen.getByRole('button', { name: /Export service breakdown/ }).focus();
  await user.tab({ shift: true });
  expect(count).toHaveFocus();
  expect(count).toHaveAccessibleDescription(/payments-api.*notifications.*auth-api.*search/);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  await toggleServices(user, 'notifications');
  const updated = within(title).getByRole('button', { name: 'Showing only 3 services' });
  await user.pointer({ keys: '[TouchA]', target: updated });
  const tip = screen.getByRole('tooltip');
  expect(tip).toHaveTextContent(/payments-api.*auth-api.*search/);
  expect(tip).not.toHaveTextContent('notifications');
  await user.pointer({ keys: '[TouchA]', target: title });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('exports the service selection and keeps search and dates when clearing it', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  selectDay('2026-10-19');
  await toggleServices(user, 'payments-api', 'notifications', 'auth-api');
  expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Showing only 3 services/);
  await screen.findByLabelText('Usage summary');
  const download = vi.spyOn(csv, 'exportServices').mockImplementation(() => {});
  try {
    await user.click(screen.getByRole('button', { name: /Export service breakdown/ }));
    const [rows, from, to] = download.mock.calls[0] ?? [];
    expect(rows?.map((row) => row.service)).toEqual(['auth-api', 'notifications', 'payments-api']);
    expect([from, to]).toEqual(['2026-10-19', '2026-10-19']);
  } finally {
    download.mockRestore();
  }

  const search = screen.getByRole('searchbox');
  await user.type(search, 'search');
  expect(await screen.findByText('No matching services')).toBeVisible();
  await user.click(serviceFilter());
  await user.click(screen.getByRole('button', { name: 'All services' }));
  expect(search).toHaveValue('search');
  expect(await screen.findByLabelText('Usage summary')).toHaveTextContent('1 service over 1 day');
  expect(screen.getByRole('rowheader', { name: 'search' })).toBeVisible();
});

it('shows the weekly error rates behind the October search alert', async () => {
  render(<App />);
  const insight = await screen.findByRole('region', { name: 'Service insight' });
  expect(within(insight).getByRole('heading', { name: 'search' })).toBeVisible();
  expect(insight).toHaveTextContent('The error rate rose to 4.3× its first-week level.');
  const rates = within(insight).getByRole('group', { name: 'Weekly error rates' });
  expect(rates).toHaveTextContent(/First week.*0\.63%.*Oct 1\s*–\s*7/);
  expect(rates).toHaveTextContent(/Last week.*2\.70%.*Oct 24\s*–\s*30/);
});

it('expands the daily table on the page and collapses it without changing the service', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  const service = serviceFilter();
  await toggleServices(user, 'search');
  const toggle = await screen.findByRole('button', { name: 'View full table', expanded: false });
  const scrollArea = screen.getByRole('region', { name: 'Scrollable daily values' });
  expect(toggle).toHaveAttribute('aria-controls', scrollArea.id);

  await user.click(toggle);
  expect(toggle).toHaveAccessibleName('Collapse table');
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.queryByRole('region', { name: 'Scrollable daily values' })).not.toBeInTheDocument();
  const daily = screen.getByRole('table', { name: /daily requests/i });
  expect(within(daily).getAllByRole('rowheader')).toHaveLength(30);
  expect(within(daily).getByRole('row', { name: /Oct 30 .*1,389/ })).toBeVisible();

  await user.keyboard('{Enter}');
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('region', { name: 'Scrollable daily values' })).toContainElement(daily);
  expect(service).toHaveTextContent('search');
});

it('shows a short date range in full without an expansion control', async () => {
  render(<App />);
  await screen.findByLabelText('Usage summary');
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-25' } });
  const daily = await screen.findByRole('table', { name: /daily requests/i });
  expect(within(daily).getAllByRole('rowheader')).toHaveLength(6);
  expect(screen.queryByRole('button', { name: 'View full table' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Scrollable daily values' })).not.toBeInTheDocument();
});

it('shows the partial October 19 total and the missing gateway observation', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  selectDay('2026-10-19');

  const summary = await screen.findByLabelText('Usage summary');
  expect(summary).toHaveTextContent('1,049,175');
  expect(summary).toHaveTextContent('Requests recorded for 7 of 8 services over 1 day');
  expect(summary).toHaveTextContent('3,849 failed requests');
  expect(summary).toHaveTextContent('0.37%');
  expect(summary).toHaveTextContent('$483.56');
  expect(screen.getByText(/7 of 8 service-days/)).toBeVisible();
  const daily = screen.getByRole('table', { name: /daily requests/i });
  expect(within(daily).getByRole('row', { name: /Oct 19 1,049,175 web-gateway/ })).toBeVisible();

  await toggleServices(user, 'web-gateway');
  expect(await screen.findByText('No observations for these dates')).toBeVisible();
  const gap = screen.getByRole('table', { name: /daily requests/i });
  expect(within(gap).getByRole('row', { name: /Oct 19 N\/A web-gateway 1 missing/ })).toBeVisible();
  expect(screen.getByText('0/1 day')).toBeVisible();
  expect(screen.queryByLabelText('Usage summary')).not.toBeInTheDocument();
});

it.each([
  ['payments-api', '2026-10-12', '92,895', '$92.04', '167'],
  ['payments-api', '2026-10-19', '95,398', '$96.98', '183'],
  ['search', '2026-10-09', '273,809', '-$130.28', '248'],
  ['media-resize', '2026-10-05', '56,975', '$76.88', 'N/A'],
  ['auth-api', '2026-10-15', '179,434', '$42.26', 'N/A'],
])('reports %s on %s after filtering', async (name, date, requests, cost, latency) => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText('Usage summary');
  await toggleServices(user, name);
  selectDay(date);

  const summary = await screen.findByLabelText('Usage summary');
  expect(summary).toHaveTextContent(requests);
  expect(summary).toHaveTextContent('Requests received by 1 service over 1 day');
  expect(summary).toHaveTextContent(cost);
  const daily = screen.getByRole('table', { name: /daily requests/i });
  expect(within(daily).getByRole('cell', { name: latency })).toBeVisible();
});
