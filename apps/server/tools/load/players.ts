// Simulated players, in a process of their own. They speak to the server like the web client:
// create, join, exchange seeds, play legal turns, and start again when a match ends.
import { commitSeed, createSeed } from '@opentavli/dice';
import {
  isPlayAction,
  type ClientMessage,
  type MatchView,
  type ServerMessage,
} from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  VARIANTS,
  type MatchPlay,
} from '@opentavli/rules';
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { ORIGIN, type PlayersReport } from './report.ts';

const [url = '', matches = '0', visitors = '0', thinkMs = '0', rampMs = '0'] =
  process.argv.slice(2);

const report: PlayersReport = { answers: [], requests: [], started: 0, finished: 0, problems: {} };
let measuring = false;
let stopping = false;
const problem = (what: string): void => {
  if (!stopping) report.problems[what] = (report.problems[what] ?? 0) + 1;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Mostly short, sometimes long, like people. */
const think = () => -Math.log(1 - Math.random()) * Number(thinkMs);

class Player {
  cookie = '';
  #socket: WebSocket | null = null;
  #play: MatchPlay | null = null;
  #slot: MatchView['slot'] = null;
  #seen = 0;
  #seed = createSeed();
  #sent: { key: string; at: number } | null = null;
  #ended: () => void = () => undefined;

  async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const at = performance.now();
    const response = await fetch(url + path, {
      method,
      headers: {
        origin: ORIGIN,
        cookie: this.cookie,
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const [cookie] = response.headers.getSetCookie();
    if (cookie !== undefined) this.cookie = cookie.split(';')[0] ?? '';
    const answer: unknown = await response.json();
    if (!response.ok) problem(`${method} answered ${response.status}`);
    if (measuring && method === 'GET') report.requests.push(performance.now() - at);
    return answer;
  }

  /** Follows a match until it ends. */
  play(id: string): Promise<void> {
    this.#seed = createSeed();
    this.#play = null;
    this.#sent = null;
    return new Promise((resolve) => {
      const socket = new WebSocket(`${url.replace('http', 'ws')}/api/matches/${id}/socket`, {
        headers: { origin: ORIGIN, cookie: this.cookie },
      });
      this.#socket = socket;
      this.#ended = () => {
        socket.close();
        resolve();
      };
      socket.on('message', (data: Buffer) => {
        this.#receive(JSON.parse(data.toString()) as ServerMessage);
      });
      socket.on('error', () => {
        problem('A socket failed');
        resolve();
      });
      socket.on('close', () => {
        if (this.#play?.phase !== 'matchOver') problem('A socket closed during a match');
        resolve();
      });
    });
  }

  #send(message: ClientMessage): void {
    this.#socket?.send(JSON.stringify(message));
  }

  #receive(message: ServerMessage): void {
    switch (message.type) {
      case 'snapshot': {
        const { match } = message;
        this.#slot = match.slot;
        if (match.status === 'finished') {
          this.#ended();
          return;
        }
        this.#play = createPlay(match.format, match.config);
        this.#seen = 0;
        if (match.slot !== null && !match.ready[match.slot]) {
          if (match.status === 'committing') {
            this.#send({ type: 'commit', hash: commitSeed(this.#seed) });
          }
          if (match.status === 'revealing') this.#send({ type: 'reveal', seed: this.#seed });
        }
        this.#follow(match.actions);
        return;
      }
      case 'actions':
        if (message.seq !== this.#seen) problem('An action was missed');
        this.#follow(message.actions);
        return;
      case 'accepted':
        if (this.#sent && measuring) report.answers.push(performance.now() - this.#sent.at);
        this.#sent = null;
        return;
      case 'rejected':
        problem(`An action was rejected: ${message.reason}`);
    }
  }

  #follow(actions: MatchView['actions']): void {
    if (!this.#play || actions.length === 0) return;
    this.#seen += actions.length;
    for (const action of actions) {
      if (isPlayAction(action)) this.#play = applyAction(this.#play, action);
    }
    const { state, phase } = this.#play;
    if (state.turn === this.#slot && (phase === 'roll' || phase === 'move')) {
      setTimeout(() => {
        this.#act();
      }, think());
    }
  }

  #act(): void {
    if (stopping || !this.#play || this.#socket?.readyState !== WebSocket.OPEN) return;
    const { state, phase, dice } = this.#play;
    let action: Extract<ClientMessage, { type: 'act' }>['action'] = { type: 'roll' };
    if (phase === 'move' && dice) {
      const turns = legalTurns(state, dice);
      action = { type: 'turn', steps: turns[Math.floor(Math.random() * turns.length)] ?? [] };
    }
    const key = randomUUID();
    this.#sent = { key, at: performance.now() };
    this.#send({ type: 'act', key, seq: this.#seen, action });
  }
}

async function playOn(index: number): Promise<void> {
  await wait((index / Number(matches)) * Number(rampMs));
  const [host, visitor] = [new Player(), new Player()];
  const variant = VARIANTS[index % VARIANTS.length] ?? 'portes';
  while (!stopping) {
    const { id } = (await host.request('POST', '/api/matches', {
      format: { type: 'game', variant },
      config: DEFAULT_CONFIG,
      clock: 'classic',
      rated: false,
      lobby: false,
    })) as { id: string };
    const hosting = host.play(id);
    await visitor.request('POST', `/api/matches/${id}/join`);
    report.started++;
    await Promise.all([hosting, visitor.play(id)]);
    report.finished++;
  }
}

/** Someone who looks at the lobby and the live matches, which the web client refreshes. */
async function visit(index: number): Promise<void> {
  await wait((index / Number(visitors)) * 5000);
  const visitor = new Player();
  while (!stopping) {
    await visitor.request('GET', '/api/lobby');
    await visitor.request('GET', '/api/live');
    await wait(5000);
  }
}

const everyone = [
  ...Array.from({ length: Number(matches) }, (_, i) => playOn(i)),
  ...Array.from({ length: Number(visitors) }, (_, i) => visit(i)),
];
Promise.all(everyone).catch((error: unknown) => {
  if (stopping) return;
  console.error(error);
  process.exit(1);
});

process.on('message', (command) => {
  if (command === 'measure') measuring = true;
  else if (command === 'report') {
    measuring = false;
    stopping = true;
    process.send?.(report, () => process.exit(0));
  }
});
