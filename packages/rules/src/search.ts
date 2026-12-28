import { opponentPoint, result } from './board.ts';
import {
  BAR,
  OFF,
  otherPlayer,
  RulesError,
  START,
  type Dice,
  type GameState,
  type RuleConfig,
  type Step,
  type Turn,
  type Variant,
} from './types.ts';

/**
 * A position within a turn, from the mover's side. Bit p of a mask stands for point p of the
 * player the mask belongs to. Nodes are never modified after creation.
 */
interface Node {
  readonly own: readonly number[];
  readonly opp: readonly number[];
  readonly ownPinned: number;
  readonly oppPinned: number;
  /** Points on which one checker must stay because it has just hit there. */
  readonly frozen: number;
}

interface Outlook {
  /** The most further dice that lead to an allowed end of the turn, or -1 if none does. */
  readonly most: number;
  /** Whether play from here can end the game. Not looked for once every die can be used. */
  readonly canEndGame: boolean;
}

export interface Child {
  readonly step: Step;
  readonly node: Node;
  readonly left: readonly number[];
}

const at = (points: readonly number[], point: number): number => points[point] ?? 0;
const has = (mask: number, point: number): boolean => ((mask >> point) & 1) === 1;
const toMask = (points: readonly number[]): number => points.reduce((m, p) => m | (1 << p), 0);
const toPoints = (mask: number): number[] => {
  const points: number[] = [];
  for (let p = 24; p >= 1; p--) if (has(mask, p)) points.push(p);
  return points;
};

const OPPOSITE: Record<Variant, readonly number[]> = {
  portes: Array.from({ length: 25 }, (_, p) => opponentPoint('portes', p)),
  plakoto: Array.from({ length: 25 }, (_, p) => opponentPoint('plakoto', p)),
  fevga: Array.from({ length: 25 }, (_, p) => opponentPoint('fevga', p)),
};

const START_QUADRANT = [19, 20, 21, 22, 23, 24];
const pack = (points: readonly number[], first: number): number =>
  at(points, first) | (at(points, first + 1) << 5) | (at(points, first + 2) << 10);
const HOME_MASK = 0b1111110;

/** Finds the legal ways to play one roll. */
export class TurnSearch {
  readonly root: Node;
  readonly dice: readonly number[];
  readonly #variant: Variant;
  readonly #config: Readonly<RuleConfig>;
  readonly #opposite: readonly number[];
  readonly #primeStoodBefore: boolean;
  readonly #outlooks = new Map<string, Outlook>();
  /** The number of dice every turn must use, unless it ends the game. */
  readonly #total: number;
  /** The only die allowed when a single die can be played, or null if either will do. */
  readonly #requiredDie: number | null = null;

