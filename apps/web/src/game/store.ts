import { rollLocalDice } from '@opentavli/dice';
import type { MatchFormat, RuleConfig, Turn } from '@opentavli/rules';
import { create } from 'zustand';
import { readStorage, writeStorage } from '../storage.ts';
import { applyAction, createLocalGame, type LocalAction, type LocalGame } from './local-game.ts';
import { restoreGame, serializeGame } from './saved-game.ts';

const STORAGE_KEY = 'local-game';

interface GameStore {
  game: LocalGame | null;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
  /** Whether a match was left since the page loaded. */
  hasLeft: boolean;
  start: (format: MatchFormat, config: RuleConfig) => void;
  leave: () => void;
  /** Rolls for the start of the match or for a turn. */
  roll: () => void;
  move: (steps: Turn) => void;
  undo: () => void;
  confirm: () => void;
  nextGame: () => void;
}

export const useGame = create<GameStore>()((set, get) => {
  const apply = (action: LocalAction) => {
    const { game } = get();
    if (game) set({ game: applyAction(game, action), partial: [] });
  };
  return {
    game: null,
    partial: [],
    hasLeft: false,
    ...restoreGame(readStorage(STORAGE_KEY)),
    start: (format, config) => {
      set({ game: createLocalGame(format, config), partial: [] });
    },
    leave: () => {
      set({ game: null, partial: [], hasLeft: true });
    },
    roll: () => {
      const type = get().game?.phase === 'opening' ? 'opening' : 'roll';
      apply({ type, dice: rollLocalDice() });
    },
    move: (steps) => {
      set({ partial: [...get().partial, ...steps] });
    },
    undo: () => {
      set({ partial: get().partial.slice(0, -1) });
    },
    confirm: () => {
      apply({ type: 'turn', steps: get().partial });
    },
    nextGame: () => {
      apply({ type: 'next' });
    },
  };
});

useGame.subscribe(({ game, partial }) => {
  writeStorage(STORAGE_KEY, game ? serializeGame({ game, partial }) : null);
});
