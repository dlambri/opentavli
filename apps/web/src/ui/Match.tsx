import { formatTurn, legalNextSteps } from '@opentavli/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { describePlayer, describeStatus } from '../game/describe.ts';
import { diceUsage, type LocalGame } from '../game/local-game.ts';
import { useGame } from '../game/store.ts';
import { useMessages, variantName } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { Board } from './Board.tsx';
import { Dialog } from './Dialog.tsx';
import { Dice, type DieView } from './Dice.tsx';

function diceToShow({ phase, state, dice, opening, turns }: LocalGame, partial: Turnlike) {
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
type Turnlike = Parameters<typeof diceUsage>[1];

export function Match({ game }: { game: LocalGame }) {
  const t = useMessages();
  const { partial, roll, move, undo, confirm, nextGame, leave } = useGame();
  const { flipped, sound } = useSettings();
  const [leaving, setLeaving] = useState(false);
  const primary = useRef<HTMLButtonElement>(null);

  const { state, dice, phase, match, format, turns } = game;
  const canMove = useMemo(
    () => dice !== null && legalNextSteps(state, dice, partial).length > 0,
    [state, dice, partial],
  );

  useEffect(() => {
    primary.current?.focus();
  }, []);

  const rollWithSound = () => {
    if (sound) playSound('dice');
    roll();
  };
  const action = {
    opening: { label: t.rollToStart, run: rollWithSound },
    roll: { label: t.rollDice, run: rollWithSound },
    move: { label: partial.length === 0 && !canMove ? t.pass : t.confirm, run: confirm },
    gameOver: { label: t.nextGame, run: nextGame },
    matchOver: { label: t.newMatch, run: leave },
  }[phase];
  const ready = !(phase === 'move' && canMove);
  const runPrimary = () => {
    if (ready) action.run();
  };

  const over = phase === 'gameOver' || phase === 'matchOver';
  const finishedGames = over && match && !match.over ? match.gameNumber - 1 : match?.gameNumber;
  const scores = match?.scores ?? [0, 0];

  return (
    <div className="match">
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
                {t.player(player)}
                {active && <small>{t.toMove}</small>}
                <strong aria-label={t.points(scores[player])}>{scores[player]}</strong>
              </li>
            );
          })}
        </ul>
      </section>

      <Board
        state={state}
        dice={dice}
        partial={partial}
        lastTurn={turns.at(-1) ?? null}
        flipped={flipped}
        onMove={(steps) => {
          if (sound) playSound('checker');
          move(steps);
        }}
        onUndo={undo}
        onPrimary={runPrimary}
      />

      <section className="controls">
        <p role="status">{describeStatus(t, game, partial, canMove)}</p>
        <Dice key={game.actions.length} dice={diceToShow(game, partial)} />
        <div className="buttons">
          <button type="button" aria-disabled={partial.length === 0} onClick={undo}>
            {t.undo}
          </button>
          <button
            type="button"
            ref={primary}
            className="primary"
            aria-disabled={!ready}
            onClick={runPrimary}
          >
            {action.label}
          </button>
        </div>
      </section>

      <section className="extras">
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
          <button
            type="button"
            onClick={() => {
              setLeaving(true);
            }}
          >
            {t.leave}
          </button>
        </div>
        <p className="note">{t.localDice}</p>
      </section>

      {leaving && (
        <Dialog
          title={t.leaveQuestion}
          onClose={() => {
            setLeaving(false);
          }}
        >
          <div className="buttons">
            <button
              type="button"
              onClick={() => {
                setLeaving(false);
              }}
            >
              {t.cancel}
            </button>
            <button type="button" className="primary" onClick={leave}>
              {t.leave}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