  constructor(state: GameState, dice: Dice) {
    const values: readonly number[] = dice;
    if (values.length !== 2 || values.some((d) => !Number.isInteger(d) || d < 1 || d > 6)) {
      throw new RulesError('Dice must be two whole numbers from 1 to 6');
    }
    if (result(state)) throw new RulesError('The game is over');
    const me = state.turn;
    const them = otherPlayer(me);
    this.#variant = state.variant;
    this.#config = state.config;
    this.#opposite = OPPOSITE[state.variant];
    this.root = {
      own: state.points[me],
      opp: state.points[them],
      ownPinned: toMask(state.pinned[me]),
      oppPinned: toMask(state.pinned[them]),
      frozen: 0,
    };
    const high = Math.max(...dice);
    const low = Math.min(...dice);
    this.dice = high === low ? [high, high, high, high] : [high, low];
    this.#primeStoodBefore = this.#hasPrimeBeforeFullStack(this.root);

    // Passing is always an allowed end when nothing else is, whatever the position.
    const children = this.children(this.root, this.dice);
    let total = 0;
    for (const child of children) {
      const { most } = this.#outlook(child.node, child.left);
      if (most >= 0) total = Math.max(total, 1 + most);
      if (total === this.dice.length) break;
    }
    this.#total = total;
    if (
      total === 1 &&
      high !== low &&
      children.some((c) => c.step.die === high && this.#outlook(c.node, c.left).most === 0)
    ) {
      this.#requiredDie = high;
    }
  }

  /** The physically possible steps, from the highest point and larger die down. */
  children(node: Node, left: readonly number[]): Child[] {
    const children: Child[] = [];
    if (this.endsGame(node)) return children;
    const { own } = node;
    const first = left[0];
    const second = left[1];
    const dice = first === undefined ? [] : [first];
    if (second !== undefined && second !== first) dice.push(second);

    let highest = BAR;
    while (highest > 0 && at(own, highest) === 0) highest--;
    // Only Portes has a bar, and bar checkers must enter first.
    const lowest = highest === BAR ? BAR : 1;
    const runnerOut = this.#variant === 'fevga' && this.#runnerIsOut(own);
    for (let from = highest; from >= lowest; from--) {
      const count = at(own, from);
      if (count === 0 || has(node.ownPinned, from)) continue;
      if (count === 1 && has(node.frozen, from)) continue;
      if (runnerOut && from === START) continue;
      for (const die of dice) {
        const to = this.#target(node, from, die, highest);
        if (to < 0) continue;
        children.push({
          step: { from, to, die },
          node: this.#move(node, from, to),
          left:
            left.length === 2 && first !== second
              ? [die === first ? (second ?? 0) : (first ?? 0)]
              : left.slice(1),
        });
      }
    }
    return children;
  }

  /** The children that can still become a legal turn after `played` earlier steps. */
  legalChildren(node: Node, left: readonly number[], played: number): Child[] {
    return this.children(node, left).filter((child) => {
      const { most, canEndGame } = this.#outlook(child.node, child.left);
      if (canEndGame) return true;
      if (most < 0 || played + 1 + most !== this.#total) return false;
      return this.#requiredDie === null || child.step.die === this.#requiredDie;
    });
  }

  /** Whether a turn made of legal children may stop at this node. */
  isComplete(node: Node, steps: Turn): boolean {
    if (steps.length > 0 && this.endsGame(node)) return true;
    if (steps.length !== this.#total) return false;
    if (steps.length === 0) return true;
    if (this.#requiredDie !== null && steps[0]?.die !== this.#requiredDie) return false;
    return this.#mayEndTurn(node);
  }

  endsGame({ own, ownPinned, oppPinned }: Node): boolean {
    if (own[OFF] === 15) return true;
    // Pinning the mana wins once our start is empty, and draws if our own mana is pinned.
    return has(oppPinned, START) && (own[START] === 0 || has(ownPinned, START));
  }

  /** Identifies a node within this search. The mover's own pins never change in a turn. */
  key({ own, opp, oppPinned, frozen }: Node, left: readonly number[]): string {
    // Counts fit in 5 bits, so three share a character. `frozen` uses bits 1-6 only.
    const o = own;
    const t = opp;
    return String.fromCharCode(
      pack(o, 0),
      pack(o, 3),
      pack(o, 6),
      pack(o, 9),
      pack(o, 12),
      pack(o, 15),
      pack(o, 18),
      pack(o, 21),
      pack(o, 24),
      pack(t, 0),
      pack(t, 3),
      pack(t, 6),
      pack(t, 9),
      pack(t, 12),
      pack(t, 15),
      pack(t, 18),
      pack(t, 21),
      pack(t, 24),
      oppPinned & 0xffff,
      oppPinned >> 16,
      (frozen << 6) | (left.length << 3) | (left[0] ?? 0),
    );
  }

  #outlook(node: Node, left: readonly number[]): Outlook {
    if (this.endsGame(node)) return { most: 0, canEndGame: true };
    if (left.length === 0) return { most: this.#mayEndTurn(node) ? 0 : -1, canEndGame: false };
    const key = this.key(node, left);
    const known = this.#outlooks.get(key);
    if (known) return known;
    let most = this.#mayEndTurn(node) ? 0 : -1;
    let canEndGame = false;
    for (const child of this.children(node, left)) {
      const next = this.#outlook(child.node, child.left);
      if (next.most >= 0) most = Math.max(most, 1 + next.most);
      canEndGame ||= next.canEndGame;
      // Using every die is always legal, so whether the game can also end no longer matters.
      if (most === left.length) break;
    }
    const outlook = { most, canEndGame };
    this.#outlooks.set(key, outlook);
    return outlook;
  }

  /** Whether the first Fevga checker has left the start but not yet passed the opposing one. */
  #runnerIsOut(own: readonly number[]): boolean {
    for (let p = 0; p <= 11; p++) if (at(own, p) > 0) return false;
    return at(own, START) < 15;
  }

  /** Where a checker lands, or -1 if it may not move. */
  #target(node: Node, from: number, die: number, highest: number): number {
    const to = from - die;
    if (to <= 0) {
      if (highest > 6 || (to < 0 && from !== highest)) return -1;
      const pinnedAtHome = (node.ownPinned & HOME_MASK) !== 0;
      return pinnedAtHome && !this.#config.allowBearOffWhilePinnedInHome ? -1 : OFF;
    }
    const opposing = at(node.opp, at(this.#opposite, to));
    if (opposing === 0) return to;
    if (opposing > 1 || this.#variant === 'fevga') return -1;
    return has(node.ownPinned, to) ? -1 : to;
  }

  #move(node: Node, from: number, to: number): Node {
    const own = node.own.slice();
    own[from] = at(own, from) - 1;
    own[to] = at(own, to) + 1;
    let { opp, oppPinned, frozen } = node;
    if (this.#variant === 'plakoto') {
      if (own[from] === 0) oppPinned &= ~(1 << at(this.#opposite, from));
      if (to > 0 && at(opp, at(this.#opposite, to)) > 0) oppPinned |= 1 << at(this.#opposite, to);
    } else if (this.#variant === 'portes' && to > 0) {
      const target = at(this.#opposite, to);
      if (at(opp, target) > 0) {
        const hit = opp.slice();
        hit[target] = 0;
        hit[BAR] = at(hit, BAR) + 1;
        opp = hit;
        if (to <= 6 && !this.#config.allowHitAndRunInHome) frozen |= 1 << to;
      }
    }
    return { own, opp, ownPinned: node.ownPinned, oppPinned, frozen };
  }

  #mayEndTurn(node: Node): boolean {
    if (this.#variant !== 'fevga') return true;
    if (
      this.#config.forbidStartQuadrantPrime &&
      START_QUADRANT.every((point) => at(node.own, point) > 0)
    ) {
      return false;
    }
    return !(
      this.#config.forbidPrimeBeforeFullStack &&
      !this.#primeStoodBefore &&
      this.#hasPrimeBeforeFullStack(node)
    );
  }

  #hasPrimeBeforeFullStack({ own, opp }: Node): boolean {
    if (this.#variant !== 'fevga') return false;
    const stack = opp.indexOf(15);
    if (stack < 7) return false;
    for (let point = stack - 6; point < stack; point++) {
      if (at(own, at(this.#opposite, point)) === 0) return false;
    }
    return true;
  }
}

/** One legal turn for each distinct resulting position, with the position it leads to. */
function distinctTurns(search: TurnSearch): { steps: Turn; node: Node }[] {
  const turns = new Map<string, { steps: Turn; node: Node }>();
  const visited = new Set<string>();
  const visit = (node: Node, left: readonly number[], steps: Turn): void => {
    if (search.isComplete(node, steps)) {
      const key = search.key({ ...node, frozen: 0 }, []);
      if (!turns.has(key)) turns.set(key, { steps, node });
      return;
    }
    for (const child of search.legalChildren(node, left, steps.length)) {
      const key = search.key(child.node, child.left);
      if (visited.has(key)) continue;
      visited.add(key);
      visit(child.node, child.left, [...steps, child.step]);
    }
  };
  visit(search.root, search.dice, []);
  return [...turns.values()];
}

/** One legal turn for each distinct resulting position. A roll without a move gives a pass. */
export const legalTurns = (state: GameState, dice: Dice): Turn[] =>
  distinctTurns(new TurnSearch(state, dice)).map(({ steps }) => steps);

/** The same turns as `legalTurns`, each with the position that `applyTurn` gives. */
export const legalOutcomes = (state: GameState, dice: Dice): { steps: Turn; state: GameState }[] =>
  distinctTurns(new TurnSearch(state, dice)).map(({ steps, node }) => ({
    steps,
    state: finishTurn(state, node),
  }));

function follow(search: TurnSearch, steps: Turn): { node: Node; left: readonly number[] } {
  let node = search.root;
  let left = search.dice;
  steps.forEach((step, played) => {
    const child = search
      .legalChildren(node, left, played)
      .find(({ step: s }) => s.from === step.from && s.to === step.to && s.die === step.die);
    if (!child) throw new RulesError(`Illegal step ${step.from}/${step.to} with a ${step.die}`);
    ({ node, left } = child);
  });
  return { node, left };
}

/** The steps that may follow a partial turn. It is empty exactly when the turn is complete. */
export function legalNextSteps(state: GameState, dice: Dice, partialTurn: Turn): Step[] {
  const search = new TurnSearch(state, dice);
  const { node, left } = follow(search, partialTurn);
  return search.legalChildren(node, left, partialTurn.length).map((child) => child.step);
}

function toState(state: GameState, { own, opp, ownPinned, oppPinned }: Node): GameState {
  const mine = [own, toPoints(ownPinned)] as const;
  const theirs = [opp, toPoints(oppPinned)] as const;
  const [first, second] = state.turn === 0 ? [mine, theirs] : [theirs, mine];
  return { ...state, points: [first[0], second[0]], pinned: [first[1], second[1]] };
}

function finishTurn(state: GameState, node: Node): GameState {
  const next = toState(state, node);
  return result(next) ? next : { ...next, turn: otherPlayer(state.turn) };
}

/** The position in the middle of a turn, for display. The same player is still to move. */
export function previewTurn(state: GameState, dice: Dice, partialTurn: Turn): GameState {
  return toState(state, follow(new TurnSearch(state, dice), partialTurn).node);
}

/** Plays a complete legal turn, given in any legal order of steps. */
export function applyTurn(state: GameState, dice: Dice, turn: Turn): GameState {
  const search = new TurnSearch(state, dice);
  const { node } = follow(search, turn);
  if (!search.isComplete(node, turn)) {
    throw new RulesError('Incomplete turn: more dice must be played');
  }
  return finishTurn(state, node);
}
