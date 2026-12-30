import {
  formatTurn,
  legalNextSteps,
  type MatchPlay,
  type Player,
  type Turn,
} from '@opentavli/rules';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { describeStatus, other } from '../game/describe.ts';
import { diceUsage } from '../game/moves.ts';
import { useMessages, variantName } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { Board } from './Board.tsx';
import { Dice, type DieView } from './Dice.tsx';
import { Link } from './Link.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { useIsFullScreen, useIsSideways, useShell } from './shell.ts';

interface Props {
  /** Keep the functions the same between renders, because timers depend on them. */
  game: MatchPlay;
  partial: Turn;
  /** The player at this screen, or null when both are. */
  you: Player | null;
  /** The person at this screen only watches. */
  watching?: boolean;
  /** Nothing can be done now, for example while there is no connection. */
  busy: boolean;
  onRoll: () => void;
  onMove: (steps: Turn) => void;
  onUndo: () => void;
  onConfirm: () => void;
  onNextGame: () => void;
  /** What the main button does after the match. */
  after: { label: string; run: () => void };
  /** Who plays a color, when that is known. */
  playerName?: (player: Player) => ReactNode;
  /** Shown beside a player's name, such as the clock. */
  playerDetails?: (player: Player) => ReactNode;
  /** Shown above the main button. */
  notice?: ReactNode;
  /** More buttons and notes. */
  buttons: ReactNode;
  children: ReactNode;
}

const AUTO_ROLL_MS = 400;
const AUTO_CONFIRM_MS = 700;
/** Long enough to see the dice that allow no move. */
const AUTO_PASS_MS = 1800;

function diceToShow({ phase, state, dice, opening, turns }: MatchPlay, partial: Turn) {
  if (dice) return diceUsage(dice, partial).map((die) => ({ ...die, player: state.turn }));
  const last = turns.at(-1);
  if (last) {
    return diceUsage(last.dice, last.steps).map((d) => ({ ...d, player: last.before.turn }));
  }
  if (opening && (phase === 'opening' || phase === 'roll')) {
    return opening.map((value, i): DieView => ({ value, used: false, player: i === 0 ? 0 : 1 }));
  }
  return [];
}

