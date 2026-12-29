import { useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import {
  errorCode,
  getLeaderboard,
  getLiveMatches,
  getPlayers,
  getTournaments,
} from '../online/api.ts';
import { playerPath } from '../router.ts';
import { Link } from './Link.tsx';
import { LiveMatches } from './LiveMatches.tsx';
import { describeError, formatDate } from './texts.ts';
import { TournamentList } from './TournamentsPage.tsx';

const SHOWN = 5;

/** What happens here now, and who plays. */
export function CommunityPage() {
  const t = useMessages();
  const locale = use(LocaleContext);
  const live = useQuery({ queryKey: ['live'], queryFn: getLiveMatches });
  const tournaments = useQuery({ queryKey: ['tournaments'], queryFn: getTournaments });
  const best = useQuery({
    queryKey: ['leaderboard', 'tavli'],
    queryFn: () => getLeaderboard('tavli'),
  });
  const newest = { search: '', order: 'joined', page: 1 } as const;
  const players = useQuery({
    queryKey: ['players', newest],
    queryFn: () => getPlayers(newest),
  });
  const error = live.error ?? tournaments.error ?? best.error ?? players.error;
  const open = tournaments.data?.filter(({ status }) => status !== 'finished') ?? [];
  const planned = open.filter(({ status }) => status !== 'cancelled').slice(0, SHOWN);
  return (
    <div className="page">
      <h2>{t.community}</h2>
      <p>{t.communityIntro}</p>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}

      <h3>{t.watchTitle}</h3>
      {live.data?.length === 0 && <p>{t.noLiveMatches}</p>}
      {live.data && live.data.length > 0 && <LiveMatches matches={live.data.slice(0, SHOWN)} />}
      <p className="links">
        <Link to="/watch">{t.watch}</Link>
        <Link to="/lobby">{t.findOpponent}</Link>
      </p>

      {planned.length > 0 && <TournamentList title={t.tournaments} tournaments={planned} />}
      {planned.length === 0 && (
        <>
          <h3>{t.tournaments}</h3>
          {tournaments.data && <p>{t.noTournaments}</p>}
        </>
      )}
      <p className="links">
        <Link to="/tournaments">{t.allTournaments}</Link>
      </p>

      <h3>{t.bestPlayers}</h3>
      {best.data?.leaders.length === 0 && <p>{t.noLeaders}</p>}
      {best.data && best.data.leaders.length > 0 && (
        <ol>
          {best.data.leaders.slice(0, SHOWN).map(({ name, value }) => (
            <li key={name}>
              <Link to={playerPath(name)}>{name}</Link> {value}
            </li>
          ))}
        </ol>
      )}
      <p className="links">
        <Link to="/leaderboard">{t.leaderboard}</Link>
      </p>

      <h3>{t.newPlayers}</h3>
      {players.data && (
        <ul>
          {players.data.players.slice(0, SHOWN).map(({ name, joinedAt }) => (
            <li key={name}>
              <Link to={playerPath(name)}>{name}</Link>{' '}
              <small>{formatDate(locale, joinedAt)}</small>
            </li>
          ))}
        </ul>
      )}
      <p className="links">
        <Link to="/players">{t.allPlayers}</Link>
      </p>
    </div>
  );
}
