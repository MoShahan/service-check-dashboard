import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpRight,
  Bell,
  BookOpen,
  Box,
  ChevronDown,
  CreditCard,
  Database,
  FileText,
  Fingerprint,
  Globe,
  Image,
  Package,
  Search,
  ShoppingCart,
  TriangleAlert,
} from 'lucide-react';

import { cost, count, dateLabel, errorRateChange, percent, plural } from '../format';
import { useTableSort } from '../useTableSort';

import { HelpTooltip } from './HelpTooltip';
import { badge, heading, iconButton, panel, panelHeader, warningBadge } from './ui';

import type { Dashboard, ServiceRow } from '../dashboard';
import type { LucideIcon } from 'lucide-react';

const serviceIcons = new Map<string, LucideIcon>([
  ['auth-api', Fingerprint],
  ['payments-api', CreditCard],
  ['search', Search],
  ['notifications', Bell],
  ['reports', FileText],
  ['media-resize', Image],
  ['web-gateway', Globe],
  ['ledger', BookOpen],
  ['inventory-api', Package],
  ['checkout-api', ShoppingCart],
]);

const columns = [
  'Service',
  'Requests',
  'Error rate',
  'Recorded cost',
  'Error rate change',
  'Coverage',
] as const;
const caption = 'text-caption text-muted';
const columnStyle = 'px-2 xl:px-3.5 first:pl-card last:pr-card';
const cellStyle =
  'text-left wrap-anywhere max-lg:before:mb-1 max-lg:before:block max-lg:before:text-xs max-lg:before:text-muted max-lg:before:content-[attr(data-label)] lg:px-2 lg:py-3 lg:text-right lg:last:pr-card xl:px-3.5';
type Column = (typeof columns)[number];

function sortValue(row: ServiceRow, column: Column) {
  switch (column) {
    case 'Service':
      return row.service;
    case 'Requests':
      return row.metrics?.totalRequests;
    case 'Error rate':
      return row.metrics?.errorRatePercent;
    case 'Recorded cost':
      return row.metrics?.recordedCostUsd;
    case 'Error rate change':
      return row.comparison.status === 'compared' ? row.comparison.changePercentagePoints : null;
    case 'Coverage':
      return row.coverage.observedDays;
  }
}

const changeColors = {
  increase: 'text-danger',
  decrease: 'text-emerald-700',
  unchanged: 'text-body',
};

const comparisonRule =
  'The first and last weeks must each have 7 days of valid data and at least one request.';

function ErrorRateChange({ row, threshold }: { row: ServiceRow; threshold: number }) {
  const comparison = row.comparison;
  if (comparison.status !== 'compared') {
    const reasons = {
      'range-too-short': `Only ${plural(row.coverage.expectedDays, 'day')} selected. Select at least 14 days to compare two full weeks.`,
      'incomplete-coverage':
        'This service is missing data for at least one day in the first or last week.',
      'zero-requests':
        'This service received no requests in at least one of the two weeks, so we can’t calculate its error rate for that week.',
    };
    return (
      <div className="relative flex text-left lg:justify-end min-[26rem]:max-md:[&_[role=tooltip]]:left-0">
        <HelpTooltip
          label={`Why is the error rate change N/A for ${row.service}?`}
          trigger="N/A"
          align="right"
        >
          {reasons[comparison.reason]} {comparisonRule}
        </HelpTooltip>
      </div>
    );
  }

  const { label, direction } = errorRateChange(comparison.changePercentagePoints);
  const flagged = comparison.changePercentagePoints >= threshold;
  const style = flagged ? `${badge} bg-rose-50` : 'font-medium';
  return (
    <span className={`${changeColors[direction]} ${style}`}>
      {flagged && <ArrowUpRight size={14} aria-label="Increase met alert threshold" />}
      {label}
    </span>
  );
}

type Props = {
  rows: ServiceRow[];
  threshold: number;
  onSelect: (service: string) => void;
};

