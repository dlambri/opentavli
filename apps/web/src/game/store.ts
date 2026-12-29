import { rollLocalDice } from '@opentavli/dice';
import type { Level } from '@opentavli/engine';
import {
  applyAction,
  createPlay,
  type MatchFormat,
  type MatchPlay,
  type PlayAction,
  type RuleConfig,
  type Turn,
} from '@opentavli/rules';
import { create } from 'zustand';
import { readStorage, writeStorage } from '../storage.ts';
import { restoreGame, serializeGame } from './saved-game.ts';
import { saveGame, takeSaved } from './saved-games.ts';

const STORAGE_KEY = 'local-game';

interface GameStore {
  game: MatchPlay | null;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
  /** The level of the computer, which plays Black, or nothing for two people. */
  bot?: Level | undefined;
  /** Whether a match was left since the page loaded. */
  hasLeft: boolean;
  start: (format: MatchFormat, config: RuleConfig, bot?: Level) => void;
  leave: () => void;
  /** Puts the match aside, to continue it later. Returns false if the browser cannot keep it. */
  saveForLater: () => boolean;
  /** Continues a match that was put aside. The current one is put aside, unless it is over. */
  openSaved: (id: string) => void;
  /** Rolls for the start of the match or for a turn. */
  roll: () => void;
  move: (steps: Turn) => void;
  undo: () => void;
  confirm: () => void;
  nextGame: () => void;
  /** Anything else, such as a turn of the computer or a resignation. */
  act: (action: PlayAction) => void;
}

export const useGame = create<GameStore>()((set, get) => {
  const apply = (action: PlayAction) => {
    const { game } = get();
    if (game) set({ game: applyAction(game, action), partial: [] });
  };
  return {
    game: null,
    partial: [],
    hasLeft: false,
    ...restoreGame(readStorage(STORAGE_KEY)),
    start: (format, config, bot) => {
      set({ game: createPlay(format, config), partial: [], bot });
    },
    leave: () => {
      set({ game: null, partial: [], hasLeft: true });
    },
    saveForLater: () => {
      const { game, partial, bot, leave } = get();
      const running = game && game.phase !== 'matchOver';
      if (running && !saveGame(serializeGame({ game, partial, bot }))) return false;
      leave();
      return true;
    },
    openSaved: (id) => {
      if (!get().saveForLater()) return;
      const saved = takeSaved(id);
      if (saved) set({ bot: undefined, ...saved });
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
    act: apply,
  };
});

useGame.subscribe(({ game, partial, bot }) => {
  writeStorage(STORAGE_KEY, game ? serializeGame({ game, partial, bot }) : null);
});
