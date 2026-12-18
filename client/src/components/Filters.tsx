import { ArrowRight, ChevronDown, Layers, RotateCcw, Search, X } from 'lucide-react';
import { useRef } from 'react';

import { defaultFilters } from '../dashboard';

import { iconButton } from './ui';

import type { Filters, ServiceList } from '../dashboard';

const field =
  'relative flex min-h-11 min-w-0 items-center rounded-xl border border-field bg-white text-body shadow-panel hover:border-slate-400 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/10 motion-safe:transition';
const control = `${field} gap-2.5 px-3.5 sm:max-md:gap-1.5 sm:max-md:px-2.5`;
const dateInput =
  'h-full min-w-0 flex-1 rounded-md text-[0.84rem] text-ink focus:bg-tint focus:text-link focus:outline-none max-[22rem]:text-xs max-sm:max-w-38 lg:w-33.5 lg:flex-none [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-55';

type Props = {
  filters: Filters;
  options: ServiceList | null;
  onChange: (filters: Filters) => void;
  dateError: string;
};

export function FilterBar({ filters, options, onChange, dateError }: Props) {
  const searchInput = useRef<HTMLInputElement>(null);
  const dateProps = {
    className: dateInput,
    min: options?.from ?? '',
    max: options?.to ?? '',
    disabled: !options?.from || !options.to,
    'aria-invalid': !!dateError,
    'aria-describedby': dateError ? 'date-error' : undefined,
  };

  return (
    <div
      className="mt-1 grid grid-cols-[minmax(0,1fr)_2.75rem] gap-2.5 sm:grid-cols-[minmax(0,1fr)_7.5rem_2.75rem] md:grid-cols-[minmax(0,1fr)_8rem_auto] lg:grid-cols-[minmax(10rem,1fr)_11.5rem_auto_auto] xl:grid-cols-[minmax(12rem,1fr)_minmax(12rem,21%)_auto_auto] xl:gap-3"
      role="search"
      aria-label="Filter dashboard"
    >
      <div className={`${control} max-sm:col-span-full`}>
        <Search className="text-muted" size={18} aria-hidden="true" />
        <input
          ref={searchInput}
          className="h-full min-w-0 flex-1 text-base text-ink placeholder:text-muted focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
          type="search"
          aria-label="Search services"
          placeholder="Search services…"
          autoComplete="off"
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
        />
        {filters.search && (
          <button
            className={`${iconButton} -mr-2 size-7.5 rounded-full`}
            aria-label="Clear search"
            onClick={() => {
              onChange({ ...filters, search: '' });
              searchInput.current?.focus();
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div
        className={`${control} justify-between max-sm:col-start-1 max-sm:row-start-2 sm:max-lg:col-span-2`}
      >
        <Layers className="pointer-events-none text-muted" size={17} aria-hidden="true" />
        <select
          className="absolute inset-0 size-full min-w-0 appearance-none pr-9 pl-10 text-base font-medium text-ellipsis text-ink focus:outline-none disabled:opacity-55 sm:text-sm sm:max-md:pr-7 sm:max-md:pl-8.5"
          aria-label="Service"
          value={filters.service}
          disabled={!options?.services.length}
          onChange={(event) => onChange({ ...filters, service: event.target.value })}
        >
          <option value="">All services</option>
          {options?.services.map((service) => (
            <option key={service} value={service}>
              {service}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none text-muted" size={16} aria-hidden="true" />
      </div>
      <div
        className={`${field} justify-between gap-2 px-3.5 font-medium tabular-nums max-lg:col-span-2 max-[26rem]:gap-0.5 max-[26rem]:px-2 has-[[aria-invalid=true]]:border-danger`}
        role="group"
        aria-label="Date range"
      >
        <input
          type="date"
          aria-label="Start date"
          title="Start date"
          {...dateProps}
          value={filters.from || dateProps.min}
          onChange={(event) => onChange({ ...filters, from: event.target.value })}
        />
        <ArrowRight className="text-muted" size={15} aria-hidden="true" />
        <input
          type="date"
          aria-label="End date"
          title="End date"
          {...dateProps}
          value={filters.to || dateProps.max}
          onChange={(event) => onChange({ ...filters, to: event.target.value })}
        />
      </div>
      <button
        className={`${field} justify-center gap-2 font-medium hover:text-link max-sm:col-start-2 max-sm:row-start-2 md:px-4`}
        aria-label="Reset"
        onClick={() => onChange(defaultFilters)}
      >
        <RotateCcw size={16} aria-hidden="true" />
        <span className="hidden md:inline">Reset</span>
      </button>
      {dateError && (
        <p className="col-span-full text-danger" role="alert" id="date-error">
          {dateError}
        </p>
      )}
    </div>
  );
}
