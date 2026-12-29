import {
  applyTurn,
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
import { useMessages } from '../i18n.ts';
import { editorPath, navigate, positionPath, replaceAddress, useHash } from '../router.ts';
import { CopyLink } from './CopyLink.tsx';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { AnalysisNote, TurnOptions } from './Replay.tsx';
import { formatSignedPoints } from './texts.ts';
import { TurnBoard } from './TurnBoard.tsx';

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

/** An analysis board: an estimate for a position, the best turns for a roll, and playing on. */
export function PositionPage() {
  const t = useMessages();
  const hash = useHash();
  const parsed = useMemo(() => parseAddress(hash), [hash]);
  if (!parsed) return <Message text={t.positionInvalid} />;
  return <Position key={encode(parsed.state)} {...parsed} />;
}

function Position({ state, dice }: { state: GameState; dice: Roll | null }) {
  const t = useMessages();
  const over = result(state) !== null;
  const position = encode(state);
  /** The turn on the board, for one roll only. */
  const [chosen, setChosen] = useState<{ roll: string; steps: Turn }>({ roll: '', steps: [] });
  /** The two choices of dice, before both are made. */
  const [half, setHalf] = useState<readonly [number, number]>(dice ?? [0, 0]);
  const roll = dice?.join('') ?? '';
  const steps = chosen.roll === roll ? chosen.steps : [];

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

  const status = () => {
    if (over) return t.gameIsOver;
    if (error) return t.analysisFailed;
    if (isFetching) return t.loading;
    if (dice) {
      const passes = best.data?.[0]?.steps.length === 0;
      return `${t.rolled(state.turn, dice[0], dice[1])} ${passes ? t.noMove : t.showTurn}`;
    }
    return value.data !== undefined && t.positionValue(state.turn, formatSignedPoints(value.data));
  };

  return (
    <TurnBoard
      title={t.position}
      state={state}
      dice={over ? null : dice}
      steps={steps}
      onSteps={(changed) => {
        setChosen({ roll, steps: changed });
      }}
      locked={false}
      confirmLabel={t.playOn}
      onConfirm={() => {
        if (dice) navigate(positionPath(encode(applyTurn(state, dice, steps))));
      }}
      status={<p>{status()}</p>}
      actions={
        !over && (
          <>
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
                shown={steps}
                onShow={(shown) => {
                  setChosen({ roll, steps: shown });
                }}
              />
            )}
          </>
        )
      }
    >
      {!over && <AnalysisNote variant={state.variant} />}
      <CopyLink path={positionPath(position, dice ?? undefined)} />
      <PositionText state={state} />
      <div className="buttons">
        <FlipButton />
      </div>
      <p>
        <Link to={editorPath(position)}>{t.editPosition}</Link>
      </p>
    </TurnBoard>
  );
}
