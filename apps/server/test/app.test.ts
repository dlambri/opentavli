import { readinessSchema } from '@opentavli/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

const up = () => Promise.resolve();
const down = () => Promise.reject(new Error('refused'));
const hanging = () => new Promise<never>(() => undefined);

describe('health checks', () => {
  let app: ReturnType<typeof buildApp> | undefined;
  afterEach(() => app?.close());

  async function get(url: string, probes: AppOptions['probes']) {
    app = buildApp({ logLevel: 'silent', probes, probeTimeoutMs: 20 });
    return app.inject(url);
  }

  it('is live even when dependencies are down', async () => {
    const response = await get('/api/health/live', { database: down, redis: down });
    expect(response.statusCode).toBe(200);
  });

  it('is ready when both dependencies answer', async () => {
    const response = await get('/api/health/ready', { database: up, redis: up });
    expect(response.statusCode).toBe(200);
    expect(readinessSchema.parse(response.json()).status).toBe('ready');
  });

  it.each([
    ['fails', down],
    ['hangs', hanging],
  ])('is unavailable when a dependency %s', async (_name, redis) => {
    const response = await get('/api/health/ready', { database: up, redis });
    expect(response.statusCode).toBe(503);
    expect(readinessSchema.parse(response.json())).toEqual({
      status: 'unavailable',
      checks: { database: 'up', redis: 'down' },
    });
  });
});

describe('loadConfig', () => {
  it('has development defaults', () => {
    expect(loadConfig({}).PORT).toBe(3001);
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow();
  });

  it('requires explicit services in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/required in production/);
  });
});
