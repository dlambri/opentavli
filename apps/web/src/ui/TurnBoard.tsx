import { legalNextSteps, type Dice as Roll, type GameState, type Turn } from '@opentavli/rules';
import { useMemo, type ReactNode } from 'react';
import { diceUsage } from '../game/moves.ts';
import { useMessages, variantName } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { Board } from './Board.tsx';
import { Dice } from './Dice.tsx';

interface Props {
  title: string;
  state: GameState;
  /** The roll to play, or null when there is only something to look at. */
  dice: Roll | null;
  steps: Turn;
  onSteps: (steps: Turn) => void;
  /** Shows the steps without letting anyone change them. */
  locked: boolean;
  confirmLabel: string;
  onConfirm: () => void;
  /** Shown above everything else beside the board. */
  lead?: ReactNode;
  /** Said above the dice. Changes are read aloud. */
  status: ReactNode;
  /** Between the board's own buttons and the rest of the page. */
  actions?: ReactNode;
  children?: ReactNode;
}

/** A board on which one turn can be played, outside of a match. */
export function TurnBoard(props: Props) {
  const { title, state, dice, steps, onSteps, locked, confirmLabel, onConfirm } = props;
  const t = useMessages();
  const { flipped } = useSettings();
  const complete = useMemo(
    () => dice !== null && legalNextSteps(state, dice, steps).length === 0,
    [state, dice, steps],
  );
  const canUndo = !locked && steps.length > 0;
  const canConfirm = !locked && complete;
  const undo = () => {
    if (canUndo) onSteps(steps.slice(0, -1));
  };
  const confirm = () => {
    if (canConfirm) onConfirm();
  };
  return (
    <div className="match">
      <section className="scoreboard">
        <h2>
          {title}
          <small>{variantName(t, state.variant)}</small>
        </h2>
      </section>
      <Board
        state={state}
        dice={dice}
        partial={steps}
        lastTurn={null}
        viewer={(state.turn === 1) === flipped ? 0 : 1}
        locked={locked || !dice}
        onMove={(more) => {
          onSteps([...steps, ...more]);
        }}
        onUndo={undo}
        onPrimary={confirm}
      />
      <section className="controls">
        {props.lead}
        <div role="status">{props.status}</div>
        {dice && (
          <>
            <Dice
              key={dice.join('')}
              dice={diceUsage(dice, steps).map((die) => ({ ...die, player: state.turn }))}
            />
            {!locked && (
              <div className="buttons">
                <button type="button" aria-disabled={!canUndo} onClick={undo}>
                  {t.undo}
                </button>
                <button
                  type="button"
                  className="primary"
                  aria-disabled={!canConfirm}
                  onClick={confirm}
                >
                  {confirmLabel}
                </button>
              </div>
            )}
          </>
        )}
        {props.actions}
      </section>
      <section className="extras">{props.children}</section>
    </div>
  );
}
