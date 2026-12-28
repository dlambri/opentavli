import type { DependencyStatus, Readiness } from '@opentavli/protocol';
import Fastify, { type FastifyInstance } from 'fastify';

export interface AppOptions {
  logLevel: string;
  /** Each probe resolves when its dependency answers and rejects otherwise. */
  probes: { database: () => Promise<unknown>; redis: () => Promise<unknown> };
  probeTimeoutMs?: number;
}

async function check(probe: () => Promise<unknown>, timeoutMs: number): Promise<DependencyStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Probe timed out'));
    }, timeoutMs);
  });
  try {
    await Promise.race([probe(), timeout]);
    return 'up';
  } catch {
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}

export function buildApp({ logLevel, probes, probeTimeoutMs = 2000 }: AppOptions): FastifyInstance {
  const app = Fastify({ logger: { level: logLevel } });

  app.get('/api/health/live', () => ({ status: 'live' }));

  app.get('/api/health/ready', async (_request, reply): Promise<Readiness> => {
    const [database, redis] = await Promise.all([
      check(probes.database, probeTimeoutMs),
      check(probes.redis, probeTimeoutMs),
    ]);
    const ready = database === 'up' && redis === 'up';
    void reply.code(ready ? 200 : 503).header('cache-control', 'no-store');
    return { status: ready ? 'ready' : 'unavailable', checks: { database, redis } };
  });

  return app;
}
