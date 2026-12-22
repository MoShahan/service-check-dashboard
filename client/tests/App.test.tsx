import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveApiBaseUrl } from '../api-base';
import App from '../src/App';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('reports connection failures in the dashboard with a retry action', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    render(<App />);
    expect(screen.getByRole('link', { name: 'ServiceLens' })).toHaveAttribute('href', '#overview');
    expect(screen.getByRole('heading', { name: 'Service Usage Dashboard' })).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the API');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(within(screen.getByRole('banner')).queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('API build configuration', () => {
  it.each(['https://your-api.onrender.com', 'https://your-api.onrender.com/api/'])(
    'uses the Render API base once for %s on Vercel',
    (value) => {
      expect(resolveApiBaseUrl(value, 'vercel')).toBe('https://your-api.onrender.com/api');
    },
  );

  it.each([undefined, '', '/api', 'http://your-api.onrender.com'])(
    'rejects %s on Vercel instead of sending requests to the static site',
    (value) => {
      expect(() => resolveApiBaseUrl(value, 'vercel')).toThrow('VITE_API_BASE_URL');
    },
  );

  it.each([
    [undefined, '/api'],
    ['', '/api'],
    ['/api/', '/api'],
    ['https://api.example.com', 'https://api.example.com/api'],
    ['https://api.example.com/api/', 'https://api.example.com/api'],
    ['https://example.com/v1/', 'https://example.com/v1'],
  ])('resolves %s to %s', (value, expected) => {
    expect(resolveApiBaseUrl(value)).toBe(expected);
  });

  it.each([
    'api.example.com',
    'ftp://example.com',
    'https://user:pw@example.com',
    'https://example.com/api?key=test',
  ])('rejects invalid or private URL components in %s', (value) => {
    expect(() => resolveApiBaseUrl(value)).toThrow('VITE_API_BASE_URL');
  });
});
