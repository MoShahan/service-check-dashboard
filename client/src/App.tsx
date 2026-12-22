import { CalendarX2, Check, CloudOff, Download, RefreshCw, SearchX } from 'lucide-react';
import { useState } from 'react';

import { useApi } from './api';
import { DatasetSwitch } from './components/DatasetSwitch';
import { FilterBar } from './components/Filters';
import { HelpTooltip } from './components/HelpTooltip';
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
import { dashboardSchema, datasetPath, defaultFilters, serviceListSchema } from './dashboard';
import { exportServices } from './export';
import { plural } from './format';

import type { Dashboard, Dataset } from './dashboard';

const range = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const container = 'mx-auto w-[calc(100%-2rem)] max-w-[77rem] md:w-[94%] xl:w-[90.8%]';
const navLink =
  'grid self-stretch place-items-center text-muted hover:text-link aria-disabled:cursor-default aria-disabled:hover:text-muted';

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
  singleService: boolean;
  onSelect: (service: string) => void;
  reset: () => void;
};

function ServiceSelection({ names, searching }: { names: string[]; searching: boolean }) {
  const prefix = searching ? 'Selected' : 'Showing only';
  const condensed = names.length > 2;
  const summary = condensed ? plural(names.length, 'service') : names.join(' and ');
  const badge =
    'max-w-full rounded-lg bg-tint px-3 py-1 text-base font-semibold tracking-tight wrap-anywhere text-link md:text-xl';
  const label = (
    <span id="selection-label">
      <span className="text-sm font-medium tracking-normal text-body md:text-base">{prefix}</span>{' '}
      {summary}
    </span>
  );

  if (!condensed) return <span className={badge}>{label}</span>;

  return (
    <span className="relative max-w-full">
      <HelpTooltip
        label={`${prefix} ${summary}`}
        trigger={label}
        triggerClassName={`${badge} min-h-9 gap-2 hover:bg-blue-100 focus-visible:bg-blue-100`}
        align="stretch"
      >
        <span className="grid gap-1.5 text-left font-medium tracking-normal text-wrap">
          {names.map((name) => (
            <span key={name} className="flex items-center gap-2 wrap-anywhere">
              <Check size={14} className="text-blue-300" aria-hidden="true" />
              {name}
            </span>
          ))}
        </span>
      </HelpTooltip>
    </span>
  );
}

function SelectionNotice({ missing, reset }: { missing: boolean; reset: () => void }) {
  const Icon = missing ? CalendarX2 : SearchX;
  return (
    <section className={notice}>
      <Icon className="text-brand" size={30} aria-hidden="true" />
      <h2 className={heading}>
        {missing ? 'No observations for these dates' : 'No matching services'}
      </h2>
      <p className={noticeText}>
        {missing
          ? 'No selected service reported data. Try a wider date range to see recorded traffic.'
          : 'Try another service name or reset your filters to see all available data.'}
      </p>
      <button className={`${primaryButton} mt-2`} onClick={reset}>
        Reset filters
      </button>
    </section>
  );
}

function Results({ data, singleService, onSelect, reset }: ResultsProps) {
  return (
    <>
      <p className="sr-only" role="status">
        Showing {plural(data.serviceBreakdown.length, 'service')} over{' '}
        {plural(data.daily.length, 'day')}.
      </p>
      {data.daily.length === 0 ? (
        <SelectionNotice missing={false} reset={reset} />
      ) : (
        <>
          {data.metrics && <MetricCards data={data} />}
          <div className={`${analysisGrid} lg:has-[[aria-expanded=true]]:items-start`}>
            <Traffic days={data.daily} />
            {data.metrics ? (
              <Insight
                insight={data.insight}
                days={data.daily.length}
                selected={singleService}
                onSelect={onSelect}
              />
            ) : (
              <SelectionNotice missing reset={reset} />
            )}
          </div>
          <Services
            rows={data.serviceBreakdown}
            threshold={data.insight.thresholdPercentagePoints}
            onSelect={onSelect}
          />
        </>
      )}
      <Quality data={data} />
    </>
  );
}

export default function App() {
  const [dataset, setDataset] = useState<Dataset>('october');
  const [filters, setFilters] = useState(defaultFilters);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);
  const options = useApi(datasetPath('/services', dataset), serviceListSchema, revision);
  const from = filters.from || options.data?.from;
  const to = filters.to || options.data?.to;
  const bounds = options.data;
  const selected = filters.services;
  const showSelection = selected.length > 0 && selected.length !== bounds?.services.length;
  let dateError = '';
  if (from && to && from > to) {
    dateError = 'The end date must be on or after the start date.';
  } else if (from && to && bounds?.from && bounds.to && (from < bounds.from || to > bounds.to)) {
    dateError = `Choose dates within ${range.formatRange(new Date(bounds.from), new Date(bounds.to))}.`;
  }
  const result = useApi(
    dateError ? null : datasetPath('/dashboard', dataset, filters),
    dashboardSchema,
    revision,
    filters.search.trim() ? 250 : 0,
  );
  const error = options.error ?? result.error;
  const data = bounds && !dateError ? result.data : null;
  const hasServices = !!data?.serviceBreakdown.length;
  const pending = !error && !dateError && !data;

  function selectDataset(next: Dataset) {
    if (next === dataset) return;
    setFilters(defaultFilters);
    setDataset(next);
  }

  function selectService(service: string) {
    setFilters({ ...filters, services: service ? [service] : [], search: '' });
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
            className="inline-flex shrink-0 items-center gap-[0.33em] text-base leading-none font-[750] tracking-tighter min-[23rem]:text-lg min-[25rem]:text-xl lg:text-2xl"
            href="#overview"
            aria-label="ServiceLens"
          >
            <img src="/service-lens.svg" alt="" width="36" height="36" className="size-[1.5em]" />
            <span>
              Service<span className="text-brand">Lens</span>
            </span>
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
          <DatasetSwitch dataset={dataset} onChange={selectDataset} />
          <button
            className={`${iconButton} ml-1 size-9.5 rounded-lg border border-line sm:ml-2 md:size-8.5`}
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
          <div className="min-w-0">
            <h1
              className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[clamp(1.25rem,4.95vw,1.6rem)] leading-tight font-[680] tracking-[-0.045em] text-balance md:text-[clamp(1.6rem,2.45vw,2.125rem)]"
              id="page-title"
              aria-labelledby={showSelection ? 'dashboard-title selection-label' : undefined}
              tabIndex={-1}
              aria-live="polite"
              aria-atomic="true"
            >
              <span id="dashboard-title">Service Usage Dashboard</span>
              {showSelection && (
                <ServiceSelection names={selected} searching={!!filters.search.trim()} />
              )}
            </h1>
            <p className="mt-1.5 text-caption text-balance text-muted md:text-[0.9375rem]">
              Traffic, reliability and cost
              {from && to && !dateError
                ? ` for ${range.formatRange(new Date(from), new Date(to))}`
                : !showSelection && ' across your services'}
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
            singleService={selected.length === 1}
            onSelect={selectService}
            reset={() => setFilters(defaultFilters)}
          />
        )}
      </main>
    </>
  );
}
