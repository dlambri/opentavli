import type { ClientAction, MatchInfo } from '@opentavli/protocol';
import type { MatchPlay, Player } from '@opentavli/rules';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { useMessages } from '../i18n.ts';
import { cancelMatch, errorCode, playRematch } from '../online/api.ts';
import { playedRolls } from '../online/dice-check.ts';
import { MatchClient, type OnlineState } from '../online/match-client.ts';
import { other } from '../game/describe.ts';
import { matchPath, navigate, replayPath, tournamentPath, verifyPath } from '../router.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { Chat } from './Chat.tsx';
import { Clock } from './Clock.tsx';
import { DiceCheck } from './DiceCheck.tsx';
import { Link } from './Link.tsx';
import { MatchTerms } from './MatchPage.tsx';
import { Message } from './Message.tsx';
import { PlayerName } from './PlayerName.tsx';
import { ResignDialog } from './ResignDialog.tsx';
import { Table } from './Table.tsx';
import { chatText, describeError, opponentName } from './texts.ts';

/** An online match, from the invitation to the dice check. Without a slot, one only watches. */
export function OnlineMatch({ id, slot }: { id: string; slot: Player | null }) {
  const t = useMessages();
  const [client] = useState(() => new MatchClient(id));
  const state = useStore(client.store);

  useEffect(() => {
    const retry = () => {
      client.retryNow();
    };
    client.start();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      client.stop();
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [client]);

  const { view, play, connection } = state;
  const status = view?.status;
  const waited = useRef(false);
  useEffect(() => {
    // Someone who waits may be looking at something else.
    if (waited.current && status === 'committing' && useSettings.getState().sound) {
      playSound('dice');
    }
    waited.current = status === 'waiting';
  }, [status]);

  const offline = connection === 'lost' && <p role="alert">{t.reconnecting}</p>;
  if (!view || !play) return offline || <p role="status">{t.loading}</p>;
  switch (view.status) {
    case 'cancelled':
      return <Message text={t.matchCancelled} />;
    case 'waiting':
      return (
        <div className="page">
          {view.lobby ? <LobbyWait match={view} /> : <Invite match={view} />}
          {offline}
        </div>
      );
    case 'committing':
    case 'revealing':
      return (
        <div className="page">
          <p role="status">{state.exchangeBroken ? t.exchangeBroken : t.preparingDice}</p>
          {offline}
        </div>
      );
    default:
      if (slot === null) return <Watching client={client} state={state} view={view} play={play} />;
      return <Playing client={client} slot={slot} state={state} view={view} play={play} />;
  }
}

const useCancel = (match: MatchInfo) =>
  useMutation({
    mutationFn: () => cancelMatch(match.id),
    onSuccess: () => {
      navigate(match.lobby ? '/lobby' : '/');
    },
  });

function LobbyWait({ match }: { match: MatchInfo }) {
  const t = useMessages();
  const cancel = useCancel(match);
  return (
    <>
      <h2>{t.lobbyWaitTitle}</h2>
      <p role="status">{t.lobbyWaitText}</p>
      <MatchTerms match={match} />
      <button
        type="button"
        onClick={() => {
          cancel.mutate();
        }}
      >
        {t.stopWaiting}
      </button>
      {cancel.error && <p role="alert">{describeError(t, errorCode(cancel.error))}</p>}
    </>
  );
}

function Invite({ match }: { match: MatchInfo }) {
  const t = useMessages();
  const linkId = useId();
  const [copied, setCopied] = useState(false);
  const link = new URL(matchPath(match.id), location.href).href;
  const cancel = useCancel(match);
  return (
    <>
      <h2>{t.inviteTitle}</h2>
      <p>{t.inviteText}</p>
      <label htmlFor={linkId}>{t.inviteLink}</label>
      <input
        id={linkId}
        readOnly
        value={link}
        onFocus={({ target }) => {
          target.select();
        }}
      />
      <div className="buttons">
        <button
          type="button"
          className="primary"
          onClick={() => {
            navigator.clipboard.writeText(link).then(
              () => {
                setCopied(true);
              },
              () => {
                // Not allowed. The link can still be selected and copied by hand.
                document.getElementById(linkId)?.focus();
              },
            );
          }}
        >
          {t.copy}
        </button>
        <button
          type="button"
          onClick={() => {
            cancel.mutate();
          }}
        >
          {t.withdrawInvitation}
        </button>
      </div>
      <p role="status">
        {copied && `${t.copied}. `}
        {t.waitingToJoin}
      </p>
      {cancel.error && <p role="alert">{describeError(t, errorCode(cancel.error))}</p>}
      <MatchTerms match={match} />
    </>
  );
}

interface PlayingProps {
  client: MatchClient;
  slot: Player;
  state: OnlineState;
  view: NonNullable<OnlineState['view']>;
  play: MatchPlay;
}

/** The chat, its unread messages, and the newest of them. */
function useChat({ client, slot, state, view }: Omit<PlayingProps, 'play'>) {
  const t = useMessages();
  const { muteChat } = useSettings();
  const [open, setOpen] = useState(false);
  // What was there when the page opened counts as seen.
  const [seen, setSeen] = useState(view.chat.length);
  const opponent = view.players[other(slot)];
  const count = view.chat.length;
  if (open && seen < count) setSeen(count);
  const unread = muteChat || open ? [] : view.chat.slice(seen).filter((m) => m.slot !== slot);
  const latest = unread.at(-1);
  return {
    notice: (
      <p aria-live="polite" className="bubble">
        {latest && opponent && (
          <>
            <strong>{opponentName(t, opponent)}:</strong> {chatText(t, latest.content)}
          </>
        )}
      </p>
    ),
    chat: (
      <Chat
        matchId={view.id}
        slot={slot}
        opponent={opponent}
        messages={view.chat}
        refusal={state.chatRefusal}
        onSend={client.chat}
        open={open}
        unread={unread.length}
        onToggle={(isOpen) => {
          setOpen(isOpen);
          setSeen(count);
        }}
      />
    ),
  };
}

const nothing = () => {
  // Someone who watches cannot do anything on the board.
};

function Watching({ client, state, view, play }: Omit<PlayingProps, 'slot'>) {
  const t = useMessages();
  const { connection, time, timeAt, finishedGame } = state;
  return (
    <Table
      game={finishedGame ?? play}
      partial={[]}
      you={null}
      watching
      busy
      onRoll={nothing}
      onMove={nothing}
      onUndo={nothing}
      onConfirm={nothing}
      onNextGame={client.nextGame}
      after={{ label: '', run: nothing }}
      playerName={(player) => {
        const seat = view.players[player];
        return seat && <PlayerName player={seat} />;
      }}
      playerDetails={(player) => (
        <>
          {!view.online[player] && view.status === 'playing' && <small>{t.offline}</small>}
          <Clock player={player} time={time} receivedAt={timeAt} settings={view.clockSettings} />
        </>
      )}
      notice={
        <>
          {connection !== 'open' && <p role="alert">{t.reconnecting}</p>}
          {view.status === 'playing' && (
            <p className="note">
              {t.watching} {view.watchers > 1 && t.watchers(view.watchers)}
            </p>
          )}
        </>
      }
      buttons={null}
    >
      <MatchLinks view={view} />
      {!view.transcript && <p className="note">{t.onlineDice}</p>}
    </Table>
  );
}

function MatchLinks({ view }: Pick<PlayingProps, 'view'>) {
  const t = useMessages();
  const finished = view.status === 'finished';
  return (
    <p className="links">
      {finished && <Link to={replayPath(view.id)}>{t.replayAndAnalysis}</Link>}
      {view.tournamentId && (
        <Link to={tournamentPath(view.tournamentId)}>{t.backToTournament}</Link>
      )}
    </p>
  );
}

function Playing({ client, slot, state, view, play }: PlayingProps) {
  const t = useMessages();
  const { partial, pending, connection, time, timeAt, finishedGame } = state;
  const [resigning, setResigning] = useState(false);
  const rematch = useMutation({
    mutationFn: () => playRematch(view.id),
    onSuccess: (id) => {
      navigate(matchPath(id));
    },
  });

  const { chat, notice } = useChat({ client, slot, state, view });
  const { tournamentId } = view;
  const opponent = other(slot);
  const over = play.phase === 'matchOver';
  const busy =
    pending !== null ||
    connection !== 'open' ||
    (over && view.status !== 'finished') ||
    rematch.isPending;
  const act = (action: ClientAction) => {
    client.act(action);
  };
  const button = (label: string, action: ClientAction) => (
    <button
      type="button"
      aria-disabled={busy}
      onClick={() => {
        if (!busy) act(action);
      }}
    >
      {label}
    </button>
  );
  const change = view.ratingChanges?.[slot];
  const rematchOffered = view.rematch?.by === opponent;

  const yourTurn = !over && play.state.turn === slot;
  useEffect(() => {
    const { title } = document;
    if (yourTurn) document.title = `● ${title}`;
    return () => {
      document.title = title;
    };
  }, [yourTurn]);

  return (
    <>
      <Table
        game={finishedGame ?? play}
        partial={partial}
        you={slot}
        busy={busy && !finishedGame}
        onRoll={client.roll}
        onMove={client.move}
        onUndo={client.undo}
        onConfirm={client.confirm}
        onNextGame={client.nextGame}
        after={
          tournamentId === null
            ? {
                label: rematchOffered ? t.acceptRematch : t.rematch,
                run: () => {
                  rematch.mutate();
                },
              }
            : {
                label: t.backToTournament,
                run: () => {
                  navigate(tournamentPath(tournamentId));
                },
              }
        }
        playerName={(player) => {
          const seat = view.players[player];
          return seat && <PlayerName player={seat} />;
        }}
        playerDetails={(player) => (
          <>
            {player === opponent && !view.online[opponent] && <small>{t.offline}</small>}
            <Clock player={player} time={time} receivedAt={timeAt} settings={view.clockSettings} />
          </>
        )}
        notice={
          <>
            {connection !== 'open' && <p role="alert">{t.reconnecting}</p>}
            {play.resignOffers[slot] && (
              <div className="offer">
                <p>{t.offerWaiting}</p>
                {button(t.withdraw, { type: 'withdrawResign' })}
              </div>
            )}
            {play.resignOffers[opponent] && (
              <div className="offer">
                <p role="alert">{t.offerReceived}</p>
                {button(t.accept, { type: 'answerResign', accept: true })}
                {button(t.decline, { type: 'answerResign', accept: false })}
              </div>
            )}
            {notice}
            {change && <p>{t.newRating(change.after, change.after - change.before)}</p>}
            {rematchOffered && <p role="alert">{t.rematchOffered}</p>}
            {rematch.error && <p role="alert">{describeError(t, errorCode(rematch.error))}</p>}
          </>
        }
        buttons={
          !over && (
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
      >
        {chat}
        {view.watchers > 0 && <p className="note">{t.watchers(view.watchers)}</p>}
        <MatchLinks view={view} />
        {view.transcript ? (
          <section aria-label={t.diceCheck}>
            <OwnDiceCheck view={view} play={play} slot={slot} />
            <p>
              <Link to={verifyPath(view.id)}>{t.diceDetails}</Link>
            </p>
          </section>
        ) : (
          <p className="note">{t.onlineDice}</p>
        )}
      </Table>
      {resigning && !over && (
        <ResignDialog
          play={play}
          you={slot}
          onAct={act}
          onClose={() => {
            setResigning(false);
          }}
        />
      )}
    </>
  );
}

function OwnDiceCheck({ view, play, slot }: Pick<PlayingProps, 'view' | 'play' | 'slot'>) {
  const [rolls] = useState(() => playedRolls(play));
  return view.transcript && <DiceCheck transcript={view.transcript} slot={slot} rolls={rolls} />;
}
