import { ANALYSIS_SETTINGS, summarise, type TurnAnalysis, type Verdict } from '@opentavli/engine';
import {
  encode,
  formatTurn,
  type GameState,
  type PlayedTurn,
  type Player,
  type Turn,
} from '@opentavli/rules';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { askEngine } from '../engine/client.ts';
import { describeEnding, describeTurn } from '../game/describe.ts';
import { diceUsage } from '../game/moves.ts';
import type { ReplayedGame } from '../game/replay.ts';
import { gameToText } from '../game/text.ts';
import { useMessages, variantName, type Messages, type TextKey } from '../i18n.ts';
import { positionPath } from '../router.ts';
import { useSettings } from '../settings.ts';
import { Board } from './Board.tsx';
import { Dice } from './Dice.tsx';
import { Link } from './Link.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { formatPoints, formatSignedPoints } from './texts.ts';
import { useAnalysis, type GameAnalysis } from './useAnalysis.ts';

interface Props {
  games: readonly ReplayedGame[];
  names: readonly [ReactNode, ReactNode];
  /** Whose side is at the bottom at first. */
  viewer: Player;
  children?: ReactNode;
}

const nothing = () => undefined;
const VERDICTS: Record<Verdict, { text: TextKey; mark: string }> = {
  forced: { text: 'verdictForced', mark: '' },
  good: { text: 'verdictGood', mark: '' },
  inaccuracy: { text: 'verdictInaccuracy', mark: '?!' },
  mistake: { text: 'verdictMistake', mark: '?' },
  blunder: { text: 'verdictBlunder', mark: '??' },
};

/** The short notation of a turn, with translated words. */
export const turnText = (t: Messages, before: GameState, steps: Turn): string =>
  steps.length === 0
    ? t.passed
    : formatTurn(before, steps).replaceAll('bar', t.bar).replaceAll('off', t.off);

