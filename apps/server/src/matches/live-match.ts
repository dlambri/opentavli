import { commitSeed, createSeed, deriveRoll } from '@opentavli/dice';
import {
  isPlayAction,
  KEEP_DORMANT_DAYS,
  type ChatMessage,
  type ChatRefusal,
  type ClientAction,
  type ClientMessage,
  type ClockAction,
  type CurrentMatch,
  type Invitation,
  type LoggedAction,
  type MatchInfo,
  type MatchRecord,
  type MatchStatus,
  type MatchView,
  type Proposal,
  type ProposalTerms,
  type Rejection,
  type SentInvitation,
  type ServerMessage,
  type Transcript,
} from '@opentavli/protocol';
import { otherPlayer, RulesError, type Dice, type PlayAction, type Player } from '@opentavli/rules';
import { AppError } from '../errors.ts';
import type { Identity } from '../sessions.ts';
import {
  applyEntry,
  clockDeadline,
  newMatchState,
  viewClock,
  type LogEntry,
  type MatchState,
} from './match-state.ts';
import type { MatchStore, StoredMatch } from './match-store.ts';

/** One connected browser window of a player or a spectator. */
export interface Connection {
  send: (message: ServerMessage) => void;
  close: () => void;
}

export interface LiveMatchOptions {
  store: MatchStore;
  /** Whether players may write their own words. */
  chatText: () => boolean;
  /** How long each step of the seed exchange may take. */
  seedTimeoutMs: number;
  /** Reports a failure that no caller is waiting for. */
  onError: (error: unknown) => void;
  /** Called when this copy must not be used any more, because a write failed. */
  onAbandon: () => void;
  /** Called when `openInvitation` may have changed. */
  onInvitation: () => void;
  /** Called when someone is needed who does not have the match open. */
  onWanted: (wanted: Wanted) => void;
}

export interface Wanted {
  playerId: string;
  /** join: a guest of theirs is there. continue: the opponent wants to go on. */
  why: 'join' | 'continue';
  /** The name of the other one, or null for a guest. */
  by: string | null;
}

/** A match in the lobby that can be joined now. */
export type OpenInvitation = Pick<
  StoredMatch,
  'id' | 'format' | 'config' | 'clock' | 'rated' | 'players' | 'createdAt'
>;

/** How long an invitation can be accepted. */
const INVITATION_MS = 24 * 60 * 60 * 1000;
/** How long the host of a new match in the lobby may take to connect. */
const ARRIVAL_MS = 10_000;
/** How long the host of a match in the lobby may be away before it is withdrawn. */
const ABSENCE_MS = 60_000;

/** How long someone who wanted to start probably still waits for the host. */
const GUEST_READY_MS = 5 * 60_000;

/** After a no, the same player can ask again after this time. */
const PROPOSAL_REST_MS = 15_000;
/** The same person is not called again for the same match within this time. */
const WANTED_REST_MS = 10 * 60_000;
const KEEP_DORMANT_MS = KEEP_DORMANT_DAYS * 24 * 60 * 60 * 1000;

/** How long people can write to each other after a match. */
const CHAT_AFTER_MS = 60 * 60 * 1000;
/** A player can send this many messages in this time. */
const CHAT_BURST = 5;
const CHAT_WINDOW_MS = 10_000;
const MAX_CHAT_MESSAGES = 300;
/** More people than this cannot watch one match. */
const MAX_WATCHERS = 200;
/** A player can have a match open in this many windows. */
const MAX_WINDOWS = 10;

export function invitationExpired({ status, createdAt }: StoredMatch): boolean {
  return status === 'waiting' && Date.now() - createdAt.getTime() > INVITATION_MS;
}

function toPlayAction(action: Exclude<ClientAction, { type: 'roll' }>, player: Player): PlayAction {
  return action.type === 'turn' ? action : { ...action, player };
}

