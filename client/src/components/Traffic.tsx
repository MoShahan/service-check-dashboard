import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChartLine,
  ChevronsDown,
  ChevronsUp,
  Table2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { count, dateLabel, plural } from '../format';
import { useTableSort } from '../useTableSort';

import { HelpTooltip } from './HelpTooltip';
import { heading, panel, panelHeader } from './ui';

import type { DailyUsage } from '../dashboard';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const tick = { fill: 'var(--color-muted)', fontSize: 12 };
const viewButton =
  'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted hover:text-link aria-pressed:bg-white aria-pressed:text-link aria-pressed:shadow-sm max-md:min-h-8.5 md:px-2.5 max-[26rem]:[&_svg]:hidden';

function DayTooltip({ day }: { day: DailyUsage }) {
  return (
    <div className="grid max-w-52 gap-1 rounded-xl bg-ink px-4 py-3 text-caption whitespace-normal text-blue-100 shadow-lg">
      <span>{dateLabel(day.date)}</span>
      <b className="text-sm text-white">
        {day.requests === null ? 'No data reported' : plural(day.requests, 'request')}
      </b>
      {day.p95Ms !== undefined && <span>p95 {day.p95Ms === null ? 'N/A' : `${day.p95Ms} ms`}</span>}
      {day.missingServices.length > 0 && (
        <div className="mt-1 border-t border-white/20 pt-1.5">
          <b className="text-white">{plural(day.missingServices.length, 'missing service')}</b>
          <p className="wrap-anywhere">{day.missingServices.join(', ')}</p>
        </div>
      )}
    </div>
  );
}

function RequestsChart({ days }: { days: DailyUsage[] }) {
  const partial = days.some((day) => day.requests !== null && day.missingServices.length);
  const gaps = days.some((day) => day.requests === null);
  const hasTraffic = days.some((day) => day.requests !== null && day.requests > 0);

  return (
    <>
      <div className="relative my-3.5 flex flex-wrap gap-x-3.5 gap-y-2 text-xs text-muted md:gap-x-5 md:text-caption">
        <span className="inline-flex items-center gap-2">
          <span className="h-[3px] w-4 rounded bg-brand" /> Requests
        </span>
        {partial && (
          <div className="sm:relative">
            <HelpTooltip
              label="What does partial coverage mean?"
              trigger={
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-partial" aria-hidden="true" />
                  Partial coverage
                </span>
              }
            >
              Only some selected services reported data that day. The yellow dot shows their
              combined request count.
            </HelpTooltip>
          </div>
        )}
        {gaps && (
          <span className="inline-flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-muted" /> Missing days
          </span>
        )}
      </div>
      <div className="-mr-0.5 -ml-3.5 h-48 min-w-0 flex-auto md:-ml-2 md:h-54.5">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={days}
            margin={{ top: 12, right: 24, bottom: 0, left: 0 }}
            title="Requests by date"
            accessibilityLayer
          >
            <defs>
              <linearGradient id="traffic-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--color-line)" vertical={false} strokeDasharray="4 4" />
            <XAxis
              dataKey="date"
              tickFormatter={dateLabel}
              tick={tick}
              tickLine={false}
              axisLine={false}
              tickMargin={12}
              height={34}
              minTickGap={32}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, hasTraffic ? 'auto' : 1]}
              allowDecimals={false}
              tickCount={5}
              tickFormatter={(value: number) => compact.format(value)}
              tick={tick}
              tickLine={false}
              axisLine={false}
              tickMargin={9}
              width={55}
            />
            <Tooltip
              cursor={{ stroke: 'var(--color-slate-400)', strokeDasharray: '4 3' }}
              filterNull={false}
              isAnimationActive={false}
              content={({ active, label }) => {
                const day = days.find((item) => item.date === label);
                return active && day ? <DayTooltip day={day} /> : null;
              }}
            />
            <Area
              type="monotone"
              dataKey="requests"
              stroke="var(--color-brand)"
              strokeWidth={2.75}
              strokeLinecap="round"
              fill="url(#traffic-fill)"
              fillOpacity={1}
              connectNulls={false}
              dot={false}
              activeDot={{ r: 5, strokeWidth: 2, fill: 'var(--color-brand)' }}
              isAnimationActive={false}
            />
            {days.map(({ date, requests, missingServices }, index) => {
              if (requests === null) return null;
              const isolated =
                days[index - 1]?.requests == null && days[index + 1]?.requests == null;
              if (!isolated && !missingServices.length && index !== days.length - 1) return null;
              return (
                <ReferenceDot
                  key={date}
                  x={date}
                  y={requests}
                  r={4.5}
                  stroke="var(--color-white)"
                  strokeWidth={2}
                  fill={missingServices.length ? 'var(--color-partial)' : 'var(--color-brand)'}
                />
              );
            })}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

const compactDayLimit = 6;
const dayColumns = ['Date', 'Requests', 'p95 (ms)', 'Missing services'] as const;
type DayColumn = (typeof dayColumns)[number];

function daySortValue(day: DailyUsage, column: DayColumn) {
  switch (column) {
    case 'Date':
      return day.date;
    case 'Requests':
      return day.requests;
    case 'p95 (ms)':
      return day.p95Ms;
    case 'Missing services':
      return day.missingServices.length;
  }
}

