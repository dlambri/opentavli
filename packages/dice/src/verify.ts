import {
  commitSeed,
  deriveRoll,
  DICE_PROTOCOL_VERSION,
  type DiceRoll,
  type Hex32,
} from './derive.ts';

export interface RollRecord {
  gameNumber: number;
  rollIndex: number;
  /** An opening roll gives the first die to slot 1 and the second to slot 2. */
  type: 'opening' | 'turn';
  dice: DiceRoll;
}

/** Everything needed to check a match's dice, published only after the match has ended. */
export interface DiceTranscript {
  protocolVersion: number;
  matchId: string;
  serverSeed: Hex32;
  serverHash: Hex32;
  /** Slot 1, then slot 2. */
  clientSeeds: readonly [Hex32, Hex32];
  clientHashes: readonly [Hex32, Hex32];
  /** Every roll event in the order played. */
  rolls: readonly RollRecord[];
}

/** `slot` is 0 for slot 1 and 1 for slot 2. `position` is an index into `rolls`. */
export type VerificationProblem =
  | { type: 'unsupportedVersion' }
  | { type: 'malformed' }
  | { type: 'serverHashMismatch' }
  | { type: 'clientHashMismatch'; slot: 0 | 1 }
  | { type: 'ownSeedNotUsed' }
  | { type: 'rollOutOfSequence'; position: number }
  | { type: 'rollMismatch'; position: number };

/** Whether `roll` may directly follow `previous`, which is undefined for the first roll. */
function mayFollow(previous: RollRecord | undefined, roll: RollRecord): boolean {
  if (!previous) return roll.gameNumber === 1 && roll.rollIndex === 0 && roll.type === 'opening';
  if (roll.gameNumber !== previous.gameNumber) {
    // A game can end by resignation before any roll, so numbers may skip but never go back.
    return roll.gameNumber > previous.gameNumber && roll.rollIndex === 0 && roll.type === 'turn';
  }
  const tied = previous.type === 'opening' && previous.dice[0] === previous.dice[1];
  return roll.rollIndex === previous.rollIndex + 1 && roll.type === (tied ? 'opening' : 'turn');
}

/**
 * Recomputes every hash and roll. An empty list means that the transcript is consistent. Pass the
 * seed this client submitted to check that it was really used. The caller must also compare the
 * hashes with those it received before the match, and the rolls with those it saw played.
 */
export function verifyTranscript(
  transcript: DiceTranscript,
  own?: { slot: 0 | 1; seed: Hex32 },
): VerificationProblem[] {
  if (transcript.protocolVersion !== DICE_PROTOCOL_VERSION) return [{ type: 'unsupportedVersion' }];
  const { matchId, serverSeed, clientSeeds, clientHashes, rolls } = transcript;
  const problems: VerificationProblem[] = [];
  try {
    if (commitSeed(serverSeed) !== transcript.serverHash) {
      problems.push({ type: 'serverHashMismatch' });
    }
    for (const slot of [0, 1] as const) {
      if (commitSeed(clientSeeds[slot]) !== clientHashes[slot]) {
        problems.push({ type: 'clientHashMismatch', slot });
      }
    }
    if (own && clientSeeds[own.slot] !== own.seed) problems.push({ type: 'ownSeedNotUsed' });
    rolls.forEach((roll, position) => {
      if (!mayFollow(rolls[position - 1], roll)) {
        problems.push({ type: 'rollOutOfSequence', position });
      }
      const { gameNumber, rollIndex } = roll;
      const dice = deriveRoll({ serverSeed, matchId, clientSeeds, gameNumber, rollIndex });
      if (dice[0] !== roll.dice[0] || dice[1] !== roll.dice[1]) {
        problems.push({ type: 'rollMismatch', position });
      }
    });
  } catch {
    return [{ type: 'malformed' }];
  }
  return problems;
}