/**
 * The one authority over a match while it is in memory. Everything that changes it runs through
 * a queue, one step at a time, and is written to the database before anyone hears of it.
 */
export class LiveMatch {
  readonly #options: LiveMatchOptions;
  #match: StoredMatch;
  #state: MatchState;
  readonly #connections: [Set<Connection>, Set<Connection>] = [new Set(), new Set()];
  readonly #watchers = new Set<Connection>();
  /** When each player sent the latest messages. */
  readonly #chatTimes: [number[], number[]] = [[], []];
  #queue: Promise<unknown> = Promise.resolve();
  #timer: NodeJS.Timeout | undefined;
  #closed = false;
  #wasIdle = false;
  /** When the host was last seen, or this copy was loaded. Null before the host has connected. */
  #hostLeftAt: number | null = null;
  readonly #loadedAt = Date.now();
  #proposal: Proposal | null = null;
  #proposals = 0;
  /** When a proposal of each player was last declined. */
  readonly #declinedAt: [number, number] = [0, 0];
  /** When the invited player last wanted to start without the host. */
  #guestReadyAt = 0;
  /** When each player was last called. */
  readonly #wantedAt: [number, number] = [0, 0];

  constructor(match: StoredMatch, options: LiveMatchOptions) {
    this.#match = match;
    this.#options = options;
    this.#state = match.log.reduce(
      (state, entry) => applyEntry(state, match.clockSettings, entry),
      newMatchState(match.format, match.config, match.clockSettings),
    );
    this.#schedule();
  }

  /** The seat of someone with these ids, the most important first. */
  slotOf(ids: readonly string[]): Player | null {
    for (const id of ids) {
      const slot = this.#match.players.findIndex((player) => player.playerId === id);
      if (slot === 0 || slot === 1) return slot;
    }
    return null;
  }

  info(slot: Player | null): MatchInfo {
    const { id, status, format, config, clock, clockSettings, rated, lobby } = this.#match;
    const [host = null, visitor = null] = this.#match.players.map(({ view }) => view);
    const players: MatchInfo['players'] = [host, visitor];
    const { tournamentId, invited } = this.#match;
    return {
      id,
      status,
      format,
      config,
      clock,
      clockSettings,
      rated,
      lobby,
      slot,
      players,
      tournamentId,
      // The host learns afterwards, too, whose invitation has come to nothing.
      invited:
        status === 'waiting' || (status === 'cancelled' && slot === 0)
          ? (invited?.name ?? null)
          : null,
    };
  }

  /** The invitation as the invited account sees it, or null if it is not open. */
  invitationFor(userId: string): Invitation | null {
    const { id, status, invited, format, clock, rated, players, createdAt } = this.#match;
    const [host] = players;
    if (status !== 'waiting' || invited?.id !== userId || !host) return null;
    if (invitationExpired(this.#match)) return null;
    return {
      id,
      at: createdAt.toISOString(),
      format,
      clock,
      rated,
      host: host.view,
      hostOnline: this.#connections[0].size > 0,
    };
  }

  /** The open invitation by name as its host sees it, or null if there is none. */
  sentInvitation(): SentInvitation | null {
    const { id, status, invited, format, clock, rated } = this.#match;
    if (status !== 'waiting' || !invited || invitationExpired(this.#match)) return null;
    const ready = Date.now() - this.#guestReadyAt < GUEST_READY_MS;
    return { id, format, clock, rated, name: invited.name, ready };
  }

  /** The points that each player has now. */
  scores(): [number, number] {
    const [first, second] = this.#state.play.match?.scores ?? [0, 0];
    return [first, second];
  }

  /** The match as it stands for one of its players, or null if it is not being played. */
  current(slot: Player): CurrentMatch | null {
    const { id, status, format, clock, rated, players } = this.#match;
    const opponent = players[otherPlayer(slot)];
    if ((status !== 'playing' && status !== 'paused') || !opponent) return null;
    const scores = this.scores();
    return {
      id,
      format,
      clock,
      rated,
      opponent: opponent.view,
      opponentOnline: this.#connections[otherPlayer(slot)].size > 0,
      paused: status === 'paused',
      yourTurn: this.#state.play.state.turn === slot,
      score: [scores[slot], scores[otherPlayer(slot)]],
      keptUntil: this.#isDormant()
        ? new Date(this.#lastActionAt() + KEEP_DORMANT_MS).toISOString()
        : null,
    };
  }

  #lastActionAt(): number {
    return this.#match.log.at(-1)?.at ?? this.#match.createdAt.getTime();
  }

  /** Whether the match can wait for a long time, because no clock runs. */
  #isDormant(): boolean {
    const { status, clockSettings } = this.#match;
    return status === 'paused' || (status === 'playing' && clockSettings.bankMs === null);
  }

  /** Ends a match without a result that nobody has continued for a long time. */
  expire(now: number): Promise<void> {
    return this.#enqueue(async () => {
      if (!this.#isDormant() || now - this.#lastActionAt() < KEEP_DORMANT_MS) return;
      await this.#cancel([]);
    });
  }

  /** The accounts or guests by slot. */
  playerIds(): (string | null)[] {
    return this.#match.players.map(({ playerId }) => playerId);
  }

  /** The actions of a finished match, or null before that. */
  record(): MatchRecord | null {
    const { status, log } = this.#match;
    if (status !== 'finished') return null;
    return { actions: log.map(({ action }) => action).filter(isPlayAction) };
  }

  /** The seeds and rolls of a finished match, or null before that. */
  transcript(): Transcript | null {
    const { id, status, players, serverSeed, serverHash, diceVersion, log } = this.#match;
    const [first, second] = players;
    if (status !== 'finished') return null;
    if (!first?.seed || !second?.seed || !first.seedHash || !second.seedHash) return null;
    if (!serverSeed || !serverHash) return null;
    const rolls: Transcript['rolls'] = [];
    let gameNumber = 1;
    let rollIndex = 0;
    for (const { action } of log) {
      if (action.type === 'next') {
        gameNumber++;
        rollIndex = 0;
      } else if (action.type === 'opening' || action.type === 'roll') {
        const type = action.type === 'opening' ? 'opening' : 'turn';
        rolls.push({ gameNumber, rollIndex: rollIndex++, type, dice: action.dice });
      }
    }
    return {
      protocolVersion: diceVersion,
      matchId: id,
      serverSeed,
      serverHash,
      clientSeeds: [first.seed, second.seed],
      clientHashes: [first.seedHash, second.seedHash],
      rolls,
    };
  }

  /** The match as the lobby lists it, or null if it is not open there. */
  openInvitation(): OpenInvitation | null {
    const { status, lobby, createdAt } = this.#match;
    if (this.#closed || !lobby || status !== 'waiting') return null;
    const arriving = this.#hostLeftAt === null && Date.now() - createdAt.getTime() < ARRIVAL_MS;
    return arriving || this.#connections[0].size > 0 ? this.#match : null;
  }

  /** Withdraws a match from the lobby whose host has not come back. */
  async withdrawIfAbandoned(): Promise<void> {
    if (!this.#waitsInLobby() || this.#connections[0].size > 0) return;
    if (Date.now() - (this.#hostLeftAt ?? this.#loadedAt) < ABSENCE_MS) return;
    await this.cancelInvitation();
  }

  #waitsInLobby(): boolean {
    return this.#match.lobby && this.#match.status === 'waiting';
  }

  /** Whether one more person can watch. Before the second player has joined there is nothing to see. */
  canBeWatched(): boolean {
    const { status } = this.#match;
    return status !== 'waiting' && status !== 'cancelled' && this.#watchers.size < MAX_WATCHERS;
  }

  /** Whether one more window can follow the match. */
  hasRoom(slot: Player | null): boolean {
    return slot === null ? this.canBeWatched() : this.#connections[slot].size < MAX_WINDOWS;
  }

  /** Follows the match, for a player or, without a slot, for someone who only watches. */
  connect(slot: Player | null, connection: Connection): void {
    if (this.#closed) {
      connection.close();
      return;
    }
    (slot === null ? this.#watchers : this.#connections[slot]).add(connection);
    this.#broadcast(this.#presence());
    connection.send({ type: 'snapshot', match: this.#view(slot) });
    if (this.#waitsInLobby()) this.#options.onInvitation();
  }

  disconnect(slot: Player | null, connection: Connection): void {
    const group = slot === null ? this.#watchers : this.#connections[slot];
    if (!group.delete(connection) || this.#closed) return;
    this.#broadcast(this.#presence());
    if (slot === 0) this.#hostLeftAt = Date.now();
    // Continuing starts the clocks, so whoever asks for it has to be there.
    const { by, terms } = this.#proposal ?? {};
    if (slot !== null && by === slot && terms?.type === 'continue' && group.size === 0) {
      this.#setProposal(null);
    }
    if (this.#waitsInLobby()) this.#options.onInvitation();
  }

  /** Seats the second player and starts the seed exchange. */
  join(visitor: Identity): Promise<void> {
    return this.#enqueue(async () => {
      if (this.slotOf([visitor.id]) !== null) return;
      if (this.#match.status === 'cancelled') throw new AppError('closed');
      if (this.#match.status !== 'waiting') throw new AppError('full');
      if (invitationExpired(this.#match)) throw new AppError('closed');
      if (this.#match.lobby && !this.openInvitation()) throw new AppError('closed');
      const { invited } = this.#match;
      if (invited) {
        if (visitor.id !== invited.id) throw new AppError('notAllowed');
        // Otherwise the seed exchange would fail, and count against the host.
        if (this.#connections[0].size === 0) {
          this.#guestReadyAt = Date.now();
          this.#want(0, 'join', invited.name);
          throw new AppError('hostAway');
        }
      }
      if (this.#match.rated && visitor.kind !== 'account') throw new AppError('signIn');
      const serverSeed = createSeed();
      const serverHash = commitSeed(serverSeed);
      const { store } = this.#options;
      const players = await store.join(this.#match.id, visitor, serverSeed, serverHash);
      this.#match = { ...this.#match, status: 'committing', serverSeed, serverHash, players };
      this.#changed();
      if (this.#match.lobby) this.#options.onInvitation();
    });
  }

  /** Withdraws the invitation. Only possible while nobody has joined. */
  cancelInvitation(): Promise<void> {
    return this.#enqueue(async () => {
      if (this.#match.status !== 'waiting') throw new AppError('closed');
      await this.#cancel([]);
      if (this.#match.lobby) this.#options.onInvitation();
    });
  }

  receive(slot: Player, connection: Connection, message: ClientMessage): Promise<void> {
    return this.#enqueue(async () => {
      switch (message.type) {
        case 'commit':
          return this.#commit(slot, message.hash);
        case 'reveal':
          return this.#reveal(slot, message.seed);
        case 'act': {
          const rejection = await this.#act(slot, message);
          const { key } = message;
          connection.send(
            rejection ? { type: 'rejected', key, reason: rejection } : { type: 'accepted', key },
          );
          return;
        }
        case 'chat': {
          const { id, content } = message;
          const reason = await this.#chat(slot, { id, slot, content });
          if (reason) connection.send({ type: 'chatRefused', id, reason });
          return;
        }
        case 'propose':
          return this.#propose(slot, connection, message.terms);
        case 'answerProposal': {
          const proposal = this.#proposal;
          if (proposal?.id !== message.id || proposal.by === slot) return;
          if (message.accept) return this.#agree(proposal.terms);
          this.#declinedAt[proposal.by] = Date.now();
          this.#setProposal(null, slot);
          return;
        }
        case 'withdrawProposal':
          if (this.#proposal?.id === message.id && this.#proposal.by === slot) {
            this.#setProposal(null);
          }
      }
    });
  }

  offerRematch(rematch: { id: string; by: Player }): void {
    this.#match = { ...this.#match, rematch };
    this.#broadcast({ type: 'rematch', rematch });
  }

  /** Ends the match for someone who may not play any more. */
  forfeit(slot: Player): Promise<void> {
    return this.#enqueue(async () => {
      switch (this.#match.status) {
        case 'waiting':
          await this.#cancel([]);
          if (this.#match.lobby) this.#options.onInvitation();
          return;
        case 'committing':
        case 'revealing':
          return this.#cancel([slot]);
        case 'playing':
        case 'paused':
          await this.#append([
            { key: null, at: Date.now(), action: { type: 'resignMatch', player: slot } },
          ]);
      }
    });
  }

  /** Stops the clock for the time the server was down. */
  resume(downSince: number, now: number): Promise<void> {
    return this.#enqueue(async () => {
      if (this.#match.status !== 'playing') return;
      const lastAction = this.#match.log.at(-1)?.at ?? 0;
      const pausedMs = Math.max(0, now - Math.max(downSince, lastAction));
      await this.#append([{ key: null, at: now, action: { type: 'resume', pausedMs } }]);
    });
  }

  /** Closes this copy if nobody has used it since the last call. Returns whether it did. */
  retire(): boolean {
    const { status } = this.#match;
    const live =
      status === 'committing' ||
      status === 'revealing' ||
      (status === 'playing' && !this.#isDormant()) ||
      this.#waitsInLobby();
    const idle = !live && this.#everyone().length === 0;
    if (idle && this.#wasIdle) this.#closed = true;
    this.#wasIdle = idle;
    return this.#closed;
  }

  heartbeat(): void {
    this.#broadcast({ type: 'heartbeat' });
  }

  /** Drops this copy without touching the match. Clients reconnect and get a fresh one. */
  async close(): Promise<void> {
    this.#closed = true;
    clearTimeout(this.#timer);
    await this.#queue;
    for (const connection of this.#everyone()) connection.close();
  }

  #enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(() => {
      if (this.#closed) throw new AppError('unavailable');
      return task();
    });
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #commit(slot: Player, hash: string): Promise<void> {
    const player = this.#match.players[slot];
    if (this.#match.status !== 'committing' || !player || player.seedHash) return;
    const both = this.#match.players.every((p, i) => i === slot || p.seedHash !== null);
    await this.#options.store.saveSeedHash(this.#match.id, slot, hash, both);
    this.#updatePlayer(slot, { seedHash: hash });
    if (both) this.#match = { ...this.#match, status: 'revealing' };
    this.#changed(both);
  }

  async #reveal(slot: Player, seed: string): Promise<void> {
    const player = this.#match.players[slot];
    if (this.#match.status !== 'revealing' || !player || player.seed) return;
    if (commitSeed(seed) !== player.seedHash) return this.#cancel([slot]);

    const both = this.#match.players.every((p, i) => i === slot || p.seed !== null);
    if (!both) {
      await this.#options.store.saveSeed(this.#match.id, slot, seed, null);
      this.#updatePlayer(slot, { seed });
      this.#changed(false);
      return;
    }
    const players = this.#match.players.map((p, i) => (i === slot ? { ...p, seed } : p));
    const { entries, state } = this.#withFollowUps(this.#state, [], Date.now(), players);
    await this.#options.store.saveSeed(this.#match.id, slot, seed, entries);
    this.#state = state;
    this.#match = { ...this.#match, players, status: 'playing', log: entries };
    this.#changed();
  }

  /** Returns why the message was refused, or null if everyone has it. */
  async #chat(slot: Player, message: Omit<ChatMessage, 'at'>): Promise<ChatRefusal | null> {
    const { id, status, endedAt, chat } = this.#match;
    if (chat.some((known) => known.id === message.id)) return null;
    const now = Date.now();
    const open =
      status === 'playing' ||
      status === 'paused' ||
      (status === 'finished' && now - (endedAt?.getTime() ?? 0) < CHAT_AFTER_MS);
    if (!open || chat.length >= MAX_CHAT_MESSAGES) return 'closed';
    if ('text' in message.content && !this.#options.chatText()) return 'textOff';
    const recent = this.#chatTimes[slot].filter((at) => now - at < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) return 'tooFast';
    this.#chatTimes[slot] = [...recent, now];
    const saved = { ...message, at: new Date(now).toISOString() };
    const refusal = await this.#options.store.saveChat(id, saved);
    if (refusal) return refusal;
    this.#match = { ...this.#match, chat: [...chat, saved] };
    for (const connection of [...this.#connections[0], ...this.#connections[1]]) {
      connection.send({ type: 'chat', message: saved });
    }
    return null;
  }

  /** Tournaments go on by a plan, and a match without a limit has no time to give or to stop. */
  #mayPropose({ type }: ProposalTerms): boolean {
    const { status, tournamentId, clockSettings } = this.#match;
    if (type === 'continue') return status === 'paused';
    return status === 'playing' && tournamentId === null && clockSettings.bankMs !== null;
  }

  async #propose(slot: Player, connection: Connection, terms: ProposalTerms): Promise<void> {
    if (!this.#mayPropose(terms)) return;
    const opponent = otherPlayer(slot);
    const known = this.#proposal;
    const minutes = (t: ProposalTerms) => (t.type === 'time' ? t.minutes : null);
    if (known?.terms.type === terms.type && minutes(known.terms) === minutes(terms)) {
      // Both want the same.
      if (known.by !== slot) await this.#agree(terms);
      return;
    }
    if (terms.type !== 'continue' && Date.now() - this.#declinedAt[slot] < PROPOSAL_REST_MS) {
      connection.send({ type: 'proposal', proposal: known, declinedBy: opponent });
      return;
    }
    this.#setProposal({ id: ++this.#proposals, by: slot, terms });
    if (terms.type === 'continue') {
      this.#want(opponent, 'continue', this.#match.players[slot]?.view.name ?? null);
    }
  }

  #setProposal(proposal: Proposal | null, declinedBy: Player | null = null): void {
    this.#proposal = proposal;
    for (const connection of [...this.#connections[0], ...this.#connections[1]]) {
      connection.send({ type: 'proposal', proposal, declinedBy });
    }
  }

  /** Does what both players want. */
  async #agree(terms: ProposalTerms): Promise<void> {
    this.#setProposal(null);
    if (!this.#mayPropose(terms)) return;
    const at = Date.now();
    const deadline = clockDeadline(this.#state.clock, this.#match.clockSettings);
    const action: ClockAction =
      terms.type === 'time' ? { type: 'addTime', ms: terms.minutes * 60_000 } : terms;
    try {
      if (deadline !== null && at >= deadline) await this.#timeout();
      else await this.#append([{ key: null, at, action }]);
    } catch (error) {
      this.#options.onError(error);
      this.#abandon();
    }
  }

  /** Calls a player who does not have the match open. */
  #want(slot: Player, why: Wanted['why'], by: string | null): void {
    const playerId = this.#match.players[slot]?.playerId;
    const now = Date.now();
    if (!playerId || this.#connections[slot].size > 0) return;
    if (now - this.#wantedAt[slot] < WANTED_REST_MS) return;
    this.#wantedAt[slot] = now;
    this.#options.onWanted({ playerId, why, by });
  }

  /** Returns why the action was rejected, or null if it holds. */
  async #act(
    slot: Player,
    { key, seq, action }: Extract<ClientMessage, { type: 'act' }>,
  ): Promise<Rejection | null> {
    if (this.#match.log.some((entry) => entry.key === key)) return null;
    const resignsWhilePaused = this.#match.status === 'paused' && action.type === 'resignMatch';
    if (this.#match.status !== 'playing' && !resignsWhilePaused) return 'notPlaying';
    const at = Date.now();
    const deadline = clockDeadline(this.#state.clock, this.#match.clockSettings);
    if (deadline !== null && at >= deadline) {
      await this.#timeout();
      return 'notPlaying';
    }
    if (seq !== this.#match.log.length) return 'stale';
    const { state, phase } = this.#state.play;
    if ((action.type === 'roll' || action.type === 'turn') && state.turn !== slot) {
      return 'notYourTurn';
    }
    // The dice are not even computed before the player may roll.
    if (action.type === 'roll' && phase !== 'roll') return 'illegal';
    const logged =
      action.type === 'roll'
        ? ({ type: 'roll', dice: this.#rollDice(this.#state, this.#match.players) } as const)
        : toPlayAction(action, slot);
    try {
      await this.#append([{ key, at, action: logged }]);
      return null;
    } catch (error) {
      if (error instanceof RulesError) return 'illegal';
      // The database may or may not have the action, so this copy can no longer be trusted.
      this.#options.onError(error);
      this.#abandon();
      return 'failed';
    }
  }

  #rollDice({ play }: MatchState, players: StoredMatch['players']): Dice {
    const { id, serverSeed } = this.#match;
    const [first, second] = players;
    if (!serverSeed || !first?.seed || !second?.seed) throw new Error('The seeds are incomplete');
    return deriveRoll({
      serverSeed,
      matchId: id,
      clientSeeds: [first.seed, second.seed],
      gameNumber: play.match?.gameNumber ?? 1,
      rollIndex: play.rolls,
    });
  }

  /** Applies entries, then everything the server does by itself: opening rolls and next games. */
  #withFollowUps(
    start: MatchState,
    given: LogEntry[],
    at: number,
    players = this.#match.players,
  ): { entries: LogEntry[]; state: MatchState } {
    const settings = this.#match.clockSettings;
    const entries = [...given];
    let state = given.reduce((s, entry) => applyEntry(s, settings, entry), start);
    for (;;) {
      let action: LoggedAction;
      if (state.play.phase === 'opening') {
        action = { type: 'opening', dice: this.#rollDice(state, players) };
      } else if (state.play.phase === 'gameOver') action = { type: 'next' };
      else return { entries, state };
      const entry = { key: null, at, action };
      entries.push(entry);
      state = applyEntry(state, settings, entry);
    }
  }

  async #append(given: LogEntry[]): Promise<void> {
    const seq = this.#match.log.length;
    const { entries, state } = this.#withFollowUps(this.#state, given, given[0]?.at ?? Date.now());
    const { match, endedBy } = state.play;
    const outcome =
      match?.over && endedBy ? { winner: match.winner, scores: match.scores, endedBy } : null;
    const status: MatchStatus = outcome
      ? 'finished'
      : state.clock.pausedAt === undefined
        ? 'playing'
        : 'paused';
    const statusChanged = status !== this.#match.status;
    const { store } = this.#options;
    const changes = await store.append(this.#match.id, seq, entries, outcome, status);
    this.#state = state;
    this.#match = {
      ...this.#match,
      status,
      endedAt: outcome ? new Date() : null,
      ratingChanges: changes,
      log: [...this.#match.log, ...entries],
    };
    if (statusChanged) this.#proposal = null;
    this.#schedule();
    this.#broadcast({
      type: 'actions',
      seq,
      actions: entries.map((entry) => entry.action),
      time: viewClock(state.clock, this.#match.clockSettings, Date.now()),
    });
    if (statusChanged) this.#changed();
  }

  async #timeout(): Promise<void> {
    const { running } = this.#state.clock;
    if (this.#match.status !== 'playing' || running === null) return;
    const deadline = clockDeadline(this.#state.clock, this.#match.clockSettings) ?? 0;
    // An action may have moved the deadline while this waited in the queue.
    if (Date.now() < deadline) return;
    await this.#append([{ key: null, at: deadline, action: { type: 'timeout', player: running } }]);
  }

  async #cancel(failed: Player[]): Promise<void> {
    await this.#options.store.cancel(this.#match.id, failed);
    this.#match = { ...this.#match, status: 'cancelled' };
    this.#changed();
  }

  #updatePlayer(slot: Player, change: Partial<StoredMatch['players'][number]>): void {
    const players = this.#match.players.map((p, i) => (i === slot ? { ...p, ...change } : p));
    this.#match = { ...this.#match, players };
  }

  /** Tells everyone about a new stage of the match and sets the timer for it. */
  #changed(reschedule = true): void {
    if (reschedule) this.#schedule();
    for (const slot of [0, 1, null] as const) {
      const match = this.#view(slot);
      const group = slot === null ? this.#watchers : this.#connections[slot];
      for (const connection of group) connection.send({ type: 'snapshot', match });
    }
  }

  #schedule(): void {
    clearTimeout(this.#timer);
    if (this.#closed) return;
    const { status, clockSettings } = this.#match;
    if (status === 'committing' || status === 'revealing') {
      this.#setTimer(this.#options.seedTimeoutMs, async () => {
        if (this.#match.status !== status) return;
        const missing = ([0, 1] as const).filter((slot) => {
          const player = this.#match.players[slot];
          return !(status === 'committing' ? player?.seedHash : player?.seed);
        });
        await this.#cancel(missing);
      });
    } else if (status === 'playing') {
      const deadline = clockDeadline(this.#state.clock, clockSettings);
      if (deadline === null) return;
      this.#setTimer(deadline - Date.now(), async () => {
        await this.#timeout();
        if (this.#match.status === 'playing') this.#schedule();
      });
    }
  }

  #setTimer(delayMs: number, task: () => Promise<void>): void {
    this.#timer = setTimeout(
      () => {
        this.#enqueue(task).catch((error: unknown) => {
          if (this.#closed) return;
          this.#options.onError(error);
          this.#abandon();
        });
      },
      Math.max(0, delayMs),
    );
  }

  /** Gives up this copy after a failed write. The next connection loads the stored match. */
  #abandon(): void {
    this.#options.onAbandon();
    void this.close();
  }

  #online(): [boolean, boolean] {
    return [this.#connections[0].size > 0, this.#connections[1].size > 0];
  }

  #presence(): ServerMessage {
    return { type: 'presence', online: this.#online(), watchers: this.#watchers.size };
  }

  #everyone(): Connection[] {
    return [...this.#connections[0], ...this.#connections[1], ...this.#watchers];
  }

  #view(slot: Player | null): MatchView {
    const { status, players, serverHash, log, rematch } = this.#match;
    const done = ({ seedHash, seed }: { seedHash: string | null; seed: string | null }) =>
      status === 'committing' ? seedHash !== null : seed !== null;
    const hashes = players.map((player) => player.seedHash);
    const [first = null, second = null] = hashes;
    return {
      ...this.info(slot),
      serverHash,
      // A hash is shown only when it can no longer influence the other player's choice.
      clientHashes: first && second ? [first, second] : [null, null],
      ready: [
        players[0] !== undefined && done(players[0]),
        players[1] !== undefined && done(players[1]),
      ],
      actions: log.map((entry) => entry.action),
      time: viewClock(this.#state.clock, this.#match.clockSettings, Date.now()),
      online: this.#online(),
      transcript: this.transcript(),
      ratingChanges: this.#match.ratingChanges,
      rematch,
      proposal: slot === null ? null : this.#proposal,
      chat: slot === null ? [] : this.#match.chat,
      watchers: this.#watchers.size,
    };
  }

  #broadcast(message: ServerMessage): void {
    for (const connection of this.#everyone()) connection.send(message);
  }
}
