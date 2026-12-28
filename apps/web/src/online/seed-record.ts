import { createSeed } from '@opentavli/dice';
import { z } from 'zod';
import { readStorage, writeStorage } from '../storage.ts';

const hash = z.string();
const recordSchema = z.object({
  /** This player's own seed. */
  seed: z.string(),
  /** The server's hash, as it was before this player sent anything. */
  serverHash: hash,
  /** The players' hashes, as they were before this player revealed the seed. */
  clientHashes: z.tuple([hash, hash]).nullable(),
});
export type SeedRecord = z.infer<typeof recordSchema>;

const recordsSchema = z.array(z.tuple([z.string(), recordSchema]));
const STORAGE_KEY = 'match-seeds';
/** Enough to verify recent matches later. */
const MAX_RECORDS = 100;

/** Also kept here, for browsers that block storage. */
const memory = new Map<string, SeedRecord>();

function load(): Map<string, SeedRecord> {
  try {
    const saved = recordsSchema.parse(JSON.parse(readStorage(STORAGE_KEY) ?? '[]'));
    return new Map([...memory, ...saved]);
  } catch {
    return new Map(memory);
  }
}

export const readSeedRecord = (matchId: string): SeedRecord | null => load().get(matchId) ?? null;

export function saveSeedRecord(matchId: string, record: SeedRecord): void {
  const records = load();
  records.set(matchId, record);
  memory.set(matchId, record);
  writeStorage(STORAGE_KEY, JSON.stringify([...records].slice(-MAX_RECORDS)));
}

/** The record of this match. The first call makes a new seed. */
export function ensureSeedRecord(matchId: string, serverHash: string): SeedRecord {
  const known = readSeedRecord(matchId);
  if (known) return known;
  const record: SeedRecord = { seed: createSeed(), serverHash, clientHashes: null };
  saveSeedRecord(matchId, record);
  return record;
}
