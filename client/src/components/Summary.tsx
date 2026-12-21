import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Lightbulb,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import { cost, count, percent, periodLabel, plural } from '../format';

import { HelpTooltip } from './HelpTooltip';
import { heading, metricGrid, panel, panelHeader, warningBadge } from './ui';

import type { Dashboard } from '../dashboard';

function describeRequests({ serviceBreakdown, daily }: Dashboard) {
  const services = plural(serviceBreakdown.length, 'service');
  const days = plural(daily.length, 'day');
  const reporting = serviceBreakdown.filter((row) => row.metrics !== null).length;
  const observedDays = daily.filter((day) => day.requests !== null).length;
  if (reporting === serviceBreakdown.length && observedDays === daily.length) {
    return `Requests received ${reporting === 1 ? 'by' : 'across'} ${services} over ${days}`;
  }

  const scope = reporting < serviceBreakdown.length ? `${reporting} of ${services}` : services;
  const period = observedDays < daily.length ? `on ${observedDays} of ${days}` : `over ${days}`;
  return `Requests recorded for ${scope} ${period}`;
}

export function MetricCards({ data }: { data: Dashboard }) {
  const { metrics } = data;
  const cards = [
    {
      label: 'Total requests',
      icon: Activity,
      value: count(metrics?.totalRequests ?? null),
      detail: describeRequests(data),
    },
    {
      label: 'Error rate',
      icon: CircleAlert,
      value: percent(metrics?.errorRatePercent ?? null),
      detail: metrics ? plural(metrics.totalErrors, 'failed request') : 'No recorded requests',
    },
    {
      label: 'Recorded cost',
      icon: Wallet,
      value: cost(metrics?.recordedCostUsd ?? null),
      detail: 'USD including credits',
    },
  ];

  return (
    <dl className={metricGrid} aria-label="Usage summary">
      {cards.map(({ label, icon: Icon, value, detail }) => (
        <div
          className={`${panel} relative grid min-h-20.5 grid-cols-[minmax(0,1fr)_auto] content-center gap-x-2 py-3.5 pr-4 pl-15.5 max-[22rem]:pl-3.5 md:block md:p-4 lg:px-card lg:py-5`}
          key={label}
        >
          <dt className="font-[550] text-body md:pr-10">
            {label}
            <span className="absolute top-1/2 left-3.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg bg-tint text-brand max-[22rem]:hidden md:top-4 md:right-4 md:left-auto md:translate-y-0 xl:top-5 xl:right-5 xl:size-10 xl:rounded-xl">
              <Icon size={21} className="max-xl:size-4.5" aria-hidden="true" />
            </span>
          </dt>
          <dd className="col-start-2 row-span-2 row-start-1 self-center text-[clamp(1.2rem,5vw,1.5rem)] leading-tight font-[660] tracking-[-0.045em] wrap-anywhere md:mt-2 md:mb-1 md:text-2xl lg:text-[clamp(1.65rem,2.35vw,2.125rem)]">
            {value}
          </dd>
          <dd className="col-start-1 text-xs text-balance text-muted max-md:mt-0.5 lg:text-caption">
            {detail}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const insightPanel = `${panel} flex flex-col p-card lg:sticky lg:top-4 lg:py-5.5`;

type InsightProps = {
  insight: Dashboard['insight'];
  days: number;
  selected: boolean;
  onSelect: (service: string) => void;
};

export function Insight({ insight, days, selected, onSelect }: InsightProps) {
  const title = (
    <div className="relative flex items-center">
      <h2 id="insight-title" className={heading}>
        <Lightbulb className="text-brand" size={19} aria-hidden="true" />
        Service insight
      </h2>
      <HelpTooltip label="How Service insight works">
        We highlight the service whose error rate rose the most between the first and last 7 days of
        your selection. The increase must be at least {insight.thresholdPercentagePoints} percentage
        points.
      </HelpTooltip>
    </div>
  );

  if (insight.status !== 'increase') {
    const insufficient = insight.status === 'insufficient-data';
    const Icon = insufficient ? Clock3 : CheckCircle2;
    const explanation =
      days < 14
        ? 'Select at least 14 days to compare two separate seven-day periods.'
        : 'Each period needs daily coverage and at least one request for the same service.';
    return (
      <section className={insightPanel} aria-labelledby="insight-title">
        {title}
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-muted">
          <Icon aria-hidden="true" size={26} />
          <h3 className="mt-3.5 mb-1.5 text-lg font-semibold tracking-tight text-ink">
            {insufficient ? 'Not enough data' : 'No significant increase'}
          </h3>
          <p className="leading-relaxed">
            {insufficient
              ? explanation
              : `Across ${plural(insight.comparedServices, 'service')}, no error rate rose by ${insight.thresholdPercentagePoints} percentage points or more between the first and last weeks.`}
          </p>
        </div>
      </section>
    );
  }

  const { first, last, service, errorRateRatio } = insight;
  const multiple = errorRateRatio?.toFixed(1);
  return (
    <section className={insightPanel} aria-labelledby="insight-title">
      <div className={panelHeader}>
        {title}
        <span className={warningBadge}>
          <TrendingUp size={14} aria-hidden="true" /> Rising rate
        </span>
      </div>
      <h3 className="mt-4.5 mb-1.5 text-xl font-semibold tracking-tight wrap-anywhere md:text-2xl lg:mt-6">
        {service}
      </h3>
      <p className="leading-relaxed text-pretty text-body">
        {multiple && multiple !== '1.0' ? (
          <>
            The error rate rose to{' '}
            <strong className="font-semibold text-danger">{multiple}×</strong> its first-week level.
          </>
        ) : (
          `The error rate rose from ${percent(first.errorRatePercent)} to ${percent(last.errorRatePercent)}.`
        )}
      </p>
      <div
        className="relative my-4 grid grid-cols-2 rounded-xl border border-line bg-canvas py-3 text-center tabular-nums"
        role="group"
        aria-label="Weekly error rates"
      >
        {[first, last].map((period) => (
          <div key={period.from} className="grid gap-1 first:border-r first:border-line">
            <span className="text-caption font-medium text-body">
              {period === first ? 'First week' : 'Last week'}
            </span>
            <strong
              className={`text-2xl leading-tight font-semibold tracking-tight max-[22rem]:text-xl ${period === last ? 'text-danger' : 'text-ink'}`}
            >
              {period.errorRatePercent > 0 && period.errorRatePercent < 0.005
                ? '<0.01%'
                : percent(period.errorRatePercent)}
            </strong>
            <span className="text-xs text-muted">{periodLabel(period.from, period.to)}</span>
          </div>
        ))}
        <span className="absolute inset-0 m-auto grid size-7 place-items-center rounded-full border border-line bg-white text-muted">
          <ArrowRight size={15} aria-hidden="true" />
        </span>
      </div>
      <button
        className="mt-auto flex items-center justify-between border-t border-line pt-4 font-semibold text-link underline-offset-4 hover:underline"
        onClick={() => onSelect(selected ? '' : service)}
      >
        {selected ? 'Show all services' : 'View service'}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
