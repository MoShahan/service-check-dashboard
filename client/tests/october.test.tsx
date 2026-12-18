import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';

import { createApp } from '../../server/src/app';
import { processUsageData } from '../../server/src/data';
import App from '../src/App';

// Exercise the HTTP contract in tests only. The browser bundle never imports source records.
beforeAll(async () => {
  const file = resolve(import.meta.dirname, '../../service-usage.json');
  const input: unknown = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  const app = createApp(processUsageData(input));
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
  await user.selectOptions(screen.getByRole('combobox', { name: 'Service' }), name);
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: date } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: date } });

  const summary = await screen.findByLabelText('Usage summary');
  expect(summary).toHaveTextContent(requests);
  expect(summary).toHaveTextContent(cost);
  const daily = screen.getByRole('table', { name: /daily requests/i });
  expect(within(daily).getByRole('cell', { name: latency })).toBeVisible();
});
