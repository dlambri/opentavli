/**
 * Builds the production images and runs them in a Docker project of their own. Plays matches, makes
 * a backup, destroys everything, restores the backup and compares. Removes it all at the end.
 *
 *   pnpm test:deployment
 */
import assert from 'node:assert/strict';
import { execFileSync, fork } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashPassword } from '../apps/server/src/accounts/passwords.ts';
import { ORIGIN } from '../apps/server/tools/load/report.ts';
import { DEFAULT_CONFIG } from '../packages/rules/src/index.ts';

const root = join(import.meta.dirname, '..');
const PORT = 8180;
const url = `http://127.0.0.1:${PORT}`;
/** The simulated players say that they come from here. */
const origin = ORIGIN;

const folder = mkdtempSync(join(tmpdir(), 'tavli-deployment-'));
const secret = () => randomBytes(32).toString('hex');
const token = secret();
writeFileSync(
  join(folder, 'env'),
  Object.entries({
    SITE_ADDRESS: ':80',
    ORIGIN: origin,
    POSTGRES_PASSWORD: secret(),
    COOKIE_SECRET: secret(),
    METRICS_TOKEN: token,
    SMTP_URL: 'smtp://127.0.0.1:1',
    MAIL_FROM: 'test@localhost',
    HTTP_PORT: `127.0.0.1:${PORT}`,
    HTTPS_PORT: '127.0.0.1:8543',
    // As behind Cloudflare Tunnel. These tests reach the web server from Docker's own network.
    UPSTREAM_PROXIES: '10.0.0.0/8 172.16.0.0/12 192.168.0.0/16',
    CLIENT_IP_HEADER: 'Cf-Connecting-Ip',
  })
    .map(([name, value]) => `${name}=${value}\n`)
    .join(''),
);
const env = {
  ...process.env,
  COMPOSE_PROJECT_NAME: 'tavli-deployment-test',
  COMPOSE_ENV_FILES: join(folder, 'env'),
  BACKUP_DIR: folder.replaceAll('\\', '/'),
  START: 'yes',
  VERSION: '',
};
const run = (command: string, args: string[]): string =>
  execFileSync(command, args, {
    cwd: join(root, 'deploy'),
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 1e9,
  });
const compose = (...args: string[]) => run('docker', ['compose', '--progress', 'quiet', ...args]);
const step = (text: string) => {
  console.log(`${new Date().toISOString().slice(11, 19)} ${text}`);
};

/** A digest of all rows. PostgreSQL adds a random word to each dump, which does not count. */
function digest(): string {
  const dump = compose('exec', '-T', 'postgres', 'pg_dump', '-U', 'tavli', '-d', 'tavli');
  const rows = dump.split('\n').filter((line) => !/^\\(un)?restrict /.test(line));
  return createHash('sha256').update(rows.join('\n')).digest('hex');
}
const count = (rows: string): number =>
  Number(
    compose(
      ...['exec', '-T', 'postgres', 'psql', '-U', 'tavli', '-d', 'tavli', '-At'],
      ...['-c', `SELECT count(*) FROM ${rows}`],
    ),
  );

async function checkPages(): Promise<void> {
  const page = await fetch(`${url}/learn/portes`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  assert.equal(page.headers.get('content-security-policy'), "frame-ancestors 'none'");
  assert.equal(page.headers.get('x-frame-options'), 'DENY');
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.match(page.headers.get('strict-transport-security') ?? '', /max-age=\d{8}/);
  assert.equal(page.headers.get('server'), null);
  assert.match(html, /http-equiv="Content-Security-Policy"/);

  const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1] ?? assert.fail('No script');
  const asset = await fetch(url + script, { headers: { 'accept-encoding': 'gzip' } });
  assert.match(asset.headers.get('cache-control') ?? '', /immutable/);
  assert.equal(asset.headers.get('content-encoding'), 'gzip');
  const missing = await fetch(`${url}/assets/missing.js`);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('cache-control'), null);
  const worker = await fetch(`${url}/service-worker.js`);
  assert.match(worker.headers.get('content-type') ?? '', /javascript/);
  assert.equal(worker.headers.get('cache-control'), 'no-cache');

  const authorization = `Bearer ${token}`;
  const metrics = await fetch(`${url}/api/metrics`, { headers: { authorization } });
  assert.equal(metrics.status, 404, 'The metrics must not be public');
}

