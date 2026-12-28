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
import { matchPath, navigate, replayPath, verifyPath } from '../router.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { Clock } from './Clock.tsx';
import { DiceCheck } from './DiceCheck.tsx';
import { Link } from './Link.tsx';
import { MatchTerms } from './MatchPage.tsx';
import { Message } from './Message.tsx';
import { PlayerName } from './PlayerName.tsx';
import { ResignDialog } from './ResignDialog.tsx';
import { Table } from './Table.tsx';
import { describeError } from './texts.ts';

/** A match against someone else, from the invitation to the dice check. */
export function OnlineMatch({ id, slot }: { id: string; slot: Player }) {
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
        after={{
          label: rematchOffered ? t.acceptRematch : t.rematch,
          run: () => {
            rematch.mutate();
          },
        }}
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
        {over && (
          <p>
            <Link to={replayPath(view.id)}>{t.replayAndAnalysis}</Link>
          </p>
        )}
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
