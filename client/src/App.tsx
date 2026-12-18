import { CalendarX2, CloudOff, Download, RefreshCw, SearchX } from 'lucide-react';
import { useState } from 'react';

import { healthSchema, useApi } from './api';
import { FilterBar } from './components/Filters';
import { Quality, Services } from './components/Services';
import { Insight, MetricCards } from './components/Summary';
import { Traffic } from './components/Traffic';
import {
  analysisGrid,
  heading,
  iconButton,
  metricGrid,
  panel,
  primaryButton,
} from './components/ui';
import { dashboardPath, dashboardSchema, defaultFilters, serviceListSchema } from './dashboard';
import { exportServices } from './export';
import { plural } from './format';

import type { Dashboard } from './dashboard';

const range = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const container = 'mx-auto w-[calc(100%-2rem)] max-w-[77rem] md:w-[94%] xl:w-[90.8%]';
const navLink =
  'grid self-stretch place-items-center text-muted hover:text-link aria-disabled:cursor-default aria-disabled:hover:text-muted';
const statusColors = {
  connected: 'bg-emerald-600 ring-emerald-600/10',
  checking: 'bg-slate-400 ring-slate-400/10',
  unavailable: 'bg-danger ring-danger/10',
};

function Loading() {
  return (
    <div className="grid gap-layout" role="status">
      <span className="sr-only">Loading dashboard…</span>
      <div className={metricGrid} aria-hidden="true">
        {[1, 2, 3].map((item) => (
          <div
            className={`${panel} flex h-20 items-center justify-between p-card md:h-34 md:flex-col md:items-start md:justify-start md:gap-5`}
            key={item}
          >
            <div className="h-4 w-1/3 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-9 w-2/5 rounded-lg bg-slate-100 motion-safe:animate-pulse md:w-3/5" />
          </div>
        ))}
      </div>
      <div className={analysisGrid} aria-hidden="true">
        {['xl:col-span-2', ''].map((span) => (
          <div className={`${panel} ${span} grid h-86 gap-5 p-card`} key={span}>
            <div className="h-4 w-1/3 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-60 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

const notice = `${panel} flex min-h-72 flex-col items-center justify-center gap-3 px-4 py-8 text-center`;
const noticeText = 'max-w-sm text-muted';

type ResultsProps = {
  data: Dashboard;
  service: string;
  onSelect: (service: string) => void;
  reset: () => void;
};

function Results({ data, service, onSelect, reset }: ResultsProps) {
  const missing = !data.metrics && data.daily.length > 0;
  const empty = !data.daily.length;
  const Icon = missing ? CalendarX2 : SearchX;
  return (
    <>
      <p className="sr-only" role="status">
        Showing {plural(data.serviceBreakdown.length, 'service')} over{' '}
        {plural(data.daily.length, 'day')}.
      </p>
      {missing || empty ? (
        <section className={notice}>
          <Icon className="text-brand" size={30} aria-hidden="true" />
          <h2 className={heading}>
            {missing ? 'No observations for these dates' : 'No matching services'}
          </h2>
          <p className={noticeText}>
            {missing
              ? 'These service-days are missing. Select a wider date range to see recorded traffic.'
              : 'Try another service name or reset your filters to see all available data.'}
          </p>
          <button className={`${primaryButton} mt-2`} onClick={reset}>
            Reset filters
          </button>
        </section>
      ) : (
        <>
          <MetricCards data={data} />
          <div className={analysisGrid}>
            <Traffic days={data.daily} />
            <Insight
              insight={data.insight}
              days={data.daily.length}
              selected={!!service}
              onSelect={onSelect}
            />
          </div>
        </>
      )}
      {!empty && (
        <Services
          rows={data.serviceBreakdown}
          threshold={data.insight.thresholdPercentagePoints}
          onSelect={onSelect}
        />
      )}
      <Quality data={data} />
    </>
  );
}

export default function App() {
  const [filters, setFilters] = useState(defaultFilters);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);
  const health = useApi('/health', healthSchema, revision);
  const options = useApi('/services', serviceListSchema, revision);
  const from = filters.from || options.data?.from;
  const to = filters.to || options.data?.to;
  const bounds = options.data;
  let dateError = '';
  if (from && to && from > to) {
    dateError = 'The end date must be on or after the start date.';
  } else if (from && to && bounds?.from && bounds.to && (from < bounds.from || to > bounds.to)) {
    dateError = `Choose dates within ${range.formatRange(new Date(bounds.from), new Date(bounds.to))}.`;
  }
  const result = useApi(
    dateError ? null : dashboardPath(filters),
    dashboardSchema,
    revision,
    filters.search.trim() ? 250 : 0,
  );
  const error = options.error ?? result.error;
  const data = bounds && !dateError ? result.data : null;
  const hasServices = !!data?.serviceBreakdown.length;
  const pending = !error && !dateError && !data;
  const status = health.data ? 'connected' : health.error ? 'unavailable' : 'checking';

  function selectService(service: string) {
    setFilters({ ...filters, service, search: '' });
    document.getElementById('page-title')?.focus();
  }

  return (
    <>
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-10 focus:bg-white focus:p-3 focus:text-link"
        href="#overview"
      >
        Skip to dashboard
      </a>
      <header className="border-b border-line bg-white">
        <div className={`${container} flex min-h-15 items-center md:min-h-16.5`}>
          <a
            className="inline-flex items-center gap-2 text-xl leading-none font-[750] tracking-tighter md:text-2xl"
            href="#overview"
          >
            <img src="/pulse.svg" alt="" width="36" height="36" className="size-7.5 md:size-9" />
            Pulse
          </a>
          <nav
            aria-label="Dashboard sections"
            className="ml-4 hidden items-center gap-4 self-stretch font-medium before:h-5 before:border-l before:border-field md:flex lg:ml-9 lg:gap-7.5"
          >
            <a
              href="#overview"
              aria-current="page"
              className="relative grid place-items-center self-stretch text-link after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-t after:bg-brand"
            >
              Overview
            </a>
            <a
              className={navLink}
              href={hasServices ? '#services' : undefined}
              aria-disabled={!hasServices}
            >
              Services
            </a>
            <a
              className={navLink}
              href={data ? '#quality' : undefined}
              aria-disabled={!data}
              onClick={() => document.getElementById('quality')?.setAttribute('open', '')}
            >
              Data quality
            </a>
          </nav>
          <div
            className="ml-auto flex items-center gap-2 text-xs font-medium text-body md:text-caption"
            role="status"
          >
            <span
              className={`size-[7px] rounded-full ring-4 ${statusColors[status]}`}
              aria-hidden="true"
            />
            {status === 'checking' ? 'Checking API' : `API ${status}`}
          </div>
          <button
            className={`${iconButton} ml-3 size-9.5 rounded-lg border border-line md:ml-4.5 md:size-8.5`}
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            onClick={refresh}
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main
        className={`${container} grid scroll-mt-16 grid-cols-1 gap-layout pt-5.5 pb-8 md:pt-8.5 md:pb-12`}
        id="overview"
      >
        <div className="flex items-start justify-between gap-2.5 md:items-center">
          <div>
            <h1
              className="text-[clamp(1.25rem,4.95vw,1.6rem)] leading-tight font-[680] tracking-[-0.045em] text-balance md:text-[clamp(1.6rem,2.45vw,2.125rem)]"
              id="page-title"
              tabIndex={-1}
            >
              Service Usage Dashboard
            </h1>
            <p className="mt-1.5 text-caption text-balance text-muted md:text-[0.9375rem]">
              Traffic, reliability and cost
              {from && to && !dateError
                ? ` for ${range.formatRange(new Date(from), new Date(to))}`
                : ' across your services'}
            </p>
          </div>
          <button
            className={`${primaryButton} shrink-0 max-md:size-10.5 max-md:px-0`}
            aria-label="Export service breakdown as CSV"
            title="Export service breakdown as CSV"
            disabled={!hasServices}
            onClick={() => {
              if (data && from && to) exportServices(data.serviceBreakdown, from, to);
            }}
          >
            <Download size={16} aria-hidden="true" />{' '}
            <span className="hidden md:inline">Export CSV</span>
          </button>
        </div>

        <FilterBar options={bounds} filters={filters} onChange={setFilters} dateError={dateError} />

        {error && (
          <section className={notice} role="alert">
            <CloudOff className="text-danger" size={30} aria-hidden="true" />
            <h2 className={heading}>Couldn’t load the dashboard</h2>
            <p className={noticeText}>{error}</p>
            <button className={`${primaryButton} mt-2`} onClick={refresh}>
              <RefreshCw size={16} aria-hidden="true" /> Try again
            </button>
          </section>
        )}
        {pending && <Loading />}
        {data && bounds?.services.length === 0 && (
          <section className={notice} role="status">
            <CalendarX2 className="text-brand" size={30} aria-hidden="true" />
            <h2 className={heading}>No service data available</h2>
            <p className={noticeText}>
              The source has no services to display. Refresh when data is available.
            </p>
            <button className={`${primaryButton} mt-2`} onClick={refresh}>
              Refresh data
            </button>
          </section>
        )}
        {data && bounds && bounds.services.length > 0 && (
          <Results
            data={data}
            service={filters.service}
            onSelect={selectService}
            reset={() => setFilters(defaultFilters)}
          />
        )}
      </main>
    </>
  );
}
