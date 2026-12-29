import { operatorSchema, readinessSchema } from '@opentavli/protocol';
import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import type pg from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { safeError } from '../src/errors.ts';

const down = () => Promise.reject(new Error('refused'));
const hanging = () => new Promise<never>(() => undefined);

describe('without its services', () => {
  let app: FastifyInstance | undefined;
  afterEach(() => app?.close());

  async function start(
    probe: () => Promise<never>,
    options: Partial<AppOptions> = {},
  ): Promise<FastifyInstance> {
    app = await buildApp({
      logLevel: 'silent',
      pool: { query: probe, connect: down } as unknown as pg.Pool,
      redis: { ping: probe, defineCommand: () => undefined } as unknown as Redis,
      cookieSecret: 'x'.repeat(32),
      origins: ['http://web.test'],
      mailer: { send: down },
      probeTimeoutMs: 20,
      ...options,
    });
    return app;
  }

  it('is live but not ready', async () => {
    const server = await start(down);
    expect((await server.inject('/api/health/live')).statusCode).toBe(200);
    const response = await server.inject('/api/health/ready');
    expect(response.statusCode).toBe(503);
    expect(readinessSchema.parse(response.json())).toEqual({
      status: 'unavailable',
      checks: { database: 'down', redis: 'down' },
    });
  });

  it('does not wait for a service that hangs', async () => {
    const response = await (await start(hanging)).inject('/api/health/ready');
    expect(response.statusCode).toBe(503);
  });

  it('names its operator if it knows one', async () => {
    const ask = async (server: FastifyInstance) =>
      operatorSchema.parse((await server.inject('/api/operator')).json());
    const operator = { name: 'Ada', address: 'Street 1, Town', email: 'ada@example.org' };
    expect(await ask(await start(down))).toEqual({ operator: null });
    await app?.close();
    expect(await ask(await start(down, { operator }))).toEqual({ operator });
  });

  it('answers match requests with an error code', async () => {
    const response = await (await start(down)).inject('/api/matches/abcdefghijkl');
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: 'unavailable' });
  });
});

describe('loadConfig', () => {
  it('has development defaults', () => {
    expect(loadConfig({}).PORT).toBe(3001);
  });

  it('reads a list of origins', () => {
    expect(loadConfig({ ORIGINS: 'https://a.test, https://b.test' }).ORIGINS).toEqual([
      'https://a.test',
      'https://b.test',
    ]);
  });

  it('rejects an invalid port and a short secret', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow();
    expect(() => loadConfig({ COOKIE_SECRET: 'short' })).toThrow();
  });

  it('requires explicit settings in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/COOKIE_SECRET.*production/);
    const settings = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://tavli:tavli@database/tavli',
      REDIS_URL: 'redis://redis',
      ORIGINS: 'https://a.test',
      SMTP_URL: 'smtps://mail.test',
      MAIL_FROM: 'no-reply@a.test',
    };
    expect(loadConfig({ ...settings, COOKIE_SECRET: 'x'.repeat(32) }).PORT).toBe(3001);
    const known = loadConfig({}).COOKIE_SECRET;
    expect(() => loadConfig({ ...settings, COOKIE_SECRET: known })).toThrow(/development/);
  });

  it('reads the trusted proxies', () => {
    expect(loadConfig({}).TRUSTED_PROXIES).toEqual([]);
    const list = '10.0.0.0/8, fd00::/8, 192.0.2.1, loopback';
    expect(loadConfig({ TRUSTED_PROXIES: list }).TRUSTED_PROXIES).toEqual([
      '10.0.0.0/8',
      'fd00::/8',
      '192.0.2.1',
      'loopback',
    ]);
    // Everyone could then pretend to be anyone.
    for (const wrong of ['true', '*', '10.0.0.0/x', 'proxy.test']) {
      expect(() => loadConfig({ TRUSTED_PROXIES: wrong })).toThrow();
    }
  });
});

describe('safeError', () => {
  it('drops query parameters, which can hold seeds', () => {
    const cause = Object.assign(new Error('connection lost'), { code: '57P01', detail: 'SECRET' });
    const error = new Error('Failed query: update … params: SECRET', { cause });
    expect(JSON.stringify(safeError(error))).not.toContain('SECRET');
    expect(safeError(error)).toMatchObject({ message: 'connection lost', code: '57P01' });
    expect(JSON.stringify(safeError(new Error('Failed query: SECRET')))).not.toContain('SECRET');
  });
});
