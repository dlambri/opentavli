import type { Transcript } from '@opentavli/protocol';
import type { Dice, Player } from '@opentavli/rules';
import { useMemo } from 'react';
import { useMessages } from '../i18n.ts';
import { checkDice } from '../online/dice-check.ts';
import { readSeedRecord } from '../online/seed-record.ts';
import { describeProblem } from './texts.ts';

interface Props {
  transcript: Transcript;
  slot: Player | null;
  /** The rolls that this browser has seen, or null if it did not follow the match. */
  rolls: readonly Dice[] | null;
}

/** Recomputes all hashes and rolls in this browser and says whether they are right. */
export function DiceCheck({ transcript, slot, rolls }: Props) {
  const t = useMessages();
  const { problems, knowsOwnSeed } = useMemo(() => {
    const record = slot === null ? null : readSeedRecord(transcript.matchId);
    return {
      problems: checkDice(transcript, slot, record, rolls),
      knowsOwnSeed: record !== null,
    };
  }, [transcript, slot, rolls]);
  if (problems.length === 0) {
    return (
      <p className="dice-check">
        ✓ {t.diceCorrect(transcript.rolls.length)} {knowsOwnSeed && t.diceOwnSeed}
      </p>
    );
  }
  return (
    <div className="dice-check failed" role="alert">
      <p>{t.diceWrong}</p>
      <ul>
        {problems.map((problem, i) => (
          <li key={i}>{describeProblem(t, problem)}</li>
        ))}
      </ul>
    </div>
  );
}
