import { opponentPoint, result } from './board.ts';
import { decode, encode } from './position.ts';
import { applyTurn } from './search.ts';
import {
  BAR,
  OFF,
  otherPlayer,
  RULES_VERSION,
  RulesError,
  type Dice,
  type GameState,
  type Player,
  type Turn,
} from './types.ts';

export type Termination =
  | { type: 'normal' }
  | { type: 'unfinished' }
  | { type: 'resignation'; winner: Player; points: 1 | 2 }
  | { type: 'timeout'; winner: Player };

export interface GameRecord {
  /** The first position, with the variant, config and starting player. */
  start: GameState;
  turns: { dice: Dice; steps: Turn }[];
  termination: Termination;
}

const FORMAT = 'OpenTavli Game 1';

/** Writes a legal turn, with `*` after a hit and `^` after a new pin. */
export function formatTurn(state: GameState, turn: Turn): string {
  if (turn.length === 0) return 'pass';
  const { variant } = state;
  const opposing = state.points[otherPlayer(state.turn)];
  const own = [...state.points[state.turn]];
  const hits = new Set<number>();
  return turn
    .map(({ from, to, die }) => {
      const start = from === BAR ? 'bar' : String(from);
      own[from] = (own[from] ?? 0) - 1;
      if (to === OFF) return die === from ? `${start}/off` : `${start}/off(${die})`;
      const occupied = !hits.has(to) && (opposing[opponentPoint(variant, to)] ?? 0) > 0;
      // A checker that joins an existing pin does not make a new one.
      const mark = !occupied || (own[to] ?? 0) > 0 ? '' : variant === 'portes' ? '*' : '^';
      if (mark === '*') hits.add(to);
      own[to] = (own[to] ?? 0) + 1;
      return `${start}/${to}${mark}`;
    })
    .join(' ');
}

/** Reads the steps of a turn. It does not check that they are legal. */
export function parseTurn(text: string): Turn {
  if (text === 'pass') return [];
  return text.split(' ').map((token) => {
    const match = /^(bar|\d{1,2})\/(?:(off)(?:\((\d)\))?|(\d{1,2})[*^]?)$/.exec(token);
    if (!match) throw new RulesError(`Invalid step: ${token}`);
    const from = match[1] === 'bar' ? BAR : Number(match[1]);
    if (match[2]) return { from, to: OFF, die: match[3] ? Number(match[3]) : from };
    const to = Number(match[4]);
    return { from, to, die: from - to };
  });
}

/** The start and the position after each turn. Throws if a turn or the ending is not legal. */
export function replayGame(record: GameRecord): GameState[] {
  let state = record.start;
  const states = [state];
  for (const { dice, steps } of record.turns) {
    state = applyTurn(state, dice, steps);
    states.push(state);
  }
  const finished = result(state) !== null;
  if (record.termination.type === 'normal' && !finished) {
    throw new RulesError('The game is not finished');
  }
  if (record.termination.type !== 'normal' && finished) {
    throw new RulesError('A finished game must have a normal termination');
  }
  return states;
}

function formatTermination(termination: Termination): string {
  switch (termination.type) {
    case 'resignation':
      return `resignation ${termination.winner + 1}+${termination.points}`;
    case 'timeout':
      return `timeout ${termination.winner + 1}`;
    default:
      return termination.type;
  }
}

function parseTermination(text: string): Termination {
  if (text === 'normal' || text === 'unfinished') return { type: text };
  const match = /^(?:resignation ([12])\+([12])|timeout ([12]))$/.exec(text);
  if (!match) throw new RulesError(`Invalid termination: ${text}`);
  if (match[3]) return { type: 'timeout', winner: (Number(match[3]) - 1) as Player };
  return {
    type: 'resignation',
    winner: (Number(match[1]) - 1) as Player,
    points: Number(match[2]) as 1 | 2,
  };
}

/** `1+2` means that player 1 won 2 points. A timeout loses the match, so it has no points. */
function formatResult(final: GameState, termination: Termination): string {
  if (termination.type === 'resignation') return `${termination.winner + 1}+${termination.points}`;
  if (termination.type === 'timeout') return `${termination.winner + 1}`;
  const outcome = result(final);
  if (!outcome) return '*';
  return outcome.type === 'draw' ? 'draw' : `${outcome.winner + 1}+${outcome.points}`;
}

export function exportGame(record: GameRecord): string {
  const states = replayGame(record);
  const headers = {
    Format: FORMAT,
    RulesVersion: RULES_VERSION,
    Start: encode(record.start),
    Termination: formatTermination(record.termination),
    Result: formatResult(states.at(-1) ?? record.start, record.termination),
  };
  const moves = record.turns.map(({ dice, steps }, i) => {
    return `${i + 1}. ${dice.join('')}: ${formatTurn(states[i] ?? record.start, steps)}`;
  });
  const lines = [...Object.entries(headers).map(([key, value]) => `[${key} "${value}"]`), ''];
  return [...lines, ...moves].join('\n') + '\n';
}

/** Reads and replays an exported game. Lines may end in LF or CRLF. */
export function importGame(text: string): GameRecord {
  const lines = text.replaceAll('\r\n', '\n').trimEnd().split('\n');
  const headers = new Map<string, string>();
  let index = 0;
  for (; index < lines.length; index++) {
    const match = /^\[(\w+) "([^"]*)"\]$/.exec(lines[index] ?? '');
    if (!match) break;
    headers.set(match[1] ?? '', match[2] ?? '');
  }
  if (headers.get('Format') !== FORMAT) throw new RulesError('Not an OpenTavli game');
  if (headers.get('RulesVersion') !== String(RULES_VERSION)) {
    throw new RulesError(`Unsupported rules version: ${headers.get('RulesVersion') ?? 'none'}`);
  }
  const turns = lines
    .slice(index)
    .filter((line) => line !== '')
    .map((line, i) => {
      const match = /^(\d+)\. ([1-6])([1-6]): (.+)$/.exec(line);
      if (!match || Number(match[1]) !== i + 1) throw new RulesError(`Invalid turn: ${line}`);
      const dice: Dice = [Number(match[2]), Number(match[3])];
      return { dice, steps: parseTurn(match[4] ?? ''), text: match[4] };
    });
  const record: GameRecord = {
    start: decode(headers.get('Start') ?? ''),
    turns: turns.map(({ dice, steps }) => ({ dice, steps })),
    termination: parseTermination(headers.get('Termination') ?? ''),
  };
  const states = replayGame(record);
  turns.forEach(({ steps, text: written }, i) => {
    if (formatTurn(states[i] ?? record.start, steps) !== written) {
      throw new RulesError(`Turn ${i + 1} has a wrong hit or pin mark, or is not in standard form`);
    }
  });
  const expected = formatResult(states.at(-1) ?? record.start, record.termination);
  if (headers.get('Result') !== expected)
    throw new RulesError('The result does not match the game');
  return record;
}
