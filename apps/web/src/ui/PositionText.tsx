import type { GameState } from '@opentavli/rules';
import { describePlayer } from '../game/describe.ts';
import { useMessages } from '../i18n.ts';
import { useSettings } from '../settings.ts';

/** The checkers of both players in words. */
export function PositionText({ state }: { state: GameState }) {
  const t = useMessages();
  return (
    <details>
      <summary>{t.positionText}</summary>
      <p>{describePlayer(t, state, 0)}</p>
      <p>{describePlayer(t, state, 1)}</p>
    </details>
  );
}

export function FlipButton() {
  const t = useMessages();
  const { flipped } = useSettings();
  return (
    <button
      type="button"
      aria-pressed={flipped}
      onClick={() => {
        useSettings.setState({ flipped: !flipped });
      }}
    >
      {t.flipBoard}
    </button>
  );
}