/** Goes through a finished match, turn by turn, and analyses its games. */
export function Replay({ games, names, viewer, children }: Props) {
  const t = useMessages();
  const { flipped } = useSettings();
  /** Turn 0 is the start position, and turn n is the position after the nth turn. */
  const [at, setAt] = useState({ game: 0, turn: 0 });
  const [option, setOption] = useState<Turn | null>(null);
  const { analyses, analyse } = useAnalysis(games);

  const game = games[at.game];
  const count = game?.turns.length ?? 0;
  const go = (turn: number) => {
    setAt({ ...at, turn: Math.min(count, Math.max(0, turn)) });
    setOption(null);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    // The board and the list of games use the arrow keys themselves.
    if (event.target instanceof Element && event.target.closest('.board, select, textarea, dialog'))
      return;
    const turn = { ArrowLeft: at.turn - 1, ArrowRight: at.turn + 1, Home: 0, End: count }[
      event.key
    ];
    if (turn === undefined) return;
    event.preventDefault();
    go(turn);
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKeyDown(event);
    };
    document.addEventListener('keydown', listener);
    return () => {
      document.removeEventListener('keydown', listener);
    };
  }, []);

  if (!game) return null;
  const played = game.turns[at.turn - 1];
  const analysis = analyses[at.game];
  const turnAnalysis = analysis?.turns[at.turn - 1];
  const steps = option ?? played?.steps ?? [];
  const before = played?.before ?? game.start;
  const atEnd = at.turn === count;
  const nextPosition = game.turns[at.turn]?.before;
  const shared =
    played && turnAnalysis
      ? positionPath(encode(played.before), played.dice)
      : nextPosition && positionPath(encode(nextPosition));

  return (
    <div className="match">
      <section className="scoreboard" aria-label={t.replay}>
        <h2>
          {variantName(t, game.start.variant)}
          <small>{t.replay}</small>
        </h2>
        <ul>
          {([0, 1] as const).map((player) => (
            <li key={player} className={before.turn === player ? 'active' : undefined}>
              <span className={`swatch player-${player}`} aria-hidden="true" />
              <span className="who">
                {t.player(player)}
                <small>{names[player]}</small>
              </span>
              <strong className="details">{scoreBefore(games, at.game)[player]}</strong>
            </li>
          ))}
        </ul>
      </section>

      <Board
        state={before}
        dice={played?.dice ?? null}
        partial={steps}
        lastTurn={null}
        viewer={(viewer === 1) === flipped ? 0 : 1}
        locked
        onMove={nothing}
        onUndo={nothing}
        onPrimary={nothing}
      />

      <section className="controls">
        <p role="status">
          {played
            ? `${t.turnOf(at.turn, count)}. ${t.rolled(before.turn, played.dice[0], played.dice[1])} ${t.played(before.turn, describeTurn(t, before, steps))}`
            : t.startPosition}
          {atEnd && ` ${describeEnding(t, game.end)}`}
        </p>
        <Dice
          key={`${at.game} ${at.turn}`}
          dice={
            played
              ? diceUsage(played.dice, steps).map((die) => ({ ...die, player: before.turn }))
              : []
          }
        />
        <div className="buttons steps">
          {(
            [
              [t.first, 0, at.turn === 0],
              [t.previous, at.turn - 1, at.turn === 0],
              [t.next, at.turn + 1, atEnd],
              [t.last, count, atEnd],
            ] as const
          ).map(([label, turn, disabled]) => (
            <button
              key={label}
              type="button"
              aria-disabled={disabled}
              onClick={() => {
                if (!disabled) go(turn);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {played && turnAnalysis && (
          <TurnDetails
            turn={played}
            analysis={turnAnalysis}
            shown={steps}
            onShow={(chosen) => {
              setOption(chosen);
            }}
          />
        )}
      </section>

      <section className="extras">
        {games.length > 1 && (
          <label className="field">
            <span>{t.game}</span>
            <select
              value={at.game}
              onChange={({ target }) => {
                setAt({ game: Number(target.value), turn: 0 });
                setOption(null);
              }}
            >
              {games.map(({ start }, i) => (
                <option key={i} value={i}>
                  {t.gameWithScore(
                    i + 1,
                    variantName(t, start.variant),
                    scoreBefore(games, i).join('-'),
                  )}
                </option>
              ))}
            </select>
          </label>
        )}
        <Summary
          variant={game.start.variant}
          analysis={analysis}
          count={count}
          onStart={() => {
            void analyse(at.game);
          }}
        />
        <TurnList turns={game.turns} current={at.turn} analysis={analysis} onGo={go} />
        <PositionText state={game.turns[at.turn]?.before ?? game.end.state} />
        <div className="buttons">
          <FlipButton />
        </div>
        {shared && (
          <p>
            <Link to={shared}>{t.openPosition}</Link>
          </p>
        )}
        <GameText game={game} />
        {children}
        <p className="note">{t.replayKeys}</p>
      </section>
    </div>
  );
}

/** The game as text, to keep it or to open it again under Tools. */
function GameText({ game }: { game: ReplayedGame }) {
  const t = useMessages();
  const [copied, setCopied] = useState('');
  const text = useMemo(() => gameToText(game), [game]);
  return (
    <details className="game-text">
      <summary>{t.gameText}</summary>
      <textarea readOnly rows={8} aria-label={t.gameText} value={text} />
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(text).then(
            () => {
              setCopied(text);
            },
            () => {
              // Not allowed. The text can still be selected and copied by hand.
            },
          );
        }}
      >
        {t.copyText}
      </button>
      <span role="status">{copied === text && t.copied}</span>
    </details>
  );
}

const scoreBefore = (games: readonly ReplayedGame[], index: number): readonly [number, number] =>
  games[index - 1]?.end.match?.scores ?? [0, 0];

function TurnList(props: {
  turns: readonly PlayedTurn[];
  current: number;
  analysis: GameAnalysis | undefined;
  onGo: (turn: number) => void;
}) {
  const { turns, current, analysis, onGo } = props;
  const t = useMessages();
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !item) return;
    // Scrolls the list only, never the page.
    const top = item.offsetTop - box.offsetTop;
    if (top < box.scrollTop) box.scrollTop = top;
    const bottom = top + item.offsetHeight;
    if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  }, [current]);
  return (
    <section>
      <h3>{t.moves}</h3>
      <ol className="moves turns" ref={list}>
        {turns.map(({ before, dice, steps }, i) => {
          const verdict = VERDICTS[analysis?.turns[i]?.verdict ?? 'good'];
          return (
            <li key={i}>
              <button
                type="button"
                aria-current={current === i + 1 || undefined}
                onClick={() => {
                  onGo(i + 1);
                }}
              >
                <span className={`swatch player-${before.turn}`} aria-hidden="true" />
                <span className="visually-hidden">{t.player(before.turn)}</span> {dice.join('')}:{' '}
                {turnText(t, before, steps)}
                {verdict.mark && (
                  <>
                    {' '}
                    <strong aria-hidden="true">{verdict.mark}</strong>
                    <span className="visually-hidden">{t[verdict.text]}</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TurnDetails(props: {
  turn: PlayedTurn;
  analysis: TurnAnalysis;
  shown: Turn;
  onShow: (steps: Turn) => void;
}) {
  const { turn, analysis, shown, onShow } = props;
  const t = useMessages();
  const { verdict, loss, luck, options } = analysis;
  const { text, mark } = VERDICTS[verdict];
  return (
    <section aria-label={t.analysis} className="analysis">
      <p>
        <strong>
          {t[text]} {mark}
        </strong>{' '}
        {loss >= 0.005 && t.turnLoss(formatPoints(loss))} {t.rollLuck(formatSignedPoints(luck))}
      </p>
      {verdict !== 'forced' && (
        <TurnOptions
          before={turn.before}
          options={options.map((option) =>
            option.played ? { ...option, steps: turn.steps } : option,
          )}
          shown={shown}
          onShow={onShow}
        />
      )}
    </section>
  );
}

const SHOWN_OPTIONS = 5;

/** The best turns with their estimates. Choosing one shows it on the board. */
export function TurnOptions(props: {
  before: GameState;
  options: readonly { steps: Turn; equity: number; played?: boolean }[];
  shown: Turn | null;
  onShow: (steps: Turn) => void;
}) {
  const { before, options, shown, onShow } = props;
  const t = useMessages();
  return (
    <ol className="options" aria-label={t.bestTurns}>
      {options
        .filter((option, i) => i < SHOWN_OPTIONS || option.played)
        .map(({ steps, equity, played }) => (
          <li key={formatTurn(before, steps)}>
            <button
              type="button"
              aria-pressed={steps === shown}
              onClick={() => {
                onShow(steps);
              }}
            >
              <span>
                {turnText(t, before, steps)} {played && <small>({t.playedTurn})</small>}
              </span>
              <span>{formatSignedPoints(equity)}</span>
            </button>
          </li>
        ))}
    </ol>
  );
}

function Summary(props: {
  variant: GameState['variant'];
  analysis: GameAnalysis | undefined;
  count: number;
  onStart: () => void;
}) {
  const { variant, analysis, count, onStart } = props;
  const t = useMessages();
  if (!analysis || analysis.status === 'failed') {
    return (
      <section aria-label={t.analysis}>
        {analysis && <p role="alert">{t.analysisFailed}</p>}
        {count > 0 && (
          <button type="button" className="primary" onClick={onStart}>
            {t.analyseGame}
          </button>
        )}
      </section>
    );
  }
  if (analysis.status === 'running') {
    return (
      <section aria-label={t.analysis}>
        <p>{t.analysing(Math.min(analysis.turns.length + 1, count), count)}</p>
        <progress value={analysis.turns.length} max={count} aria-label={t.analysis} />
      </section>
    );
  }
  const players = ([0, 1] as const).map((player) => summarise(analysis.turns, player));
  const row = (label: string, value: (summary: (typeof players)[number]) => ReactNode) => (
    <tr>
      <th scope="row">{label}</th>
      {players.map((summary, i) => (
        <td key={i}>{value(summary)}</td>
      ))}
    </tr>
  );
  return (
    <section aria-label={t.analysis}>
      <h3>{t.analysis}</h3>
      <table className="summary">
        <thead>
          <tr>
            <td />
            <th scope="col">{t.player(0)}</th>
            <th scope="col">{t.player(1)}</th>
          </tr>
        </thead>
        <tbody>
          {row(t.inaccuracies, ({ verdicts }) => verdicts.inaccuracy)}
          {row(t.mistakes, ({ verdicts }) => verdicts.mistake)}
          {row(t.blunders, ({ verdicts }) => verdicts.blunder)}
          {row(t.lostPoints, ({ loss }) => formatPoints(loss))}
          {row(t.lostPerTurn, ({ averageLoss }) => formatPoints(averageLoss))}
          {row(t.luck, ({ luck }) => formatSignedPoints(luck))}
        </tbody>
      </table>
      <AnalysisNote variant={variant} />
    </section>
  );
}

export function AnalysisNote({ variant }: { variant: GameState['variant'] }) {
  const t = useMessages();
  const { data: engine } = useQuery({
    queryKey: ['engine', 'name', variant],
    queryFn: () => askEngine('name', { variant }),
    retry: false,
  });
  return (
    <p className="note">
      {t.analysisNote} {engine && t.analysisSettings(engine, ANALYSIS_SETTINGS.candidates)}
    </p>
  );
}
