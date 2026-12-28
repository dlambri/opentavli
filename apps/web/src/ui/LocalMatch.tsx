import type { MatchPlay } from '@opentavli/rules';
import { useState } from 'react';
import { useGame } from '../game/store.ts';
import { useMessages } from '../i18n.ts';
import { Dialog } from './Dialog.tsx';
import { Table } from './Table.tsx';

/** A match between two people at this screen. */
export function LocalMatch({ game }: { game: MatchPlay }) {
  const t = useMessages();
  const { partial, roll, move, undo, confirm, nextGame, leave } = useGame();
  const [leaving, setLeaving] = useState(false);
  const stay = () => {
    setLeaving(false);
  };
  return (
    <>
      <Table
        game={game}
        partial={partial}
        you={null}
        busy={false}
        onRoll={roll}
        onMove={move}
        onUndo={undo}
        onConfirm={confirm}
        onNextGame={nextGame}
        after={{ label: t.newMatch, run: leave }}
        buttons={
          <button
            type="button"
            onClick={() => {
              setLeaving(true);
            }}
          >
            {t.leave}
          </button>
        }
      >
        <p className="note">{t.localDice}</p>
      </Table>
      {leaving && (
        <Dialog title={t.leaveQuestion} onClose={stay}>
          <div className="buttons">
            <button type="button" onClick={stay}>
              {t.cancel}
            </button>
            <button type="button" className="primary" onClick={leave}>
              {t.leave}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
