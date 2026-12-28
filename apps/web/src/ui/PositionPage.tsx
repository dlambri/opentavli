import {
  decode,
  encode,
  result,
  type Dice as Roll,
  type GameState,
  type Turn,
} from '@opentavli/rules';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { askEngine } from '../engine/client.ts';
import { describePlayer } from '../game/describe.ts';
import { useMessages, variantName } from '../i18n.ts';
import { positionPath, replaceAddress, useHash } from '../router.ts';
import { useSettings } from '../settings.ts';
import { Board } from './Board.tsx';
import { CopyLink } from './CopyLink.tsx';
import { Message } from './Message.tsx';
import { AnalysisNote, TurnOptions } from './Replay.tsx';
import { formatSignedPoints } from './texts.ts';

const nothing = () => undefined;

/** Reads `position` or `position/63`. */
function parseAddress(hash: string): { state: GameState; dice: Roll | null } | null {
  const [position = '', roll] = hash.split('/');
  const digits = /^([1-6])([1-6])$/.exec(roll ?? '');
  if (roll !== undefined && !digits) return null;
  try {
    const state = decode(position);
    return { state, dice: digits ? [Number(digits[1]), Number(digits[2])] : null };
  } catch {
    return null;
  }
}

/** One position from a link, with an estimate or the best turns for a roll. */
export function PositionPage() {
  const t = useMessages();
  const hash = useHash();
  const parsed = useMemo(() => parseAddress(hash), [hash]);
  if (!parsed) return <Message text={t.positionInvalid} />;
  return <Position key={encode(parsed.state)} {...parsed} />;
}

function Position({ state, dice }: { state: GameState; dice: Roll | null }) {
  const t = useMessages();
  const { flipped } = useSettings();
  const over = result(state) !== null;
  const position = encode(state);
  const [chosen, setChosen] = useState<{ roll: string; steps: Turn } | null>(null);
  /** The two choices of dice, before both are made. */
  const [half, setHalf] = useState<readonly [number, number]>(dice ?? [0, 0]);
  const roll = dice?.join('') ?? '';
  const shown = chosen?.roll === roll ? chosen.steps : null;

  const best = useQuery({
    queryKey: ['engine', 'best', position, roll],
    queryFn: () => (dice ? askEngine('best', { state, dice }) : []),
    enabled: dice !== null && !over,
    retry: false,
  });
  const value = useQuery({
    queryKey: ['engine', 'value', position],
    queryFn: () => askEngine('value', { state }),
    enabled: dice === null && !over,
    retry: false,
  });
  const { error, isFetching } = dice ? best : value;

  const setDie = (index: 0 | 1, die: number) => {
    const [first, second] = index === 0 ? [die, half[1]] : [half[0], die];
    setHalf([first, second]);
    replaceAddress(positionPath(position, first && second ? [first, second] : undefined));
  };

  return (
    <div className="match">
      <section className="scoreboard">
        <h2>
          {variantName(t, state.variant)}
          <small>{t.position}</small>
        </h2>
      </section>
      <Board
        state={state}
        dice={over ? null : dice}
        partial={shown ?? []}
        lastTurn={null}
        viewer={(state.turn === 1) === flipped ? 0 : 1}
        locked
        onMove={nothing}
        onUndo={nothing}
        onPrimary={nothing}
      />
      <section className="controls">
        {over ? (
          <p>{t.gameIsOver}</p>
        ) : (
          <>
            <p role="status">
              {error
                ? t.analysisFailed
                : isFetching
                  ? t.loading
                  : dice
                    ? `${t.rolled(state.turn, dice[0], dice[1])} ${best.data?.[0]?.steps.length === 0 ? t.noMove : t.showTurn}`
                    : value.data !== undefined &&
                      t.positionValue(state.turn, formatSignedPoints(value.data))}
            </p>
            <div className="filters">
              {([0, 1] as const).map((index) => (
                <label key={index}>
                  <span>{t.dieNumber(index + 1)}</span>
                  <select
                    value={half[index]}
                    onChange={({ target }) => {
                      setDie(index, Number(target.value));
                    }}
                  >
                    <option value={0}>{t.noRoll}</option>
                    {[1, 2, 3, 4, 5, 6].map((die) => (
                      <option key={die} value={die}>
                        {die}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {dice && best.data && best.data[0]?.steps.length !== 0 && (
              <TurnOptions
                before={state}
                options={best.data}
                shown={shown}
                onShow={(steps) => {
                  setChosen({ roll, steps });
                }}
              />
            )}
          </>
        )}
      </section>
      <section className="extras">
        {!over && <AnalysisNote variant={state.variant} />}
        <CopyLink path={positionPath(position, dice ?? undefined)} />
        <details>
          <summary>{t.positionText}</summary>
          <p>{describePlayer(t, state, 0)}</p>
          <p>{describePlayer(t, state, 1)}</p>
        </details>
        <div className="buttons">
          <button
            type="button"
            aria-pressed={flipped}
            onClick={() => {
              useSettings.setState({ flipped: !flipped });
            }}
          >
            {t.flipBoard}
          </button>
        </div>
      </section>
    </div>
  );
}
