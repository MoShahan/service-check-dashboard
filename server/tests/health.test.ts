import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { processUsageData } from '../src/data.js';

const usage = processUsageData([]);

describe('GET /api/health', () => {
  it('returns a healthy status', async () => {
    const response = await request(createApp(usage)).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.text).toBe('{"status":"ok"}');
  });

  it('keeps cross-origin access disabled by default', async () => {
    const response = await request(createApp(usage))
      .get('/api/health')
      .set('Origin', 'https://example.com');
    expect(response.get('Access-Control-Allow-Origin')).toBeUndefined();
  });

  it('allows the configured frontend origin for API requests and preflight', async () => {
    const origin = 'https://dashboard.example.com';
    const app = createApp(usage, [origin]);
    await request(app)
      .get('/api/health')
      .set('Origin', origin)
      .expect('Access-Control-Allow-Origin', origin)
      .expect(200);
    await request(app)
      .options('/api/health')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'GET')
      .expect('Access-Control-Allow-Origin', origin)
      .expect('Access-Control-Allow-Methods', /GET/)
      .expect(204);
  });

  it('does not grant access to a different origin', async () => {
    const app = createApp(usage, ['https://dashboard.example.com']);
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://dashboard.example.com.other.test');
    expect(response.get('Access-Control-Allow-Origin')).toBeUndefined();
  });

  it('permits only the Vercel deployments in the allowlist', async () => {
    const origins = ['https://app.vercel.app', 'https://app-preview.vercel.app'];
    const app = createApp(usage, origins);
    for (const origin of origins) {
      await request(app)
        .get('/api/health')
        .set('Origin', origin)
        .expect('Access-Control-Allow-Origin', origin)
        .expect(200);
    }
    const other = await request(app).get('/api/health').set('Origin', 'https://other.vercel.app');
    expect(other.get('Access-Control-Allow-Origin')).toBeUndefined();
  });
});
