import type { Signal } from '@opentavli/protocol';
import { and, asc, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import type { Database } from '../db/database.ts';
import { matchActions, matches, matchPlayers, matchSignals, reports } from '../db/schema.ts';
import type { Comparison, PlayedMatch } from './compare.ts';

/** The latest matches that count. */
const RECENT_MATCHES = 20;
/** Below this there is not enough to say anything. */
const MIN_MATCHES = 5;
const MIN_DECISIONS = 150;
/**
 * Above this share, a person should have a look. In test games, copies of the engine reached 0.94 to
 * 1.00, and players that only choose what looks best at once stayed between 0.77 and 0.91.
 */
export const SUSPICIOUS_AGREEMENT = 0.92;
/** Matches that ended longer ago are not compared any more, for example after a long downtime. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** After a moderator has closed a report by the server, the next one waits this long. */
const QUIET_MS = 30 * 24 * 60 * 60 * 1000;
/** A long match can take minutes on a small server. */
const COMPARE_TIMEOUT_MS = 15 * 60_000;

/** The sum of the latest rated matches of an account, or null if there are none. */
export async function signalOf(db: Database, userId: string): Promise<Signal | null> {
  const rows = await db
    .select()
    .from(matchSignals)
    .where(eq(matchSignals.userId, userId))
    .orderBy(desc(matchSignals.at))
    .limit(RECENT_MATCHES);
  const sum = (pick: (row: (typeof rows)[number]) => number) =>
    rows.reduce((total, row) => total + pick(row), 0);
  const decisions = sum((row) => row.decisions);
  const turns = sum((row) => row.turns);
  if (decisions === 0 || turns === 0) return null;
  const mean = sum((row) => row.seconds) / turns;
  const variance = Math.max(0, sum((row) => row.squaredSeconds) / turns - mean * mean);
  return {
    matches: rows.length,
    decisions,
    agreement: sum((row) => row.agreed) / decisions,
    averageLoss: sum((row) => row.loss) / decisions,
    timeVariation: mean === 0 ? 0 : Math.sqrt(variance) / mean,
  };
}

export const isSuspicious = ({ matches: played, decisions, agreement }: Signal): boolean =>
  played >= MIN_MATCHES && decisions >= MIN_DECISIONS && agreement >= SUSPICIOUS_AGREEMENT;

/**
 * Compares finished rated matches with the engine, one after the other and in a worker thread. A
 * suspicious result only creates a report. It never changes anything for the player.
 */
export class Signals {
  readonly #db: Database;
  readonly #onError: (error: unknown) => void;
  #running: Promise<void> | null = null;
  #worker: Worker | null = null;
  #closed = false;

  constructor(db: Database, onError: (error: unknown) => void) {
    this.#db = db;
    this.#onError = onError;
  }

  /** Checks all matches that have not been checked yet. */
  run(): Promise<void> {
    this.#running ??= this.#checkAll()
      .catch((error: unknown) => {
        if (!this.#closed) this.#onError(error);
      })
      .finally(() => {
        this.#running = null;
      });
    return this.#running;
  }

  /** A match that is being compared is compared again after the next start. */
  async close(): Promise<void> {
    this.#closed = true;
    await this.#worker?.terminate();
    await this.#running;
  }

  #isClosed(): boolean {
    return this.#closed;
  }

  async #checkAll(): Promise<void> {
    while (!this.#closed) {
      const [match] = await this.#db
        .select()
        .from(matches)
        .where(
          and(
            matches.rated,
            eq(matches.status, 'finished'),
            isNull(matches.checkedAt),
            gt(matches.endedAt, new Date(Date.now() - MAX_AGE_MS)),
          ),
        )
        .orderBy(asc(matches.endedAt))
        .limit(1);
      if (!match) return;
      const { id, format, config } = match;
      const actions = await this.#db
        .select({ at: matchActions.at, action: matchActions.action })
        .from(matchActions)
        .where(eq(matchActions.matchId, id))
        .orderBy(asc(matchActions.seq));
      let result: [Comparison, Comparison] | null = null;
      try {
        result = await this.#compare({ format, config, actions });
      } catch (error) {
        if (this.#isClosed()) return;
        // Trying it again for ever would keep the later matches waiting.
        this.#onError(error);
      }
      await this.#save(id, result);
    }
  }

  #compare(match: PlayedMatch): Promise<[Comparison, Comparison]> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./compare-worker.ts', import.meta.url), {
        workerData: match,
      });
      this.#worker = worker;
      const timer = setTimeout(() => void worker.terminate(), COMPARE_TIMEOUT_MS);
      worker.on('message', (message: unknown) => {
        // `node --watch` makes workers send messages about their files as well.
        if (Array.isArray(message)) resolve(message as [Comparison, Comparison]);
      });
      worker.once('error', reject);
      worker.once('exit', () => {
        clearTimeout(timer);
        this.#worker = null;
        // Has no effect after a message.
        reject(new Error('The comparison with the engine stopped early'));
      });
    });
  }

  async #save(matchId: string, result: [Comparison, Comparison] | null): Promise<void> {
    const userIds = await this.#db.transaction(async (tx) => {
      await tx.update(matches).set({ checkedAt: new Date() }).where(eq(matches.id, matchId));
      const seats = await tx.select().from(matchPlayers).where(eq(matchPlayers.matchId, matchId));
      const known = seats.flatMap(({ slot, userId }) =>
        userId && result ? [{ matchId, userId, ...result[slot] }] : [],
      );
      if (known.length > 0) await tx.insert(matchSignals).values(known).onConflictDoNothing();
      return known.map(({ userId }) => userId);
    });
    for (const userId of userIds) await this.#flag(userId);
  }

  async #flag(userId: string): Promise<void> {
    const signal = await signalOf(this.#db, userId);
    if (!signal || !isSuspicious(signal)) return;
    const [recent] = await this.#db
      .select({ id: reports.id })
      .from(reports)
      .where(
        and(
          eq(reports.targetId, userId),
          eq(reports.reason, 'engine'),
          or(
            isNull(reports.closedAt),
            gt(reports.closedAt, sql`now() - ${`${QUIET_MS} milliseconds`}::interval`),
          ),
        ),
      )
      .limit(1);
    if (recent) return;
    await this.#db.insert(reports).values({
      id: randomUUID(),
      reason: 'engine',
      text: '',
      targetId: userId,
      chat: [],
      signal,
    });
  }
}
