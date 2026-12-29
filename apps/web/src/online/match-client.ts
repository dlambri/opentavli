import { commitSeed } from '@opentavli/dice';
import {
  HEARTBEAT_MS,
  isPlayAction,
  serverMessageSchema,
  type ChatContent,
  type ChatRefusal,
  type ClientAction,
  type ClientMessage,
  type ClockView,
  type LoggedAction,
  type MatchView,
  type ProposalTerms,
  type ServerMessage,
} from '@opentavli/protocol';
import { applyAction, createPlay, type MatchPlay, type Turn } from '@opentavli/rules';
import { createStore, type StoreApi } from 'zustand';
import { ensureSeedRecord, readSeedRecord, saveSeedRecord } from './seed-record.ts';

export interface OnlineState {
  connection: 'connecting' | 'open' | 'lost';
  view: Omit<MatchView, 'actions' | 'time'> | null;
  play: MatchPlay | null;
  /** The end of the last game, shown for a moment before the next one. */
  finishedGame: MatchPlay | null;
  time: ClockView;
  /** When `time` arrived, by `performance.now()`. */
  timeAt: number;
  /** The unconfirmed steps of this player's turn. */
  partial: Turn;
  /** An action that the server has not answered yet. */
  pending: PendingAction | null;
  /** The server broke the rules of the seed exchange, so the seed was kept back. */
  exchangeBroken: boolean;
  /** Why the latest chat message was not sent. */
  chatRefusal: ChatRefusal | null;
  /** The opponent has just said no to a proposal. */
  declined: boolean;
}

export interface PendingAction {
  key: string;
  seq: number;
  action: ClientAction;
  /** Identifies the moment that the action was meant for. */
  moment: string;
}

/** The part of a WebSocket that is used here. */
export type Socket = Pick<WebSocket, 'send' | 'close' | 'onmessage' | 'onclose'> & {
  readonly readyState: number;
};

const OPEN = 1;
const SILENCE_MS = 2.5 * HEARTBEAT_MS;
const MAX_RETRY_MS = 10_000;

const openSocket = (id: string): Socket => {
  const url = new URL(`/api/matches/${id}/socket`, location.href);
  url.protocol = url.protocol.replace('http', 'ws');
  return new WebSocket(url);
};

/** Rolls and turns belong to one moment of a game. The other actions belong to a whole game. */
function momentOf(play: MatchPlay, { type }: ClientAction): string {
  const game = play.match?.gameNumber ?? 0;
  if (type !== 'roll' && type !== 'turn') return String(game);
  return `${game}/${play.turns.length}/${play.phase}`;
}

