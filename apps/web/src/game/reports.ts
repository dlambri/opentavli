import type { Level } from '@opentavli/engine';
import {
  matchFormatSchema,
  matchIdSchema,
  MAX_REPORTED_ACTIONS,
  playActionSchema,
  ruleConfigSchema,
} from '@opentavli/protocol';
import { RULES_VERSION, type MatchPlay } from '@opentavli/rules';
import { z } from 'zod';
import { errorCode, sendGame } from '../online/api.ts';
import { readStorage, writeStorage } from '../storage.ts';
import type { ReportId } from './saved-game.ts';

/**
 * Tells the server about matches against the computer, for the list of the administrators. The
 * match itself never waits for it. What could not be sent stays in the browser until it can.
 */

const STORAGE_KEY = 'game-reports';
/** Matches with something to send. The oldest ones make room. */
const MAX_WAITING = 20;
/** Several actions go together. */
const DELAY_MS = 1000;
const RETRY_MS = 30_000;

const waitingSchema = z.array(
  z.object({
    id: matchIdSchema,
    key: z.uuid(),
    startedAt: z.number(),
    rulesVersion: z.literal(RULES_VERSION),
    level: z.literal([1, 2, 3, 4, 5]),
    format: matchFormatSchema,
    config: ruleConfigSchema,
    actions: z.array(playActionSchema),
    left: z.boolean(),
  }),
);
type Waiting = z.infer<typeof waitingSchema>[number];

function load(): Waiting[] {
  try {
    return waitingSchema.parse(JSON.parse(readStorage(STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

const store = (waiting: readonly Waiting[]) =>
  writeStorage(STORAGE_KEY, waiting.length > 0 ? JSON.stringify(waiting) : null);

/** How many actions of a match the server has, as far as this page knows. */
const sent = new Map<string, number>();
/** The server does not want these. */
const refused = new Set<string>();

export function newReport(): ReportId {
  // The last 12 digits of such a UUID are all random.
  const id = crypto.randomUUID().slice(-12);
  return { id, key: crypto.randomUUID(), startedAt: Date.now() };
}

interface Reported {
  game: MatchPlay | null;
  bot?: Level | undefined;
  report?: ReportId | undefined;
}

/** Notes the current match. `left` says that the player gives it up. */
export function reportGame({ game, bot, report }: Reported, left = false): void {
  // Before the first roll there is nothing to see.
  if (!game || !bot || !report || game.actions.length === 0 || refused.has(report.id)) return;
  const gaveUp = left && game.phase !== 'matchOver';
  if (!gaveUp && sent.get(report.id) === game.actions.length) return;
  const { format, config, actions } = game;
  const entry: Waiting = {
    ...report,
    ...{ rulesVersion: RULES_VERSION, level: bot, format, config, actions: [...actions] },
    left: gaveUp,
  };
  const others = load().filter(({ id }) => id !== report.id);
  store([...others, entry].slice(-MAX_WAITING));
  schedule(DELAY_MS);
}

let timer: ReturnType<typeof setTimeout> | undefined;
let dueAt = Infinity;
let sending = false;

function schedule(ms: number): void {
  // Nothing may push an earlier time back, or a fast player would never be reported.
  if (Date.now() + ms >= dueAt) return;
  clearTimeout(timer);
  dueAt = Date.now() + ms;
  timer = setTimeout(() => {
    dueAt = Infinity;
    void sendAll();
  }, ms);
}

/** Sends everything that waits. Runs once at a time. */
async function sendAll(): Promise<void> {
  if (sending) {
    schedule(DELAY_MS);
    return;
  }
  sending = true;
  try {
    for (const entry of load()) await sendOne(entry);
  } catch {
    // No connection, or the server is busy.
    schedule(RETRY_MS);
  } finally {
    sending = false;
  }
}

async function sendOne(entry: Waiting): Promise<void> {
  const { id, key, startedAt, rulesVersion, format, config, level, actions, left } = entry;
  let from = Math.min(sent.get(id) ?? 0, actions.length);
  let done = false;
  try {
    while (!done) {
      const next = actions.slice(from, from + MAX_REPORTED_ACTIONS);
      const isLast = from + next.length === actions.length;
      const { count } = await sendGame(id, {
        ...{ key, rulesVersion, format, config, level, from },
        age: Math.max(0, Date.now() - startedAt),
        actions: next,
        left: left && isLast,
      });
      done = isLast && count === actions.length;
      // The server has more than this page, from another tab. That one reports the rest.
      if (count > actions.length) done = true;
      // It did not take anything, although this page began where it said.
      if (!done && count === from) throw new Error('The report was not accepted');
      from = count;
      sent.set(id, count);
    }
  } catch (error) {
    if (!['invalid', 'notAllowed'].includes(errorCode(error))) throw error;
    refused.add(id);
  }
  // The match may have gone on in the meantime.
  store(load().filter((other) => other.id !== id || !isSame(other, entry)));
}

const isSame = (a: Waiting, b: Waiting) =>
  refused.has(a.id) || (a.actions.length === b.actions.length && a.left === b.left);

/** Sends what an earlier visit left behind. */
export function sendReports(): void {
  if (load().length > 0) schedule(DELAY_MS);
}
