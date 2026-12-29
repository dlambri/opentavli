import { VARIANTS } from '@opentavli/rules';
import { z } from 'zod';
import { create } from 'zustand';
import { readStorage, writeStorage } from '../storage.ts';

const STORAGE_KEY = 'learning';

const progressSchema = z.object({
  /** How many steps of each lesson have been finished. */
  lessons: z.partialRecord(z.enum(VARIANTS as ['portes', 'plakoto', 'fevga']), z.number()),
  /** The puzzles that were solved at the first try, and those that were not. */
  solved: z.array(z.string()),
  missed: z.array(z.string()),
});
type Progress = z.infer<typeof progressSchema>;

function load(): Progress {
  const nothing: Progress = { lessons: {}, solved: [], missed: [] };
  try {
    return progressSchema.parse(JSON.parse(readStorage(STORAGE_KEY) ?? 'null'));
  } catch {
    return nothing;
  }
}

/** What this browser has learned. It is not sent to the server. */
export const useProgress = create<Progress>()(() => load());

useProgress.subscribe((progress) => {
  writeStorage(STORAGE_KEY, JSON.stringify(progress));
});

export function finishStep(variant: (typeof VARIANTS)[number], step: number): void {
  const { lessons } = useProgress.getState();
  useProgress.setState({
    lessons: { ...lessons, [variant]: Math.max(step, lessons[variant] ?? 0) },
  });
}

/** Only the first answer to a puzzle counts. */
export function recordAnswer(id: string, right: boolean): void {
  const { solved, missed } = useProgress.getState();
  if (solved.includes(id) || missed.includes(id)) return;
  useProgress.setState(right ? { solved: [...solved, id] } : { missed: [...missed, id] });
}
