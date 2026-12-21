import { screen } from '@testing-library/react';

import type { UserEvent } from '@testing-library/user-event';

export function serviceFilter() {
  return screen.getByRole('button', { name: /^Filter services/ });
}

export async function toggleServices(user: UserEvent, ...names: string[]) {
  await user.click(serviceFilter());
  for (const name of names) {
    await user.click(screen.getByRole('checkbox', { name }));
  }
  await user.click(screen.getByRole('button', { name: 'Done' }));
}
