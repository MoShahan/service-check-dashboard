import { CircleQuestionMark } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import type { ReactNode } from 'react';

type Props = {
  label: string;
  children: ReactNode;
  trigger?: ReactNode;
  align?: 'left' | 'right' | 'stretch';
  triggerClassName?: string;
};

const placement = {
  left: 'left-0 w-68 max-w-[calc(100vw-4rem)]',
  right: 'right-0 w-68 max-w-[calc(100vw-5rem)]',
  stretch: 'inset-x-0',
};

export function HelpTooltip({ label, children, trigger, align = 'left', triggerClassName }: Props) {
  const id = useId();
  const help = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<'preview' | 'pinned' | null>(null);
  const open = mode !== null;
  const defaultTrigger = `-my-1 h-8 text-muted hover:text-link focus-visible:text-link ${
    trigger ? 'gap-1 rounded-md' : 'w-8 rounded-full hover:bg-tint'
  }`;

  useEffect(() => {
    if (!open) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape') setMode(null);
    }
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !help.current?.contains(event.target)) setMode(null);
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismissOutside);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismissOutside);
    };
  }, [open]);

  return (
    <span
      ref={help}
      className="flex items-center self-stretch"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !open) setMode('preview');
      }}
      onPointerLeave={() => {
        if (mode === 'preview') setMode(null);
      }}
    >
      <button
        type="button"
        className={`inline-flex items-center justify-center motion-safe:transition-colors ${triggerClassName ?? defaultTrigger}`}
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onFocus={() => setMode('preview')}
        onBlur={() => setMode(null)}
        onClick={() => setMode(mode === 'pinned' ? null : 'pinned')}
      >
        {trigger}
        <CircleQuestionMark size={16} aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`absolute top-full z-20 pt-1.5 ${placement[align]}`}
        >
          <span className="block rounded-xl bg-ink px-3.5 py-3 text-caption leading-5 text-white shadow-lg">
            {children}
          </span>
        </span>
      )}
    </span>
  );
}
