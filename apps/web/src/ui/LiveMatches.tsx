import type { LiveMatchInfo } from '@opentavli/protocol';
import { useQuery } from '@tanstack/react-query';
import { useMessages } from '../i18n.ts';
import { errorCode, getLiveMatches } from '../online/api.ts';
import { matchPath } from '../router.ts';
import { Link } from './Link.tsx';
import { PlayerName } from './PlayerName.tsx';
import { describeError, describeFormat, opponentName } from './texts.ts';

const REFRESH_MS = 5000;

export function WatchPage() {
  const t = useMessages();
  const { data, error } = useQuery({
    queryKey: ['live'],
    queryFn: getLiveMatches,
    refetchInterval: REFRESH_MS,
  });
  return (
    <div className="page">
      <h2>{t.watchTitle}</h2>
      <p>{t.watchNote}</p>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.length === 0 && <p>{t.noLiveMatches}</p>}
      {data && data.length > 0 && <LiveMatches matches={data} />}
    </div>
  );
}

export function LiveMatches({ matches }: { matches: readonly LiveMatchInfo[] }) {
  const t = useMessages();
  return (
    <ul className="rows">
      {matches.map(({ id, format, clock, rated, players: [first, second] }) => (
        <li key={id}>
          <div>
            <PlayerName player={first} /> – <PlayerName player={second} />
            <small>{describeFormat(t, format)}</small>
            <small>
              {t[clock]} · {rated ? t.rated : t.casual}
            </small>
          </div>
          <Link
            to={matchPath(id)}
            label={`${t.watch}: ${t.versus(opponentName(t, first), opponentName(t, second))}`}
          >
            {t.watch}
          </Link>
        </li>
      ))}
    </ul>
  );
}