/** Follows one match over a WebSocket, and reconnects for as long as it is started. */
export class MatchClient {
  readonly store: StoreApi<OnlineState> = createStore<OnlineState>(() => ({
    connection: 'connecting',
    view: null,
    play: null,
    finishedGame: null,
    time: { banks: [0, 0], running: null, elapsedMs: 0 },
    timeAt: 0,
    partial: [],
    pending: null,
    exchangeBroken: false,
    chatRefusal: null,
    declined: false,
  }));
  readonly #id: string;
  readonly #openSocket: (id: string) => Socket;
  #socket: Socket | null = null;
  #started = false;
  #attempts = 0;
  /** How many logged actions `play` contains, counting those that are not moves. */
  #seen = 0;
  /** Chat messages that the server has not answered yet, by their id. */
  readonly #unsent = new Map<string, ChatContent>();
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #silenceTimer: ReturnType<typeof setTimeout> | undefined;
  #pauseTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(id: string, open = openSocket) {
    this.#id = id;
    this.#openSocket = open;
  }

  start(): void {
    this.#started = true;
    this.#connect();
  }

  stop(): void {
    this.#started = false;
    clearTimeout(this.#retryTimer);
    clearTimeout(this.#silenceTimer);
    clearTimeout(this.#pauseTimer);
    this.#drop();
  }

  /** Tries at once instead of waiting, for example when the network is back. */
  retryNow(): void {
    if (!this.#started || this.store.getState().connection !== 'lost') return;
    clearTimeout(this.#retryTimer);
    this.#connect();
  }

  roll = (): void => {
    this.act({ type: 'roll' });
  };

  confirm = (): void => {
    this.act({ type: 'turn', steps: this.store.getState().partial });
  };

  move = (steps: Turn): void => {
    const { partial, pending } = this.store.getState();
    if (!pending) this.store.setState({ partial: [...partial, ...steps] });
  };

  undo = (): void => {
    const { partial, pending } = this.store.getState();
    if (!pending) this.store.setState({ partial: partial.slice(0, -1) });
  };

  nextGame = (): void => {
    clearTimeout(this.#pauseTimer);
    this.store.setState({ finishedGame: null });
  };

  /** Without a connection the message waits for the next one. */
  chat = (content: ChatContent): void => {
    const id = crypto.randomUUID();
    this.#unsent.set(id, content);
    this.store.setState({ chatRefusal: null });
    this.#send({ type: 'chat', id, content });
  };

  propose(terms: ProposalTerms): void {
    this.store.setState({ declined: false });
    this.#send({ type: 'propose', terms });
  }

  /** Accepts, declines or withdraws the proposal that is shown now. */
  answerProposal(answer: 'accept' | 'decline' | 'withdraw'): void {
    const id = this.store.getState().view?.proposal?.id;
    if (id === undefined) return;
    if (answer === 'withdraw') this.#send({ type: 'withdrawProposal', id });
    else this.#send({ type: 'answerProposal', id, accept: answer === 'accept' });
  }

  act(action: ClientAction): void {
    const { play, pending } = this.store.getState();
    if (!play || pending) return;
    this.#submit({
      key: crypto.randomUUID(),
      seq: this.#seen,
      action,
      moment: momentOf(play, action),
    });
  }

  #submit(pending: PendingAction): void {
    this.store.setState({ pending });
    const { key, seq, action } = pending;
    this.#send({ type: 'act', key, seq, action });
  }

  #send(message: ClientMessage): void {
    // Without a connection it is sent after the next snapshot.
    if (this.#socket?.readyState === OPEN) this.#socket.send(JSON.stringify(message));
  }

  #connect(): void {
    this.#drop();
    const socket = this.#openSocket(this.#id);
    this.#socket = socket;
    this.#watchSilence();
    socket.onmessage = ({ data }: MessageEvent) => {
      this.#watchSilence();
      const message = serverMessageSchema.safeParse(JSON.parse(String(data)));
      if (message.success) this.#receive(message.data);
      else this.#lose();
    };
    socket.onclose = () => {
      this.#lose();
    };
  }

  /** Forgets the socket, so that its late events have no effect. */
  #drop(): void {
    if (!this.#socket) return;
    this.#socket.onmessage = null;
    this.#socket.onclose = null;
    this.#socket.close();
    this.#socket = null;
  }

  #lose(): void {
    clearTimeout(this.#silenceTimer);
    this.#drop();
    this.store.setState({ connection: 'lost' });
    const delay = Math.min(MAX_RETRY_MS, 500 * 2 ** this.#attempts++);
    this.#retryTimer = setTimeout(
      () => {
        this.#connect();
      },
      delay * (0.5 + Math.random() / 2),
    );
  }

  #watchSilence(): void {
    clearTimeout(this.#silenceTimer);
    this.#silenceTimer = setTimeout(() => {
      this.#lose();
    }, SILENCE_MS);
  }

  #receive(message: ServerMessage): void {
    const { view, pending } = this.store.getState();
    switch (message.type) {
      case 'snapshot':
        this.#restore(message.match);
        return;
      case 'actions':
        if (message.seq === this.#seen) this.#follow(message.actions, message.time);
        // Something was missed. A new connection brings everything.
        else this.#lose();
        return;
      case 'accepted':
        if (pending?.key === message.key) this.store.setState({ pending: null });
        return;
      case 'rejected':
        if (pending?.key === message.key) this.#rejected(pending, message.reason);
        return;
      case 'presence':
        if (view) {
          const { online, watchers } = message;
          this.store.setState({ view: { ...view, online, watchers } });
        }
        return;
      case 'chat':
        this.#unsent.delete(message.message.id);
        if (view && !view.chat.some(({ id }) => id === message.message.id)) {
          this.store.setState({ view: { ...view, chat: [...view.chat, message.message] } });
        }
        return;
      case 'proposal':
        if (view) {
          const { proposal, declinedBy } = message;
          this.store.setState({
            view: { ...view, proposal },
            declined: declinedBy !== null && declinedBy !== view.slot,
          });
        }
        return;
      case 'chatRefused':
        if (this.#unsent.delete(message.id)) {
          this.store.setState({ chatRefusal: message.reason });
        }
        return;
      case 'rematch':
        if (view) this.store.setState({ view: { ...view, rematch: message.rematch } });
        return;
      case 'heartbeat':
    }
  }

  #restore({ actions, time, ...view }: MatchView): void {
    const { play: known, pending, connection } = this.store.getState();
    this.#attempts = 0;
    // Only new actions are replayed, and the unconfirmed steps stay if nothing has happened.
    const upToDate = known && actions.length === this.#seen;
    if (!upToDate) {
      this.nextGame();
      this.#seen = actions.length;
      const play = this.#replay(createPlay(view.format, view.config), actions).play;
      this.store.setState({ play, partial: [] });
    }
    this.store.setState({ connection: 'open', view, time, timeAt: performance.now() });
    this.#exchangeSeeds(view);
    // The answer may have been lost with the old connection. The key prevents a repetition.
    if (connection === 'open') return;
    if (pending) this.#submit(pending);
    for (const { id } of view.chat) this.#unsent.delete(id);
    for (const [id, content] of this.#unsent) this.#send({ type: 'chat', id, content });
  }

  #replay(start: MatchPlay, actions: readonly LoggedAction[]) {
    let play = start;
    let finishedGame: MatchPlay | null = null;
    for (const action of actions) {
      if (!isPlayAction(action)) continue;
      if (action.type === 'next') finishedGame = play;
      play = applyAction(play, action);
    }
    return { play, finishedGame };
  }

  #follow(actions: readonly LoggedAction[], time: ClockView): void {
    const { play: before, partial } = this.store.getState();
    if (!before) return;
    const { play, finishedGame } = this.#replay(before, actions);
    this.#seen += actions.length;
    const sameTurn = play.rolls === before.rolls && play.turns.length === before.turns.length;
    this.store.setState({
      play,
      time,
      timeAt: performance.now(),
      partial: sameTurn ? partial : [],
    });
    if (finishedGame) {
      this.store.setState({ finishedGame });
      clearTimeout(this.#pauseTimer);
      this.#pauseTimer = setTimeout(this.nextGame, Math.max(0, -time.elapsedMs));
    }
  }

  #rejected(pending: PendingAction, reason: string): void {
    // The server closes the connection after a failure, and the action is sent again then.
    if (reason === 'failed') return;
    const { play } = this.store.getState();
    const { action, moment } = pending;
    // The opponent did something at the same time that does not affect this action.
    if (reason === 'stale' && play && momentOf(play, action) === moment) {
      this.#submit({ ...pending, key: crypto.randomUUID(), seq: this.#seen });
    } else this.store.setState({ pending: null });
  }

  #exchangeSeeds({ slot, status, serverHash, clientHashes, ready }: MatchViewLike): void {
    if (slot === null || serverHash === null) return;
    if (status === 'committing' && !ready[slot]) {
      const record = ensureSeedRecord(this.#id, serverHash);
      if (record.serverHash === serverHash) {
        this.#send({ type: 'commit', hash: commitSeed(record.seed) });
      } else this.store.setState({ exchangeBroken: true });
    }
    if (status === 'revealing' && !ready[slot]) {
      const record = readSeedRecord(this.#id);
      if (!record) return;
      const [first, second] = clientHashes;
      const fair =
        first !== null &&
        second !== null &&
        serverHash === record.serverHash &&
        clientHashes[slot] === commitSeed(record.seed);
      if (fair) {
        saveSeedRecord(this.#id, { ...record, clientHashes: [first, second] });
        this.#send({ type: 'reveal', seed: record.seed });
      } else this.store.setState({ exchangeBroken: true });
    }
  }
}

type MatchViewLike = NonNullable<OnlineState['view']>;
