import { verifyTranscript, type VerificationProblem } from '@opentavli/dice';
import type { Transcript } from '@opentavli/protocol';
import type { Dice, MatchPlay, Player } from '@opentavli/rules';
import type { SeedRecord } from './seed-record.ts';

export type DiceProblem =
  | VerificationProblem
  /** The published hashes are not the ones received before the match. */
  | { type: 'hashesChanged' }
  /** The published rolls are not the ones that were played. */
  | { type: 'rollsDiffer' };

export const playedRolls = (play: MatchPlay): Dice[] =>
  play.actions.flatMap((action) =>
    action.type === 'opening' || action.type === 'roll' ? [action.dice] : [],
  );

/** Checks the dice of a finished match, also against what this browser saw, if it took part. */
export function checkDice(
  transcript: Transcript,
  slot: Player | null,
  record: SeedRecord | null,
  rolls: readonly Dice[] | null,
): DiceProblem[] {
  const own = slot !== null && record ? { slot, seed: record.seed } : undefined;
  const problems: DiceProblem[] = verifyTranscript(transcript, own);
  if (record) {
    const { serverHash, clientHashes } = record;
    const seen = [serverHash, ...(clientHashes ?? transcript.clientHashes)];
    const published = [transcript.serverHash, ...transcript.clientHashes];
    if (seen.join() !== published.join()) problems.push({ type: 'hashesChanged' });
  }
  if (rolls && rolls.join(';') !== transcript.rolls.map((roll) => roll.dice).join(';')) {
    problems.push({ type: 'rollsDiffer' });
  }
  return problems;
}
