import { ArrowRight, Check, ChevronDown, Layers, RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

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

type PickerProps = {
  services: string[];
  selected: string[];
  onChange: (names: string[]) => void;
};

function ServicePicker({ services, selected, onChange }: PickerProps) {
  const [open, setOpen] = useState(false);
  const groupId = useId();
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const all = !selected.length || selected.length === services.length;
  const label = all
    ? 'All services'
    : selected.length === 1
      ? selected[0]
      : `${selected.length} selected`;

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function toggle(name: string) {
    onChange(
      selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name],
    );
  }

  return (
    <div
      ref={picker}
      className="relative min-w-0 max-sm:col-start-1 max-sm:row-start-2 sm:max-lg:col-span-2"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') close();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className={`${control} w-full text-left font-medium text-ink disabled:opacity-55 aria-expanded:border-brand aria-expanded:ring-3 aria-expanded:ring-brand/10`}
        aria-label={`Filter services, ${label}`}
        aria-expanded={open}
        aria-controls={open ? groupId : undefined}
        disabled={!services.length}
        onClick={() => setOpen(!open)}
      >
        <Layers className="text-muted" size={17} aria-hidden="true" />
        <span className="flex-1 truncate">{label}</span>
        <ChevronDown
          className={`text-muted ${open ? 'rotate-180' : ''}`}
          size={16}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={groupId}
          role="group"
          aria-label="Choose services"
          className="absolute top-full left-0 z-30 mt-1.5 w-64 min-w-full rounded-xl border border-line bg-white p-1.5 text-sm shadow-lg sm:max-lg:right-0 sm:max-lg:left-auto"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-1 pb-1">
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 font-medium text-body hover:bg-tint aria-pressed:text-link"
              aria-pressed={all}
              onClick={() => {
                onChange([]);
                close();
              }}
            >
              All services
              {all && <Check size={15} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="min-h-9 rounded-lg px-2 font-semibold text-link hover:bg-tint"
              onClick={close}
            >
              Done
            </button>
          </div>
          <div className="mt-1 max-h-[min(42dvh,18rem)] overflow-y-auto overscroll-contain">
            {services.map((name) => (
              <label
                key={name}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-body hover:bg-slate-50 has-checked:bg-tint has-checked:font-medium has-checked:text-link"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 cursor-pointer accent-brand"
                  checked={selected.includes(name)}
                  onChange={() => toggle(name)}
                />
                <span className="wrap-anywhere">{name}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ResetFilters({ onReset }: { onReset: () => void }) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div
      className="relative size-11 self-center max-sm:col-start-2 max-sm:row-start-2"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <button
        type="button"
        className={`${iconButton} size-full cursor-pointer rounded-xl focus-visible:bg-tint focus-visible:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:transition-colors`}
        aria-label="Reset"
        aria-describedby={showTooltip ? 'reset-tooltip' : undefined}
        onFocus={() => setShowTooltip(true)}
        onBlur={() => setShowTooltip(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setShowTooltip(false);
        }}
        onClick={() => {
          setShowTooltip(false);
          onReset();
        }}
      >
        <RotateCcw size={19} aria-hidden="true" />
      </button>
      {showTooltip && (
        <div className="absolute right-0 bottom-full z-10 pb-2" role="tooltip" id="reset-tooltip">
          <span className="block rounded-lg bg-ink px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-md">
            Reset all filters
          </span>
        </div>
      )}
    </div>
  );
}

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
      <ServicePicker
        services={options?.services ?? []}
        selected={filters.services}
        onChange={(services) => onChange({ ...filters, services })}
      />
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
      <ResetFilters onReset={() => onChange(defaultFilters)} />
      {dateError && (
        <p className="col-span-full text-danger" role="alert" id="date-error">
          {dateError}
        </p>
      )}
    </div>
  );
}
