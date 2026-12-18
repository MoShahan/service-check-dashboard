import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('shows the dashboard title and connected state', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Service Usage Dashboard' })).toBeInTheDocument();
    expect(await screen.findByText('API connected')).toBeInTheDocument();
  });

  it('reports an unavailable API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    render(<App />);
    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
  });
});
