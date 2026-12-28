import type { Standing, Tournament, TournamentPage as Page } from '@opentavli/protocol';
import { useMutation, useQuery } from '@tanstack/react-query';
import { use, useEffect, useRef, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { changeTournament, errorCode, getTournament } from '../online/api.ts';
import { matchPath, navigate, playerPath } from '../router.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { useAccount } from './account.ts';
import { Dialog } from './Dialog.tsx';
import { Link } from './Link.tsx';
import { LiveMatches } from './LiveMatches.tsx';
import { Message } from './Message.tsx';
import { RatingValue } from './PlayerName.tsx';
import { describeError, describeFormat, formatDateTime, formatTime } from './texts.ts';
import { useNow } from './useNow.ts';

/** Asking this often also tells the server that the player is here and wants a match. */
const REFRESH_MS = 2000;

export function TournamentPage({ id }: { id: string }) {
  const t = useMessages();
  const { data, error, refetch } = useQuery({
    queryKey: ['tournament', id],
    queryFn: () => getTournament(id),
    refetchInterval: ({ state }) => {
      const status = state.data?.tournament.status;
      return status === 'finished' || status === 'cancelled' ? false : REFRESH_MS;
    },
    // An old answer could name a match that has ended.
    gcTime: 0,
  });

  const matchId = data?.you?.matchId;
  const waited = useRef(false);
  useEffect(() => {
    if (matchId === undefined) return;
    // Someone who opens this page during a match may want to look around.
    if (matchId !== null && waited.current) {
      if (useSettings.getState().sound) playSound('dice');
      navigate(matchPath(matchId));
    }
    waited.current = matchId === null;
  }, [matchId]);

  if (error && !data) {
    const code = errorCode(error);
    return code === 'notFound' ? <Message text={t.noTournament} /> : <Message error={code} />;
  }
  if (!data) return <p role="status">{t.loading}</p>;
  const { tournament, standings, matches } = data;
  return (
    <div className="page">
      <h2>
        {t.tournament}: {describeFormat(t, tournament.format)}
      </h2>
      <p>
        {t[tournament.clock]} · {tournament.rated ? t.rated : t.casual} ·{' '}
        {t.playersCount(tournament.players)}
        {tournament.createdBy !== null && (
          <>
            {' · '}
            {t.organizedBy}{' '}
            <Link to={playerPath(tournament.createdBy)}>{tournament.createdBy}</Link>
          </>
        )}
      </p>
      <Times tournament={tournament} />
      <Participation page={data} onChange={() => void refetch()} />
      <h3>{t.standings}</h3>
      {standings.length === 0 ? <p>{t.noPlayersYet}</p> : <Standings page={data} />}
      {matches.length > 0 && (
        <>
          <h3>{t.tournamentMatches}</h3>
          <LiveMatches matches={matches} />
        </>
      )}
      <p className="note">{t.tournamentIntro}</p>
    </div>
  );
}

function formatLong(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  if (hours === 0) return formatTime(ms);
  // The minutes and seconds, always with four digits.
  return `${hours}:${formatTime(ms % 3_600_000).padStart(5, '0')}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function Times({ tournament }: { tournament: Tournament }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const now = useNow();
  const { status, startsAt, endsAt } = tournament;
  switch (status) {
    case 'planned': {
      const wait = Date.parse(startsAt) - now;
      return (
        <p>
          {t.startsAt(formatDateTime(locale, startsAt))}
          {wait < DAY_MS && (
            <>
              . <strong>{t.startsIn(formatLong(Math.max(0, wait)))}</strong>
            </>
          )}
        </p>
      );
    }
    case 'running':
      return (
        <p>
          <strong>{t.endsIn(formatLong(Math.max(0, Date.parse(endsAt) - now)))}</strong>
        </p>
      );
    case 'finishing':
      return <p>{t.finishingNote}</p>;
    case 'finished':
      return <p>{t.endedOn(formatDateTime(locale, endsAt))}</p>;
    case 'cancelled':
      return <p>{t.tournamentCancelled}</p>;
  }
}

function Participation({ page, onChange }: { page: Page; onChange: () => void }) {
  const t = useMessages();
  const { data: account } = useAccount();
  const [cancelling, setCancelling] = useState(false);
  const { tournament, you, mayCancel } = page;
  const { id, status } = tournament;
  const change = useMutation({
    mutationFn: (what: 'join' | 'leave' | 'cancel') => changeTournament(id, what),
    onSettled: () => {
      setCancelling(false);
      onChange();
    },
  });
  const button = (label: string, what: 'join' | 'leave', primary = false) => (
    <button
      type="button"
      className={primary ? 'primary' : undefined}
      aria-disabled={change.isPending}
      onClick={() => {
        if (!change.isPending) change.mutate(what);
      }}
    >
      {label}
    </button>
  );
  const open = status === 'planned' || status === 'running';
  const active = you?.standing.active ?? false;
  return (
    <>
      {you?.matchId && (
        <p role="alert">
          <Link to={matchPath(you.matchId)}>{t.goToMatch}</Link>
        </p>
      )}
      {active && !you?.matchId && open && (
        <p role="status">{status === 'planned' ? t.waitForStart : t.waitForOpponent}</p>
      )}
      {open && !account && (
        <p>
          {t.tournamentNeedsAccount} <Link to="/sign-in">{t.signIn}</Link>
        </p>
      )}
      <div className="buttons">
        {open && account && !you && button(t.joinTournament, 'join', true)}
        {open && you && !active && button(t.resumeTournament, 'join', true)}
        {open &&
          active &&
          button(status === 'planned' ? t.leaveTournament : t.pauseTournament, 'leave')}
        {mayCancel && (
          <button
            type="button"
            onClick={() => {
              setCancelling(true);
            }}
          >
            {t.cancelTournament}
          </button>
        )}
      </div>
      {change.error && <p role="alert">{describeError(t, errorCode(change.error))}</p>}
      {cancelling && (
        <Dialog
          title={t.cancelTournament}
          onClose={() => {
            setCancelling(false);
          }}
        >
          <p>{t.cancelTournamentQuestion}</p>
          <div className="buttons">
            <button
              type="button"
              onClick={() => {
                setCancelling(false);
              }}
            >
              {t.close}
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                change.mutate('cancel');
              }}
            >
              {t.cancelTournament}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Standings({ page: { standings, you } }: { page: Page }) {
  const t = useMessages();
  const own = you?.standing;
  const listed = own && standings.some(({ name }) => name === own.name);
  const rows: readonly Standing[] = own && !listed ? [...standings, own] : standings;
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.rank}</th>
          <th scope="col">{t.name}</th>
          <th scope="col">{t.pointsHeading}</th>
          <th scope="col">{t.winsDrawsLosses}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ rank, name, rating, points, wins, draws, losses, active }) => (
          <tr key={name} className={own?.name === name ? 'own' : undefined}>
            <td>{rank}</td>
            <th scope="row">
              <Link to={playerPath(name)}>{name}</Link>{' '}
              <small>
                <RatingValue rating={rating} />
                {!active && ` · ${t.paused}`}
              </small>
            </th>
            <td>{points}</td>
            <td>
              {wins}, {draws}, {losses}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
