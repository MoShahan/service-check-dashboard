import { HelpTooltip } from './HelpTooltip';

import type { Dataset } from '../dashboard';

const choices = [
  { id: 'october', month: 'October', label: 'October original dataset' },
  { id: 'november', month: 'November', label: 'November demo dataset' },
] as const;

type Props = {
  dataset: Dataset;
  onChange: (next: Dataset) => void;
};

export function DatasetSwitch({ dataset, onChange }: Props) {
  return (
    <div className="relative ml-auto flex items-center gap-0.5 sm:gap-1">
      <div
        role="group"
        aria-label="Dataset"
        className="inline-flex gap-0.5 rounded-xl bg-slate-100 p-[3px]"
      >
        {choices.map(({ id, month, label }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={dataset === id}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-body hover:text-link aria-pressed:bg-white aria-pressed:text-link aria-pressed:shadow-sm motion-safe:transition-colors min-[25rem]:px-2 sm:text-caption min-[32rem]:px-3"
            onClick={() => onChange(id)}
          >
            <span className="sm:hidden md:max-lg:inline">{month.slice(0, 3)}</span>
            <span className="hidden sm:inline md:max-lg:hidden">{month}</span>
            {id === 'november' && (
              <span className="rounded bg-tint px-1 py-0.5 text-[0.625rem] font-semibold text-link max-[22rem]:hidden">
                Demo
              </span>
            )}
          </button>
        ))}
      </div>
      <HelpTooltip label="About the datasets" align="right">
        <strong>October</strong> uses the original data supplied for this project.{' '}
        <strong>November</strong> is a separate synthetic demo with duplicates, conflicts and error
        spikes. Compare Nov 12 (no reports) with Nov 14 (zero requests).
      </HelpTooltip>
    </div>
  );
}
