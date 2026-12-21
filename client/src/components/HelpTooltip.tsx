import { CircleQuestionMark } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import type { ReactNode } from 'react';

type Props = {
  label: string;
  children: ReactNode;
  trigger?: ReactNode;
  align?: 'left' | 'right';
};

export function HelpTooltip({ label, children, trigger, align = 'left' }: Props) {
  const id = useId();
  const help = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'preview' | 'pinned' | null>(null);
  const open = mode !== null;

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
    <div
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
        className={`-my-1 inline-flex h-8 items-center justify-center text-muted hover:text-link focus-visible:text-link motion-safe:transition-colors ${
          trigger ? 'gap-1 rounded-md' : 'w-8 rounded-full hover:bg-tint'
        }`}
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
        <div
          id={id}
          role="tooltip"
          className={`absolute top-full z-20 w-68 pt-1.5 ${
            align === 'right'
              ? 'right-0 max-w-[calc(100vw-5rem)]'
              : 'left-0 max-w-[calc(100vw-4rem)]'
          }`}
        >
          <p className="rounded-xl bg-ink px-3.5 py-3 text-caption leading-5 text-white shadow-lg">
            {children}
          </p>
        </div>
      )}
    </div>
  );
}
