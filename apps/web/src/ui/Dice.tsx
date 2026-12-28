import type { Player } from '@opentavli/rules';
import { useMessages } from '../i18n.ts';

const PIPS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [
    [1, 1],
    [3, 3],
  ],
  3: [
    [1, 1],
    [2, 2],
    [3, 3],
  ],
  4: [
    [1, 1],
    [1, 3],
    [3, 1],
    [3, 3],
  ],
  5: [
    [1, 1],
    [1, 3],
    [2, 2],
    [3, 1],
    [3, 3],
  ],
  6: [
    [1, 1],
    [1, 2],
    [1, 3],
    [3, 1],
    [3, 2],
    [3, 3],
  ],
};

export interface DieView {
  value: number;
  used: boolean;
  /** Whose die it is. The opening roll has one of each. */
  player: Player;
}

export function Dice({ dice }: { dice: DieView[] }) {
  const t = useMessages();
  return (
    <ul className="dice" aria-label={t.dice}>
      {dice.map(({ value, used, player }, i) => (
        <li key={i}>
          <svg
            viewBox="0 0 40 40"
            role="img"
            aria-label={t.die(value, used)}
            className={`die player-${player}${used ? ' used' : ''}`}
          >
            <rect x="1.5" y="1.5" width="37" height="37" rx="8" />
            {PIPS[value]?.map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x * 10} cy={y * 10} r="3.8" />
            ))}
            {used && <path d="M6 34 34 6" />}
          </svg>
        </li>
      ))}
    </ul>
  );
}
