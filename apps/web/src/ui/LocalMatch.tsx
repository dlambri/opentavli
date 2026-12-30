import type { MatchPlay, Player } from '@opentavli/rules';
import { useState, type ReactNode } from 'react';
import { MAX_SAVED, useSavedGames } from '../game/saved-games.ts';
import { useGame } from '../game/store.ts';
import { useMessages } from '../i18n.ts';
import { Dialog } from './Dialog.tsx';
import { Link } from './Link.tsx';
import { Table } from './Table.tsx';

/** A match between two people at this screen. */
export const LocalMatch = ({ game }: { game: MatchPlay }) => <LocalTable game={game} you={null} />;

interface Props {
  game: MatchPlay;
  you: Player | null;
  playerName?: (player: Player) => ReactNode;
  notice?: ReactNode;
  buttons?: ReactNode;
  note?: string;
}

/** The table of a match that runs in this browser. */
export function LocalTable({ game, you, playerName, notice, buttons, note }: Props) {
  const t = useMessages();
  const { partial, roll, move, undo, confirm, nextGame, leave, saveForLater } = useGame();
  const full = useSavedGames(({ saved }) => saved.length >= MAX_SAVED);
  const over = game.phase === 'matchOver';
  const [leaving, setLeaving] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const stay = () => {
    setLeaving(false);
  };
  return (
    <>
      <Table
        game={game}
        partial={partial}
        you={you}
        busy={false}
        onRoll={roll}
        onMove={move}
        onUndo={undo}
        onConfirm={confirm}
        onNextGame={nextGame}
        after={{ label: t.newMatch, run: leave }}
        {...(playerName && { playerName })}
        notice={notice}
        buttons={
          <>
            {buttons}
            {!over && !full && (
              <button
                type="button"
                onClick={() => {
                  setNotSaved(!saveForLater());
                }}
              >
                {t.saveForLater}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setLeaving(true);
              }}
            >
              {t.leave}
            </button>
          </>
        }
      >
        {notSaved && <p role="alert">{t.saveFailed}</p>}
        {!over && full && <p className="note">{t.savedFull(MAX_SAVED)}</p>}
        {over && (
          <p>
            <Link to="/replay">{t.replayAndAnalysis}</Link>
          </p>
        )}
        <p className="note">
          {t.localDice} {note}
        </p>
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
