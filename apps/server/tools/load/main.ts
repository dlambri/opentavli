// Plays many matches at once against a server of its own and reports how long it takes.
// Needs the PostgreSQL and Redis of Docker Compose. Uses a new database, and removes it.
import { Redis } from 'ioredis';
import { fork, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { cpus, totalmem } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { loadConfig } from '../../src/config.ts';
import { percentile, type PlayersReport, type ServerReport } from './report.ts';

const { values } = parseArgs({
  options: {
    matches: { type: 'string', default: '500' },
    visitors: { type: 'string', default: '200' },
    /** The average time that a player takes for a roll, and again for a turn. */
    think: { type: 'string', default: '2000' },
    seconds: { type: 'string', default: '60' },
    processes: { type: 'string', default: '3' },
  },
});
const seconds = Number(values.seconds);
const processes = Number(values.processes);
const RAMP_MS = 15_000;
const TARGET_MS = 50;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const config = loadConfig(process.env);
const database = `load_${Date.now()}`;
const admin = new pg.Client({ connectionString: config.DATABASE_URL });
await admin.connect();
await admin.query(`CREATE DATABASE ${database}`);
const databaseUrl = new URL(config.DATABASE_URL);
databaseUrl.pathname = database;
const redisUrl = new URL(config.REDIS_URL);
redisUrl.pathname = '9';

const start = (file: string, args: string[] = [], env = {}): ChildProcess =>
  fork(new URL(file, import.meta.url), args, { env: { ...process.env, ...env } });
const answer = async <T>(child: ChildProcess): Promise<T> => {
  const [message] = (await Promise.race([
    once(child, 'message'),
    once(child, 'exit').then(() => {
      throw new Error('A part of the load test stopped');
    }),
  ])) as [T];
  return message;
};

const children: ChildProcess[] = [];
try {
  const server = start('./server.ts', [], {
    DATABASE_URL: databaseUrl.href,
    REDIS_URL: redisUrl.href,
  });
  children.push(server);
  const { url } = await answer<{ url: string }>(server);
  while (!(await fetch(`${url}/api/health/ready`)).ok) await wait(100);

  const share = (total: string, i: number) => String(Math.floor((Number(total) + i) / processes));
  const players = Array.from({ length: processes }, (_, i) =>
    start('./players.ts', [
      url,
      share(values.matches, i),
      share(values.visitors, i),
      values.think,
      String(RAMP_MS),
    ]),
  );
  children.push(...players);
  await wait(RAMP_MS + 5000);
  for (const child of [server, ...players]) child.send('measure');
  await wait(seconds * 1000);

  const serverAnswer = answer<{ report: ServerReport }>(server);
  const playersAnswers = players.map((child) => answer<PlayersReport>(child));
  server.send('report');
  const { report } = await serverAnswer;
  players.forEach((child) => child.send('report'));
  const reports = await Promise.all(playersAnswers);
  // Requests that were on their way end first.
  await wait(500);
  server.send('stop');
  await once(server, 'exit');

  const acts = report.samples['act'] ?? [];
  const line = (name: string, times: number[]) => {
    const [p50, p95, p99] = [0.5, 0.95, 0.99].map((s) => percentile(times, s).toFixed(1));
    const max = percentile(times, 1).toFixed(1);
    console.log(`${name.padEnd(34)} ${p50} / ${p95} / ${p99} / ${max} ms (${times.length})`);
  };
  const [cpu] = cpus();
  const problems = new Map<string, number>();
  for (const [what, times] of reports.flatMap((part) => Object.entries(part.problems))) {
    problems.set(what, (problems.get(what) ?? 0) + times);
  }
  console.log(`${cpu?.model ?? 'Unknown processor'}, ${cpus().length} threads,`);
  console.log(
    `${Math.round(totalmem() / 2 ** 30)} GB, Node ${process.version}, ${process.platform}`,
  );
  console.log(`${values.matches} matches, ${values.visitors} visitors, ${seconds} s,`);
  console.log(`${(acts.length / seconds).toFixed(0)} actions per second. p50 / p95 / p99 / max:`);
  line('Action, in the server', acts);
  line(
    'Action, as the player sees it',
    reports.flatMap(({ answers }) => answers),
  );
  line(
    'Lobby and live matches',
    reports.flatMap(({ requests }) => requests),
  );
  console.log(
    `Event loop delay p99 ${report.loopP99Ms.toFixed(1)} ms, max ${report.loopMaxMs.toFixed(1)} ms`,
  );
  console.log(`Server: ${report.cpuShare.toFixed(2)} cores, ${report.memoryMb.toFixed(0)} MB`);
  const count = (key: 'started' | 'finished') => reports.reduce((sum, part) => sum + part[key], 0);
  console.log(`Matches started ${count('started')}, finished ${count('finished')}`);
  console.log('Problems:', problems.size === 0 ? 'none' : Object.fromEntries(problems));
  const passed = acts.length > 0 && percentile(acts, 0.95) < TARGET_MS && problems.size === 0;
  console.log(passed ? 'Passed' : `Failed: the target is p95 under ${TARGET_MS} ms, no problems`);
  process.exitCode = passed ? 0 : 1;
} finally {
  children.forEach((child) => child.kill());
  await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
  await admin.end();
  const redis = new Redis(redisUrl.href);
  await redis.flushdb();
  redis.disconnect();
}
