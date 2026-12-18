import { ChartLine, Table2 } from 'lucide-react';
import { useState } from 'react';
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

import { count, dateLabel } from '../format';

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
        {day.requests === null ? 'No requests recorded' : `${count(day.requests)} requests`}
      </b>
      {day.p95Ms !== undefined && <span>p95 {day.p95Ms === null ? 'N/A' : `${day.p95Ms} ms`}</span>}
      {day.missingServices.length > 0 && <span>Missing {day.missingServices.join(', ')}</span>}
    </div>
  );
}

function RequestsChart({ days }: { days: DailyUsage[] }) {
  const partial = days.some((day) => day.requests !== null && day.missingServices.length);
  const gaps = days.some((day) => day.requests === null);

  return (
    <>
      <div className="my-3.5 flex flex-wrap gap-x-3.5 gap-y-2 text-xs text-muted md:gap-x-5 md:text-caption">
        <span className="inline-flex items-center gap-2">
          <span className="h-[3px] w-4 rounded bg-brand" /> Requests
        </span>
        {partial && (
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-partial" /> Partial coverage
          </span>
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
            margin={{ top: 12, right: 16, bottom: 0, left: 0 }}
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
              domain={[0, 'auto']}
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

function DayTable({ days }: { days: DailyUsage[] }) {
  const hasLatency = days.some((day) => day.p95Ms !== undefined);
  return (
    <div
      className="mt-3.5 h-63 overflow-auto"
      role="region"
      aria-label="Scrollable daily values"
      tabIndex={0}
    >
      <table
        className="w-full text-right text-caption whitespace-nowrap text-body tabular-nums [&_td]:p-2 [&_th]:p-2 [&_th]:font-medium [&_tr]:border-y [&_tr]:border-line"
        aria-label="Daily requests and missing services"
      >
        <thead className="sticky top-0 bg-slate-50 text-muted">
          <tr>
            <th scope="col" className="text-left">
              Date
            </th>
            <th scope="col">Requests</th>
            {hasLatency && <th scope="col">p95 (ms)</th>}
            <th scope="col">Missing services</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date} className="hover:bg-slate-50">
              <th scope="row" className="text-left">
                {dateLabel(day.date)}
              </th>
              <td>{count(day.requests)}</td>
              {hasLatency && <td>{count(day.p95Ms ?? null)}</td>}
              <td className="whitespace-normal wrap-anywhere">
                {day.missingServices.join(', ') || 'None'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Traffic({ days }: { days: DailyUsage[] }) {
  const canChart = typeof ResizeObserver !== 'undefined';
  const [table, setTable] = useState(!canChart);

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
      {table ? <DayTable days={days} /> : <RequestsChart days={days} />}
    </section>
  );
}
