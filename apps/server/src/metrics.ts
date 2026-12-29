import type { ClientMessage } from '@opentavli/protocol';
import type { FastifyInstance } from 'fastify';
import { createHash, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from 'prom-client';

const SECONDS = [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5];

/**
 * Numbers about the running server in the format of Prometheus. The labels are fixed words, never
 * anything about a person, a match or a seed.
 */
export class Metrics {
  readonly #registry = new Registry();
  readonly #messages = new Histogram({
    name: 'tavli_message_duration_seconds',
    help: 'Time from receiving a message of a player until it is stored and everyone was told',
    labelNames: ['type'],
    buckets: SECONDS,
    registers: [this.#registry],
  });
  readonly #requests = new Histogram({
    name: 'tavli_http_request_duration_seconds',
    help: 'Time to answer HTTP requests',
    labelNames: ['method', 'route', 'status'],
    buckets: SECONDS,
    registers: [this.#registry],
  });
  readonly #errors = new Counter({
    name: 'tavli_errors_total',
    help: 'Unexpected errors, by where they happened',
    labelNames: ['source'],
    registers: [this.#registry],
  });

  constructor(pool: pg.Pool) {
    // Every instance measures the process it runs in.
    collectDefaultMetrics({ register: this.#registry });
    this.#gauge(
      'tavli_database_connections',
      'Open connections to PostgreSQL',
      () => pool.totalCount,
    );
    this.#gauge(
      'tavli_database_waiting',
      'Queries that wait for a connection to PostgreSQL',
      () => pool.waitingCount,
    );
  }

  #gauge(name: string, help: string, read: () => number): void {
    new Gauge({
      name,
      help,
      registers: [this.#registry],
      collect() {
        this.set(read());
      },
    });
  }

  watchMatches(read: () => { matches: number; connections: number }): void {
    this.#gauge('tavli_matches', 'Matches in memory', () => read().matches);
    this.#gauge('tavli_connections', 'Open WebSockets of matches', () => read().connections);
  }

  message(type: ClientMessage['type'], startedAt: number): void {
    this.#messages.observe({ type }, (performance.now() - startedAt) / 1000);
  }

  error(source: 'match' | 'request' | 'mail' | 'push'): void {
    this.#errors.inc({ source });
  }

  /** Serves the numbers to whoever knows the token. Without a token there is no such page. */
  register(app: FastifyInstance, token: string | undefined): void {
    app.addHook('onResponse', (request, reply, done) => {
      // The pattern of the route, because the address itself can name a player or a match.
      const route = request.routeOptions.url ?? 'unknown';
      const labels = { method: request.method, route, status: String(reply.statusCode) };
      this.#requests.observe(labels, reply.elapsedTime / 1000);
      done();
    });
    if (token === undefined) return;
    const hash = (text: string) => createHash('sha256').update(text).digest();
    const expected = hash(`Bearer ${token}`);
    app.get('/api/metrics', async (request, reply) => {
      if (!timingSafeEqual(hash(request.headers.authorization ?? ''), expected)) {
        reply.callNotFound();
        return reply;
      }
      return reply
        .header('cache-control', 'no-store')
        .type(this.#registry.contentType)
        .send(await this.#registry.metrics());
    });
  }
}
