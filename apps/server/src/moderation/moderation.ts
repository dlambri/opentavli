import {
  FOREVER,
  type Audit,
  type AuditAction,
  type AuditEntry,
  type Case,
  type CreateReport,
  type Report,
  type Sanction,
} from '@opentavli/protocol';
import { and, asc, desc, eq, isNull, lt, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { randomUUID } from 'node:crypto';
import { findPlayer } from '../community/social.ts';
import type { Database, Transaction } from '../db/database.ts';
import { auditLog, chatMessages, matchPlayers, reports, users } from '../db/schema.ts';
import { AppError } from '../errors.ts';
import type { User } from '../sessions.ts';
import { signalOf } from './signals.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REPORTS = 50;
const AUDIT_PAGE = 50;
const CASE_ENTRIES = 20;

export interface ModerationOptions {
  db: Database;
  /** Ends the matches and tournaments of an account that has just been suspended. */
  onSuspend: (userId: string) => Promise<void>;
}

/** Reports by players, and what moderators do about them. Every decision is in the audit log. */
export class Moderation {
  readonly #db: Database;
  readonly #onSuspend: ModerationOptions['onSuspend'];

  constructor({ db, onSuspend }: ModerationOptions) {
    this.#db = db;
    this.#onSuspend = onSuspend;
  }

  async report(reporter: User, { name, reason, text, matchId }: CreateReport): Promise<void> {
    const target = await findPlayer(this.#db, name);
    if (target.id === reporter.id) throw new AppError('invalid');
    const match = matchId ?? null;
    await this.#db.transaction(async (tx) => {
      const seats =
        match === null
          ? []
          : await tx.select().from(matchPlayers).where(eq(matchPlayers.matchId, match));
      const slot = seats.find(({ userId }) => userId === target.id)?.slot ?? null;
      if (match !== null && slot === null) throw new AppError('invalid');
      // Chat is private to the two players, so only they can attach it.
      const mayReadChat = seats.some(({ userId }) => userId === reporter.id);
      const chat =
        match === null || !mayReadChat
          ? []
          : await tx
              .select()
              .from(chatMessages)
              .where(eq(chatMessages.matchId, match))
              .orderBy(asc(chatMessages.at));
      const [known] = await tx
        .select({ id: reports.id })
        .from(reports)
        .where(
          and(
            eq(reports.reporterId, reporter.id),
            eq(reports.targetId, target.id),
            eq(reports.reason, reason),
            match === null ? isNull(reports.matchId) : eq(reports.matchId, match),
            isNull(reports.closedAt),
          ),
        );
      const evidence = chat.map(({ id, slot: author, at, content }) => ({
        id,
        slot: author,
        at: at.toISOString(),
        content,
      }));
      // The same report again brings the open one up to date.
      if (known) {
        await tx.update(reports).set({ text, chat: evidence }).where(eq(reports.id, known.id));
        return;
      }
      await tx.insert(reports).values({
        id: randomUUID(),
        reason,
        text,
        reporterId: reporter.id,
        targetId: target.id,
        matchId: match,
        slot,
        chat: evidence,
      });
    });
  }

  /** The open reports, the oldest first. */
  async openReports(): Promise<Report[]> {
    const target = alias(users, 'target');
    const reporter = alias(users, 'reporter');
    const rows = await this.#db
      .select({ report: reports, target: target.name, reporter: reporter.name })
      .from(reports)
      .innerJoin(target, eq(target.id, reports.targetId))
      .leftJoin(reporter, eq(reporter.id, reports.reporterId))
      .where(isNull(reports.closedAt))
      .orderBy(asc(reports.at))
      .limit(MAX_REPORTS);
    return rows.map(({ report, ...names }) => {
      const { id, at, reason, text, matchId, slot, chat, signal } = report;
      return { id, at: at.toISOString(), reason, text, matchId, slot, chat, signal, ...names };
    });
  }

  async closeReport(moderator: User, id: string, upheld: boolean): Promise<void> {
    await this.#db.transaction(async (tx) => {
      const [report] = await tx
        .update(reports)
        .set({ closedAt: new Date() })
        .where(and(eq(reports.id, id), isNull(reports.closedAt)))
        .returning();
      if (!report) throw new AppError('closed');
      await log(tx, {
        moderatorId: moderator.id,
        action: upheld ? 'upholdReport' : 'dismissReport',
        targetId: report.targetId,
        note: [report.reason, report.text].filter(Boolean).join(': '),
      });
    });
  }

  async sanction(moderator: User, name: string, { type, days, note }: Sanction): Promise<Case> {
    const target = await findPlayer(this.#db, name);
    // Only administrators can deal with moderators, and only the command line with administrators.
    if (target.moderator || target.admin) throw new AppError('notAllowed');
    const until =
      days === 0 ? null : new Date(days === null ? FOREVER : Date.now() + days * DAY_MS);
    await this.#db.transaction(async (tx) => {
      await tx
        .update(users)
        .set(type === 'mute' ? { mutedUntil: until } : { suspendedUntil: until })
        .where(eq(users.id, target.id));
      await log(tx, {
        moderatorId: moderator.id,
        action: until ? type : (`un${type}` as const),
        targetId: target.id,
        until,
        note,
      });
    });
    if (type === 'suspend' && until) await this.#onSuspend(target.id);
    return this.case(name);
  }

  /** Gives someone a role or takes it away. Only the command line of the server calls it. */
  async appoint(name: string, on: boolean, role: 'moderator' | 'admin' = 'moderator') {
    const { id } = await findPlayer(this.#db, name);
    await this.#db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ [role]: on })
        .where(eq(users.id, id));
      await log(tx, {
        moderatorId: null,
        action:
          role === 'admin' ? (on ? 'appointAdmin' : 'dismissAdmin') : on ? 'appoint' : 'dismiss',
        targetId: id,
        note: '',
      });
    });
  }

  async case(name: string): Promise<Case> {
    const { id, moderator, admin, mutedUntil, suspendedUntil } = await findPlayer(this.#db, name);
    const [entries, signal] = await Promise.all([
      this.#entries(eq(auditLog.targetId, id), CASE_ENTRIES),
      signalOf(this.#db, id),
    ]);
    return {
      moderator: moderator || admin,
      mutedUntil: active(mutedUntil),
      suspendedUntil: active(suspendedUntil),
      signal,
      entries,
    };
  }

  /** The audit log, newest first. */
  async audit(before?: number): Promise<Audit> {
    const entries = await this.#entries(
      before === undefined ? undefined : lt(auditLog.id, before),
      AUDIT_PAGE + 1,
    );
    return { entries: entries.slice(0, AUDIT_PAGE), more: entries.length > AUDIT_PAGE };
  }

  async #entries(filter: SQL | undefined, limit: number): Promise<AuditEntry[]> {
    const target = alias(users, 'target');
    const moderator = alias(users, 'moderator');
    const rows = await this.#db
      .select({ entry: auditLog, target: target.name, moderator: moderator.name })
      .from(auditLog)
      .leftJoin(target, eq(target.id, auditLog.targetId))
      .leftJoin(moderator, eq(moderator.id, auditLog.moderatorId))
      .where(filter)
      .orderBy(desc(auditLog.id))
      .limit(limit);
    return rows.map(({ entry: { id, at, action, until, note }, ...names }) => ({
      id,
      at: at.toISOString(),
      action,
      until: until?.toISOString() ?? null,
      note,
      ...names,
    }));
  }
}

/** The end of a mute or suspension that is in force now. */
export const active = (until: Date | null): string | null =>
  until && until > new Date() ? until.toISOString() : null;

interface NewEntry {
  moderatorId: string | null;
  action: AuditAction;
  /** Null when it is not about an account. */
  targetId: string | null;
  until?: Date | null;
  note: string;
}
export const log = (tx: Transaction, entry: NewEntry) => tx.insert(auditLog).values(entry);
