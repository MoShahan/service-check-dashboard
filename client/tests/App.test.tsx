import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveApiBaseUrl } from '../api-base';
import App from '../src/App';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('App', () => {
  it.each([
    [undefined, '/api/health'],
    ['https://api.example.com/api', 'https://api.example.com/api/health'],
  ])('checks the API at %s and shows a connected state', async (base, expectedUrl) => {
    vi.stubEnv('VITE_API_BASE_URL', base);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Service Usage Dashboard' })).toBeInTheDocument();
    expect(await screen.findByText('API connected')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(expectedUrl);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    new Response('<html>Frontend fallback</html>'),
    Response.json({ status: 'unhealthy' }),
    Response.json({ status: 'ok' }, { status: 503 }),
  ])('rejects an invalid health response', async (response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    render(<App />);
    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
  });

  it('reports an unavailable API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    render(<App />);
    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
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
