import type { TurnAnalysis } from '@opentavli/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { askEngine } from '../engine/client.ts';
import type { ReplayedGame } from '../game/replay.ts';

export interface GameAnalysis {
  status: 'running' | 'done' | 'failed';
  /** The turns analysed so far. */
  turns: readonly TurnAnalysis[];
}

/** Analyses games turn by turn, and stops when the page is left. */
export function useAnalysis(games: readonly ReplayedGame[]) {
  const [analyses, setAnalyses] = useState<Partial<Record<number, GameAnalysis>>>({});
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const analyse = useCallback(
    async (index: number) => {
      const turns: TurnAnalysis[] = [];
      const show = (status: GameAnalysis['status']) => {
        setAnalyses((all) => ({ ...all, [index]: { status, turns: [...turns] } }));
      };
      show('running');
      try {
        for (const turn of games[index]?.turns ?? []) {
          turns.push(await askEngine('analyse', turn));
          if (!open.current) return;
          show('running');
        }
        show('done');
      } catch {
        if (open.current) show('failed');
      }
    },
    [games],
  );
  return { analyses, analyse };
}
