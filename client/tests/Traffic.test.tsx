import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Traffic } from '../src/components/Traffic';

beforeEach(() => {
  // Give the responsive chart a measurable container in jsdom.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 220));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('explains the partial coverage dot on hover, keyboard focus and tap', async () => {
  const user = userEvent.setup();
  render(
    <Traffic
      days={[{ date: '2026-10-19', requests: 1049175, missingServices: ['web-gateway'] }]}
    />,
  );
  const help = screen.getByRole('button', { name: /partial coverage/i });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  await user.hover(screen.getByText('Partial coverage'));
  expect(screen.getByRole('tooltip')).toHaveTextContent(
    'Only some selected services reported data that day. The yellow dot shows their combined request count.',
  );
  await user.unhover(help);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  screen.getByRole('button', { name: 'Table' }).focus();
  await user.tab();
  expect(help).toHaveFocus();
  expect(help).toHaveAccessibleDescription(/combined request count/);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  expect(help).toHaveFocus();

  await user.pointer({ keys: '[TouchA]', target: help });
  expect(screen.getByRole('tooltip')).toBeVisible();
  await user.pointer({ keys: '[TouchA]', target: screen.getByText('Daily requests') });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('only offers partial coverage help when a day has both reported and missing data', () => {
  const days = [
    { date: '2026-11-12', requests: null, missingServices: ['search', 'ledger'] },
    { date: '2026-11-14', requests: 0, missingServices: [] },
  ];
  const { rerender } = render(<Traffic days={days} />);
  expect(screen.queryByRole('button', { name: /partial coverage/i })).not.toBeInTheDocument();
  rerender(
    <Traffic days={[...days, { date: '2026-11-18', requests: 0, missingServices: ['ledger'] }]} />,
  );
  expect(screen.getByRole('button', { name: /partial coverage/i })).toBeVisible();
});
