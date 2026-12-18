import { describe, expect, it } from 'vitest';

import { getServerConfig } from '../src/config.js';

describe('Express deployment settings', () => {
  it('uses loopback for local development', () => {
    expect(getServerConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3001,
      clientOrigins: [],
      serveClient: true,
    });
  });

  it('listens on the production interface and port supplied by the host', () => {
    expect(
      getServerConfig({
        NODE_ENV: 'production',
        PORT: '8181',
        CLIENT_ORIGIN: 'https://dashboard.example.com/',
      }),
    ).toMatchObject({
      host: '0.0.0.0',
      port: 8181,
      clientOrigins: ['https://dashboard.example.com'],
    });
  });

  it('runs only the API on Render and accepts named Vercel origins', () => {
    expect(
      getServerConfig({
        RENDER: 'true',
        PORT: '10000',
        CLIENT_ORIGIN: 'https://app.vercel.app/',
        PREVIEW_ORIGINS: 'https://preview-a.vercel.app, https://preview-b.vercel.app/',
      }),
    ).toEqual({
      host: '0.0.0.0',
      port: 10000,
      serveClient: false,
      clientOrigins: [
        'https://app.vercel.app',
        'https://preview-a.vercel.app',
        'https://preview-b.vercel.app',
      ],
    });
  });

  it.each(['', 'http://app.vercel.app', 'https://*.vercel.app'])(
    'rejects a missing or unsafe Render client origin (%s)',
    (origin) => {
      expect(() => getServerConfig({ RENDER: 'true', CLIENT_ORIGIN: origin })).toThrow(
        'CLIENT_ORIGIN',
      );
    },
  );

  it('requires exact HTTPS preview origins on Render', () => {
    expect(() =>
      getServerConfig({
        RENDER: 'true',
        CLIENT_ORIGIN: 'https://app.vercel.app',
        PREVIEW_ORIGINS: 'https://*.vercel.app',
      }),
    ).toThrow('PREVIEW_ORIGINS');
  });

  it('honors an explicit host', () => {
    expect(getServerConfig({ NODE_ENV: 'production', HOST: '::' }).host).toBe('::');
  });

  it.each(['0', '65536', 'abc', '8080.5'])('rejects port %s', (port) => {
    expect(() => getServerConfig({ PORT: port })).toThrow('PORT');
  });

  it.each(['*', 'https://example.com/path', 'https://user:pw@example.com', 'ftp://example.com'])(
    'rejects an invalid client origin %s',
    (value) => {
      expect(() => getServerConfig({ CLIENT_ORIGIN: value })).toThrow('CLIENT_ORIGIN');
    },
  );
});