/** The board with everything around it, for matches on one device and online. */
export function Table(props: Props) {
  const {
    game,
    partial,
    you,
    watching = false,
    busy,
    after,
    onRoll,
    onMove,
    onUndo,
    onConfirm,
    onNextGame,
  } = props;
  const t = useMessages();
  const { flipped, sound, autoRoll, autoConfirm } = useSettings();
  const primary = useRef<HTMLButtonElement>(null);
  const isSideways = useIsSideways();
  const { panelOpen } = useShell();
  const panel = useRef<HTMLElement>(null);
  useEffect(
    () => () => {
      useShell.setState({ panelOpen: false });
    },
    [],
  );
  useEffect(() => {
    if (panelOpen) panel.current?.querySelector('button')?.focus();
  }, [panelOpen]);

  const { state, dice, phase, match, format, turns } = game;
  const canMove = useMemo(
    () => dice !== null && legalNextSteps(state, dice, partial).length > 0,
    [state, dice, partial],
  );

  useEffect(() => {
    primary.current?.focus();
  }, []);

  const over = phase === 'gameOver' || phase === 'matchOver';
  const opponentsTurn = !over && you !== null && state.turn !== you;
  const locked = busy || watching || opponentsTurn;
  const mustPass = phase === 'move' && partial.length === 0 && !canMove;

  useEffect(() => {
    if (locked) return;
    let wait: number | null = null;
    if (phase === 'roll' && autoRoll) wait = AUTO_ROLL_MS;
    else if (mustPass && you !== null) wait = AUTO_PASS_MS;
    else if (phase === 'move' && !mustPass && !canMove && autoConfirm) wait = AUTO_CONFIRM_MS;
    if (wait === null) return;
    const timer = setTimeout(phase === 'roll' ? onRoll : onConfirm, wait);
    return () => {
      clearTimeout(timer);
    };
  }, [locked, phase, autoRoll, autoConfirm, mustPass, canMove, you, onRoll, onConfirm]);

  // Sounds follow what happens on the table, whoever did it.
  const heard = useRef({ rolls: game.rolls, turns: turns.length });
  useEffect(() => {
    const before = heard.current;
    heard.current = { rolls: game.rolls, turns: turns.length };
    if (!sound) return;
    if (game.rolls > before.rolls) playSound('dice');
    else if (
      turns.length > before.turns &&
      turns.at(-1)?.before.turn !== you &&
      (you !== null || watching)
    ) {
      playSound('checker');
    }
  }, [game.rolls, turns, sound, you, watching]);

  const action = {
    opening: { label: t.rollToStart, run: onRoll },
    roll: { label: t.rollDice, run: onRoll },
    move: { label: mustPass ? t.pass : t.confirm, run: onConfirm },
    gameOver: { label: t.nextGame, run: onNextGame },
    matchOver: after,
  }[phase];
  const ready = !locked && !(phase === 'move' && canMove);
  const runPrimary = () => {
    if (ready) action.run();
  };

  const finishedGames = over && match && !match.over ? match.gameNumber - 1 : match?.gameNumber;
  const scores = match?.scores ?? [0, 0];
  const canUndo = !locked && partial.length > 0;

  const viewer = (you === 1) === flipped ? 0 : 1;
  const scoreboard = (
    <section className="scoreboard" aria-label={t.score}>
      <h2>
        {variantName(t, state.variant)}
        <small>
          {format.type === 'game'
            ? t.singleGame
            : `${t.gameNumber(finishedGames ?? 1)} · ${t.matchFormat(format.target)}`}
        </small>
      </h2>
      <ul>
        {([0, 1] as const).map((player) => {
          const active = !over && phase !== 'opening' && state.turn === player;
          return (
            <li key={player} className={active ? 'active' : undefined}>
              <span className={`swatch player-${player}`} aria-hidden="true" />
              <span className="who">
                {t.player(player)}
                {you === player && ` (${t.you})`}
                <small>{props.playerName?.(player)}</small>
              </span>
              {active && <small>{t.toMove}</small>}
              <span className="details">{props.playerDetails?.(player)}</span>
              <strong aria-label={t.points(scores[player])}>{scores[player]}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
  /** Without the scoreboard in sight, the time still has to be there. */
  const seat = (player: Player) =>
    isSideways && (
      <p className={!over && phase !== 'opening' && state.turn === player ? 'seat active' : 'seat'}>
        <span className={`swatch player-${player}`} aria-hidden="true" />
        {props.playerDetails?.(player)}
      </p>
    );

  return (
    <div className={isSideways ? 'match sideways' : 'match'}>
      {!isSideways && scoreboard}

      <Board
        state={state}
        dice={dice}
        partial={partial}
        lastTurn={turns.at(-1) ?? null}
        viewer={viewer}
        fill={isSideways}
        locked={locked}
        onMove={(steps) => {
          if (sound) playSound('checker');
          onMove(steps);
        }}
        onUndo={onUndo}
        onPrimary={runPrimary}
      />

      <section className="controls">
        <p role="status" className={over || phase === 'opening' ? 'status big' : 'status'}>
          {describeStatus(t, game, partial, canMove)}
        </p>
        <div className="notices">{props.notice}</div>
        {seat(other(viewer))}
        <Dice key={game.actions.length} dice={diceToShow(game, partial)} />
        <div className="buttons" hidden={watching}>
          <button
            type="button"
            aria-disabled={!canUndo}
            onClick={() => {
              if (canUndo) onUndo();
            }}
          >
            {t.undo}
          </button>
          <button
            type="button"
            ref={primary}
            className="primary"
            aria-disabled={!ready}
            onClick={runPrimary}
          >
            {opponentsTurn ? t.opponentsTurn : action.label}
          </button>
        </div>
        {seat(viewer)}
      </section>

      {isSideways && <PanelHandle />}
      <section
        ref={panel}
        className="extras"
        inert={isSideways && !panelOpen}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isSideways) closePanel();
        }}
      >
        {isSideways && (
          <>
            <PanelMenu onClose={closePanel} />
            {scoreboard}
          </>
        )}
        <details>
          <summary>{t.moves}</summary>
          {turns.length === 0 ? (
            <p>{t.noMoves}</p>
          ) : (
            <ol className="moves">
              {turns.map(({ before, dice: rolled, steps }, i) => (
                <li key={i}>
                  <span className={`swatch player-${before.turn}`} aria-hidden="true" />
                  <span className="visually-hidden">{t.player(before.turn)}</span> {rolled.join('')}
                  :{' '}
                  {steps.length === 0
                    ? t.passed
                    : formatTurn(before, steps).replaceAll('bar', t.bar).replaceAll('off', t.off)}
                </li>
              ))}
            </ol>
          )}
        </details>
        <PositionText state={state} />
        <div className="buttons">
          <FlipButton />
          {props.buttons}
        </div>
        {props.children}
        {!isSideways && <p className="note turn-phone">{t.turnPhone}</p>}
      </section>
      {isSideways && panelOpen && <div className="curtain" onClick={closePanel} />}
    </div>
  );
}

const PANEL_HANDLE = 'panel-handle';

function closePanel(): void {
  useShell.setState({ panelOpen: false });
  document.getElementById(PANEL_HANDLE)?.focus();
}

/** The right edge of the screen, which opens everything that is not the board. */
function PanelHandle() {
  const t = useMessages();
  const { panelOpen } = useShell();
  return (
    <button
      type="button"
      id={PANEL_HANDLE}
      className="handle"
      aria-label={t.moreOnMatch}
      aria-expanded={panelOpen}
      onClick={() => {
        useShell.setState({ panelOpen: true });
      }}
    >
      <svg viewBox="0 0 12 24" aria-hidden="true">
        <path d="M9 4 3 12l6 8" />
      </svg>
    </button>
  );
}

/** What the header has on other screens. */
function PanelMenu({ onClose }: { onClose: () => void }) {
  const t = useMessages();
  const isFullScreen = useIsFullScreen();
  return (
    <div className="buttons">
      <button type="button" onClick={onClose}>
        {t.close}
      </button>
      <button
        type="button"
        onClick={() => {
          useShell.setState({ settingsOpen: true });
        }}
      >
        {t.settings}
      </button>
      {document.fullscreenEnabled && (
        <button
          type="button"
          onClick={() => {
            const change = isFullScreen
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen();
            change.catch(() => {
              // The browser does not want to. The board is as large as it can be.
            });
          }}
        >
          {isFullScreen ? t.leaveFullScreen : t.fullScreen}
        </button>
      )}
      <Link to="/">{t.startPage}</Link>
    </div>
  );
}