export function Services({ rows, threshold, onSelect }: Props) {
  const { column, descending, sorted, sortBy } = useTableSort<ServiceRow, Column>(rows, {
    initialColumn: 'Requests',
    ascendingColumn: 'Service',
    sortValue,
  });

  const Direction = descending ? ArrowDown : ArrowUp;
  const hasUnavailableChange = rows.some((row) => row.comparison.status === 'insufficient-data');
  return (
    <section className={panel} id="services" aria-labelledby="services-title">
      <div className={`${panelHeader} px-card py-4 md:py-5`}>
        <h2 className={heading} id="services-title">
          Service breakdown
          <span className="min-w-6 rounded-lg bg-tint px-2 py-0.5 text-center text-xs font-semibold text-link">
            {rows.length}
          </span>
        </h2>
        <div className="flex items-center gap-2 rounded-lg border border-field pl-2 text-caption lg:hidden">
          <select
            className="min-h-9.5"
            aria-label="Sort services by"
            value={column}
            onChange={(event) => {
              const next = columns.find((item) => item === event.target.value);
              if (next) sortBy(next);
            }}
          >
            {columns.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <button
            className={`${iconButton} size-9.5 border-l border-field`}
            aria-label={descending ? 'Sort ascending' : 'Sort descending'}
            onClick={() => sortBy(column)}
          >
            <Direction size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <table
        aria-labelledby="services-title"
        aria-describedby="comparison-note"
        className="w-full text-right text-body tabular-nums max-lg:block"
      >
        <thead className="border-y border-line bg-slate-50 text-caption text-muted max-lg:hidden">
          <tr>
            {columns.map((item) => {
              const Icon = item === column ? Direction : ArrowDownUp;
              return (
                <th
                  key={item}
                  scope="col"
                  className={`${columnStyle} font-medium whitespace-nowrap first:text-left aria-[sort]:text-link`}
                  aria-sort={
                    column === item ? (descending ? 'descending' : 'ascending') : undefined
                  }
                >
                  <button
                    className="inline-flex h-11 items-center gap-1.5 hover:text-link"
                    onClick={() => sortBy(item)}
                  >
                    {item} <Icon size={13} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="max-lg:block">
          {sorted.map((row) => {
            const { service, metrics, coverage } = row;
            const Icon = serviceIcons.get(service) ?? Box;
            const partial = coverage.missingDates.length > 0;
            return (
              <tr
                key={service}
                className="grid grid-cols-2 gap-3.5 border-t border-line px-card py-4 hover:bg-slate-50/75 min-[26rem]:grid-cols-3 md:grid-cols-5 lg:table-row"
              >
                <th scope="row" className="col-span-full text-left lg:py-3 lg:pr-2 lg:pl-card">
                  <button
                    className="inline-flex items-center gap-3 text-left font-semibold text-ink underline-offset-4 wrap-anywhere hover:text-link hover:underline"
                    onClick={() => onSelect(service)}
                  >
                    <span className="grid size-7.5 shrink-0 place-items-center rounded-lg border border-line bg-blue-50 text-blue-700">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    {service}
                  </button>
                </th>
                <td data-label="Requests" className={cellStyle}>
                  {count(metrics?.totalRequests ?? null)}
                </td>
                <td data-label="Error rate" className={cellStyle}>
                  {percent(metrics?.errorRatePercent ?? null)}
                </td>
                <td data-label="Recorded cost" className={cellStyle}>
                  {cost(metrics?.recordedCostUsd ?? null)}
                </td>
                <td data-label="Error rate change" className={cellStyle}>
                  <ErrorRateChange row={row} threshold={threshold} />
                </td>
                <td data-label="Coverage" className={cellStyle}>
                  <span className={partial ? warningBadge : caption}>
                    {partial && <TriangleAlert size={14} aria-label="Partial coverage" />}
                    {coverage.observedDays}/{plural(coverage.expectedDays, 'day')}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div
        className={`${caption} space-y-1.5 border-t border-line px-card py-4`}
        id="comparison-note"
      >
        <p>
          We subtract the error rate for the first 7 days from the rate for the last 7 days. The
          arrow marks increases of {threshold} percentage points (pp) or more.
        </p>
        {hasUnavailableChange && (
          <p>
            <strong className="font-semibold text-body">Why N/A?</strong> Error rate change requires
            at least 14 days. {comparisonRule}
          </p>
        )}
      </div>
    </section>
  );
}

export function Quality({ data }: { data: Dashboard }) {
  const { source, selection } = data.quality;
  const gaps = data.serviceBreakdown.filter((row) => row.coverage.missingDates.length);
  return (
    <details className={`${panel} group`} id="quality">
      <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr_auto] items-center gap-2 px-card py-4 font-semibold md:py-5 lg:flex lg:gap-3 [&::-webkit-details-marker]:hidden">
        <Database size={18} className="text-brand" aria-hidden="true" />
        <span>Data quality</span>
        <span className={`${caption} font-normal max-lg:col-span-full max-lg:row-start-2`}>
          {count(selection.observedServiceDays)} of {count(selection.expectedServiceDays)}{' '}
          service-days recorded · {plural(source.excludedRows, 'source row')} excluded
        </span>
        <ChevronDown className="ml-auto group-open:rotate-180" size={18} aria-hidden="true" />
      </summary>
      <div className="grid gap-6 border-t border-line px-card py-5 text-caption leading-relaxed wrap-anywhere text-muted lg:grid-cols-3 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-ink">
        <div>
          <h3>Selected range</h3>
          <p>Each service counts once per day, even across regions. Gaps stay missing.</p>
          {gaps.map(({ service, coverage }) => (
            <p className="mt-1.5 text-caution" key={service}>
              <strong>{service}</strong> is missing{' '}
              {coverage.missingDates.map(dateLabel).join(', ')}.
            </p>
          ))}
        </div>
        <div>
          <h3>Source records</h3>
          <p>
            {count(source.acceptedRows)} of {count(source.inputRows)} rows accepted. Excluded{' '}
            {plural(source.duplicateRows, 'exact duplicate')},{' '}
            {plural(source.conflictingRows, 'conflicting row')} and{' '}
            {plural(source.invalidRows, 'invalid row')}. Service names normalized on{' '}
            {plural(source.normalizedNames, 'row')}.
          </p>
        </div>
        <div>
          <h3>Measurement notes</h3>
          <p>
            We kept {plural(source.missingLatency, 'row')} with missing p95 and included{' '}
            {plural(source.negativeCosts, 'negative cost')} as possible credits. The daily table
            shows p95 for a single service and region.
          </p>
        </div>
      </div>
    </details>
  );
}