/** The server must count a visitor by the address from Cloudflare, not by one that they claim. */
async function checkVisitorAddress(): Promise<void> {
  const headers = { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.9' };
  assert.equal((await fetch(`${url}/api/health/ready`, { headers })).status, 200);
  const logs = compose('logs', 'server');
  assert.ok(logs.includes('203.0.113.7'), 'The address from Cloudflare did not arrive');
  assert.ok(!logs.includes('198.51.100.9'), 'A visitor can claim an address');
}

/** The virtual machine uses this file. It needs journald, which not every computer has. */
function checkFileOfVirtualMachine(): void {
  const files = ['-f', 'compose.yml', '-f', 'compose.vm.yml', '--profile', 'public'];
  env.VERSION = '0000000';
  const { services } = JSON.parse(compose(...files, 'config', '--format', 'json')) as {
    services: Record<string, { ports?: { host_ip?: string }[]; logging: { driver: string } }>;
  };
  for (const [name, { ports = [], logging }] of Object.entries(services)) {
    assert.ok(
      ports.every((port) => port.host_ip === '127.0.0.1'),
      `${name} has an open port`,
    );
    assert.equal(logging.driver, 'journald', name);
  }
}

/** Plays with the simulated players of the load test, slowly enough for the limits of the server. */
async function play(seconds: number): Promise<void> {
  const players = fork(join(root, 'apps/server/tools/load/players.ts'), [
    url,
    '6',
    '0',
    '100',
    '0',
  ]);
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  const report = await new Promise<{ problems: Record<string, number> }>((resolve, reject) => {
    players.once('message', (message) => {
      resolve(message as { problems: Record<string, number> });
    });
    players.once('exit', () => {
      reject(new Error('The players stopped'));
    });
    players.send('report');
  });
  assert.deepEqual(report.problems, {});
}

/** Someone with a match, to see that the cookie still opens it after the restore. */
async function guest(): Promise<() => Promise<unknown>> {
  const created = await fetch(`${url}/api/matches`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({
      format: { type: 'game', variant: 'fevga' },
      config: DEFAULT_CONFIG,
      clock: 'classic',
      rated: false,
      lobby: false,
    }),
  });
  assert.equal(created.status, 201, await created.clone().text());
  const { id } = (await created.json()) as { id: string };
  const cookie = created.headers.getSetCookie()[0]?.split(';')[0] ?? '';
  return async () => {
    const response = await fetch(`${url}/api/matches/${id}`, { headers: { cookie } });
    return { status: response.status, match: await response.json() };
  };
}

/** An administrator restarts the server. Docker has to start it again. */
async function restart(): Promise<void> {
  const password = secret();
  const email = 'admin@example.org';
  const hash = await hashPassword(password);
  compose(
    ...['exec', '-T', 'postgres', 'psql', '-U', 'tavli', '-d', 'tavli', '-c'],
    `INSERT INTO users (id, name, email, password_hash, verified_at, admin)
     VALUES ('${randomUUID()}', 'Admin', '${email}', '${hash}', now(), true)`,
  );
  const post = (path: string, body: object, cookie = '') =>
    fetch(url + path, {
      method: 'POST',
      headers: { origin, cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const signedIn = await post('/api/account/sign-in', { email, password, locale: 'en' });
  assert.equal(signedIn.status, 200, await signedIn.clone().text());
  const cookie = signedIn.headers.getSetCookie()[0]?.split(';')[0] ?? '';
  const startedAt = async (): Promise<string | null> => {
    const response = await fetch(`${url}/api/admin`, { headers: { cookie } }).catch(() => null);
    if (!response?.ok) return null;
    return ((await response.json()) as { startedAt: string }).startedAt;
  };
  const before = await startedAt();
  assert.ok(before);
  assert.equal((await post('/api/admin/restart', { password }, cookie)).status, 200);
  for (let i = 0; i < 60; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const now = await startedAt();
    if (now !== null && now !== before) return;
  }
  assert.fail('The server did not come back');
}

try {
  step('Building and starting');
  compose('up', '-d', '--build', '--wait');
  await checkPages();
  await checkVisitorAddress();
  checkFileOfVirtualMachine();
  step('Playing');
  const look = await guest();
  await play(25);
  assert.ok(count("matches WHERE status = 'finished'") > 0, 'No match was played to the end');

  step('Restarting from the admin page');
  await restart();
  await play(3);

  step('Backing up');
  const seen = await look();
  compose('stop', 'server');
  const before = digest();
  const file = run('sh', ['backup.sh']).trim();

  step('Destroying everything');
  compose('down', '--volumes');
  compose('up', '-d', '--wait');
  assert.equal(count('matches'), 0);

  step('Restoring');
  // The server notes in unfinished matches that it was away, so compare before it starts.
  env.START = 'no';
  run('sh', ['restore.sh', file]);
  assert.equal(digest(), before);
  compose('up', '-d', '--wait');
  assert.deepEqual(await look(), seen);
  await play(3);
  step('The restored database is the same, and the app works with it.');
} catch (error) {
  console.error(compose('logs', '--tail', '40'));
  throw error;
} finally {
  compose('down', '--volumes', '--rmi', 'local');
  rmSync(folder, { recursive: true });
}
