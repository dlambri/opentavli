import type { Level } from '@opentavli/engine';
import type { MatchPlay, Player } from '@opentavli/rules';
import { useEffect, useState } from 'react';
import { askEngine } from '../engine/client.ts';
import { useGame } from '../game/store.ts';
import { useMessages } from '../i18n.ts';
import { LocalTable } from './LocalMatch.tsx';
import { ResignDialog } from './ResignDialog.tsx';
import { levelName } from './texts.ts';

const YOU: Player = 0;
const BOT: Player = 1;
/** Long enough to follow what the computer does. */
const ROLL_MS = 500;
const MOVE_MS = 900;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A match against the computer, which runs in this browser. */
export function BotMatch({ game, level }: { game: MatchPlay; level: Level }) {
  const t = useMessages();
  const { roll, act } = useGame();
  const [failed, setFailed] = useState(false);
  const [resigning, setResigning] = useState(false);
  /** The number of turns when the computer last declined a resignation. */
  const [declinedAt, setDeclinedAt] = useState<number | null>(null);

  const { phase, state, dice, format, match, turns } = game;
  const playing = phase === 'roll' || phase === 'move';
  const offered = game.resignOffers[YOU];

  useEffect(() => {
    if (failed || offered || state.turn !== BOT || !playing) return;
    // The match may have moved on, or been left, before the answer comes.
    let current = true;
    const run = async () => {
      if (!dice) {
        await wait(ROLL_MS);
        if (current) roll();
        return;
      }
      const [steps] = await Promise.all([
        askEngine('choose', { state, dice, level }),
        wait(MOVE_MS),
      ]);
      if (current) act({ type: 'turn', steps });
    };
    run().catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [failed, offered, playing, state, dice, level, roll, act]);

  useEffect(() => {
    if (failed || !offered) return;
    let current = true;
    const run = async () => {
      // One point can be all that the computer needs, or all that a single game is worth.
      const enough =
        format.type === 'game' || (match !== null && match.scores[BOT] + 1 >= format.target);
      const accept = enough || (await askEngine('acceptsResignation', { state, bot: BOT }));
      if (!current) return;
      act({ type: 'answerResign', player: BOT, accept });
      if (!accept) setDeclinedAt(turns.length);
    };
    run().catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [failed, offered, format, match, state, turns, act]);

  return (
    <>
      <LocalTable
        game={game}
        you={YOU}
        note={t.botGameSent}
        playerName={(player) => (player === BOT ? t.computer(levelName(t, level)) : null)}
        notice={
          <>
            {failed && (
              <div className="offer">
                <p role="alert">{t.engineFailed}</p>
                <button
                  type="button"
                  onClick={() => {
                    setFailed(false);
                  }}
                >
                  {t.tryAgain}
                </button>
              </div>
            )}
            {playing && declinedAt === turns.length && <p role="alert">{t.offerDeclined}</p>}
          </>
        }
        buttons={
          playing && (
            <button
              type="button"
              onClick={() => {
                setResigning(true);
              }}
            >
              {t.resign}
            </button>
          )
        }
      />
      {resigning && playing && (
        <ResignDialog
          play={game}
          you={YOU}
          onAct={(action) => {
            if (action.type === 'resign' || action.type === 'resignMatch') {
              act({ ...action, player: YOU });
            }
          }}
          onClose={() => {
            setResigning(false);
          }}
        />
      )}
    </>
  );
}