function DayTable({ days }: { days: DailyUsage[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const { column, descending, sorted, sortBy } = useTableSort<DailyUsage, DayColumn>(days, {
    initialColumn: 'Date',
    ascendingColumn: 'Date',
    sortValue: daySortValue,
  });
  const expandable = days.length > compactDayLimit;
  const scrollable = expandable && !expanded;
  const hasLatency = days.some((day) => day.p95Ms !== undefined);
  const hasGaps = days.some((day) => day.requests === null);
  const ToggleIcon = expanded ? ChevronsUp : ChevronsDown;
  const Direction = descending ? ArrowDown : ArrowUp;

  function showFirstRow() {
    const area = container.current;
    if (!area) return;
    if (scrollable) area.scrollTop = 0;
    if (expanded && area.getBoundingClientRect().top < 0) {
      area.scrollIntoView({ block: 'start' });
    }
  }

  return (
    <div className="mt-2">
      {expandable && (
        <div
          className={`flex h-10 items-center justify-between bg-white text-caption ${expanded ? 'sticky top-0 z-10' : ''}`}
        >
          <span className="text-muted">{plural(days.length, 'day')}</span>
          <button
            type="button"
            className="inline-flex h-full items-center gap-1.5 rounded-md font-semibold text-link underline-offset-4 hover:underline"
            aria-expanded={expanded}
            aria-controls="daily-requests-table"
            onClick={() => {
              showFirstRow();
              setExpanded(!expanded);
            }}
          >
            {expanded ? 'Collapse table' : 'View full table'}
            <ToggleIcon size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <div
        ref={container}
        id="daily-requests-table"
        className={scrollable ? 'max-h-64 overflow-auto' : 'scroll-mt-26'}
        role={scrollable ? 'region' : undefined}
        aria-label={scrollable ? 'Scrollable daily values' : undefined}
        tabIndex={scrollable ? 0 : undefined}
      >
        <table
          className="w-full text-right text-xs whitespace-nowrap text-body tabular-nums sm:text-caption [&_tbody_tr>*]:py-2 [&_th]:font-medium [&_tr]:border-y [&_tr]:border-line [&_tr>*]:px-1 sm:[&_tr>*]:px-2"
          aria-label="Daily requests and missing services"
          aria-describedby={hasGaps ? 'daily-coverage-note' : undefined}
        >
          <thead className={`sticky ${expanded ? 'top-10' : 'top-0'} bg-slate-50 text-muted`}>
            <tr>
              {dayColumns.map((item) => {
                if (item === 'p95 (ms)' && !hasLatency) return null;
                const Icon = item === column ? Direction : ArrowDownUp;
                return (
                  <th
                    key={item}
                    scope="col"
                    className="whitespace-normal first:text-left aria-[sort]:text-link"
                    aria-sort={
                      column === item ? (descending ? 'descending' : 'ascending') : undefined
                    }
                  >
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center justify-center gap-1 py-1 text-inherit hover:text-link max-[26rem]:flex-col max-[26rem]:gap-0.5 sm:gap-1.5"
                      title={
                        item === 'Missing services'
                          ? 'Sort by number of missing services'
                          : undefined
                      }
                      onClick={() => {
                        sortBy(item);
                        showFirstRow();
                      }}
                    >
                      <span>{item}</span>
                      <Icon size={13} aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((day) => (
              <tr key={day.date} className="hover:bg-slate-50">
                <th scope="row" className="text-left">
                  {dateLabel(day.date)}
                </th>
                <td>{count(day.requests)}</td>
                {hasLatency && <td>{count(day.p95Ms ?? null)}</td>}
                <td className="whitespace-normal wrap-anywhere">
                  {day.missingServices.length ? (
                    <span className="inline-flex items-center gap-1.5 text-right">
                      <span>{day.missingServices.join(', ')}</span>{' '}
                      <span className="min-w-5 rounded-md bg-amber-50 px-1 py-0.5 text-center font-semibold text-caution">
                        {day.missingServices.length}
                        <span className="sr-only"> missing</span>
                      </span>
                    </span>
                  ) : (
                    'None'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasGaps && (
        <p id="daily-coverage-note" className="mt-2 text-xs text-muted">
          In Requests, N/A means no data was reported. A zero means services reported no requests.
        </p>
      )}
    </div>
  );
}

export function Traffic({ days }: { days: DailyUsage[] }) {
  const canChart =
    typeof ResizeObserver !== 'undefined' && days.some((day) => day.requests !== null);
  const [table, setTable] = useState(false);

  return (
    <section
      className={`${panel} flex flex-col p-card md:py-4.5 xl:col-span-2`}
      aria-labelledby="traffic-title"
    >
      <div className={panelHeader}>
        <h2 className={heading} id="traffic-title">
          Daily requests
        </h2>
        {canChart && (
          <div
            className="inline-flex gap-0.5 rounded-xl bg-slate-100 p-[3px]"
            role="group"
            aria-label="Daily requests view"
          >
            <button className={viewButton} aria-pressed={!table} onClick={() => setTable(false)}>
              <ChartLine size={15} aria-hidden="true" /> Chart
            </button>
            <button className={viewButton} aria-pressed={table} onClick={() => setTable(true)}>
              <Table2 size={15} aria-hidden="true" /> Table
            </button>
          </div>
        )}
      </div>
      {table || !canChart ? <DayTable days={days} /> : <RequestsChart days={days} />}
    </section>
  );
}
