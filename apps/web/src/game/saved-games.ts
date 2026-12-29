import { z } from 'zod';
import { create } from 'zustand';
import { readStorage, writeStorage } from '../storage.ts';
import { restoreGame, type GameInProgress } from './saved-game.ts';

const STORAGE_KEY = 'saved-games';
export const MAX_SAVED = 20;

const savedSchema = z.object({
  id: z.string(),
  savedAt: z.iso.datetime(),
  /** Written by `serializeGame`. */
  text: z.string(),
});
type Saved = z.infer<typeof savedSchema>;

function load(): Saved[] {
  try {
    return z.array(savedSchema).parse(JSON.parse(readStorage(STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** Matches in this browser that were put aside, the latest first. */
export const useSavedGames = create<{ saved: readonly Saved[] }>()(() => ({ saved: load() }));

function store(saved: readonly Saved[]): boolean {
  const stored = writeStorage(STORAGE_KEY, saved.length > 0 ? JSON.stringify(saved) : null);
  if (stored) useSavedGames.setState({ saved });
  return stored;
}

/** Returns whether the browser could keep it. */
export function saveGame(text: string): boolean {
  // Another tab may have saved something in the meantime.
  const saved = { id: crypto.randomUUID(), savedAt: new Date().toISOString(), text };
  return store([saved, ...load()]);
}

export function deleteSaved(id: string): void {
  store(load().filter((saved) => saved.id !== id));
}

/** Takes a match out of the list. Returns null if it is damaged, or was taken in another tab. */
export function takeSaved(id: string): GameInProgress | null {
  const saved = load().find((candidate) => candidate.id === id);
  const game = restoreGame(saved?.text ?? null);
  if (game) deleteSaved(id);
  else useSavedGames.setState({ saved: load() });
  return game;
}
