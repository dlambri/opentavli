import {
  PLAYER_ORDERS,
  PLAYERS_PER_PAGE,
  RATING_CATEGORIES,
  type ListedPlayer,
  type PlayerOrder,
} from '@opentavli/protocol';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { use, useDeferredValue, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { errorCode, getConnections, getPlayers, getProfile, setRelation } from '../online/api.ts';
import { invitePath, matchPath, navigate, playerPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { RatingValue } from './PlayerName.tsx';
import { Select } from './Select.tsx';
import { Field } from './SignInPages.tsx';
import { describeError, formatDate } from './texts.ts';

const REFRESH_MS = 15_000;

/** All players, and the ones that someone follows or has blocked. */
export function PlayersPage() {
  const t = useMessages();
  const { data: account } = useAccount();
  const [name, setName] = useState('');
  return (
    <div className="page">
      <h2>{t.players}</h2>
      <FindPlayer name={name} setName={setName} />
      <AllPlayers search={name.trim()} />
      <p className="links">
        <Link to="/leaderboard">{t.leaderboard}</Link>
      </p>
      {account && <Connections />}
    </div>
  );
}

const isName = (text: string) => /^[0-9A-Za-z_-]{0,20}$/.test(text);

/** The accounts whose names start with the search, page by page. */
function AllPlayers({ search }: { search: string }) {
  const t = useMessages();
  const [order, setOrder] = useState<PlayerOrder>('name');
  /** Another search starts again at the first page. */
  const [shown, setShown] = useState({ search, page: 1 });
  const page = shown.search === search ? shown.page : 1;
  const setPage = (to: number) => {
    setShown({ search, page: to });
  };
  const query = { search: useDeferredValue(search), order, page };
  const { data, error } = useQuery({
    queryKey: ['players', query],
    queryFn: () => getPlayers(query),
    placeholderData: keepPreviousData,
    enabled: isName(query.search),
  });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PLAYERS_PER_PAGE));
  const turn = (label: string, to: number) => {
    const disabled = to < 1 || to > pages;
    return (
      <button
        type="button"
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) setPage(to);
        }}
      >
        {label}
      </button>
    );
  };
  return (
    <section className="page" aria-labelledby="all-players">
      <h3 id="all-players">{t.allPlayers}</h3>
      <div className="filters">
        <Select
          label={t.order}
          value={order}
          options={PLAYER_ORDERS.map(
            (option) =>
              [
                option,
                option === 'name'
                  ? t.name
                  : option === 'joined'
                    ? t.newestFirst
                    : `${t.rating}: ${t[option]}`,
              ] as const,
          )}
          onChange={(chosen) => {
            setOrder(chosen);
            setPage(1);
          }}
        />
      </div>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && isName(search) && <p role="status">{t.loading}</p>}
      {data && isName(search) && <p role="status">{t.playersCount(data.total)}</p>}
      {data && isName(search) && data.players.length > 0 && <PlayerTable players={data.players} />}
      {pages > 1 && (
        <div className="buttons">
          {turn(t.previousPage, page - 1)}
          <span className="page-number">{t.pageOf(page, pages)}</span>
          {turn(t.nextPage, page + 1)}
        </div>
      )}
    </section>
  );
}

function PlayerTable({ players }: { players: readonly ListedPlayer[] }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { data: account } = useAccount();
  return (
    // Five columns do not fit on every phone, so the table can be scrolled, also with keys.
    <div className="scroll" role="region" aria-labelledby="all-players" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.name}</th>
            {account && <td />}
            {RATING_CATEGORIES.map((category) => (
              <th scope="col" key={category}>
                {t[category]}
              </th>
            ))}
            <th scope="col">{t.joinedColumn}</th>
          </tr>
        </thead>
        <tbody>
          {players.map(({ name, joinedAt, ratings }) => (
            <tr key={name} className={account?.name === name ? 'own' : undefined}>
              <th scope="row">
                <Link to={playerPath(name)}>{name}</Link>
              </th>
              {account && (
                <td>
                  {account.name !== name && (
                    <Link to={invitePath(name)} label={t.inviteThis(name)}>
                      {t.inviteShort}
                    </Link>
                  )}
                </td>
              )}
              {RATING_CATEGORIES.map((category, i) => {
                const rating = ratings[i];
                return <td key={category}>{rating ? <RatingValue rating={rating} /> : '–'}</td>;
              })}
              <td>{formatDate(locale, joinedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FindPlayer(props: { name: string; setName: (name: string) => void }) {
  const { name, setName } = props;
  const t = useMessages();
  const find = useMutation({
    mutationFn: () => getProfile(name.trim()),
    onSuccess: (profile) => {
      navigate(playerPath(profile.name));
    },
  });
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !find.isPending) find.mutate();
      }}
    >
      <Field label={t.findPlayer} type="text" autoComplete="off" value={name} onChange={setName} />
      {find.error && <p role="alert">{describeError(t, errorCode(find.error))}</p>}
      <div className="buttons">
        <button type="submit" className="primary" aria-disabled={find.isPending}>
          {t.find}
        </button>
      </div>
    </form>
  );
}

function Connections() {
  const t = useMessages();
  const queryClient = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ['connections'],
    queryFn: getConnections,
    refetchInterval: REFRESH_MS,
  });
  const unblock = useMutation({
    mutationFn: (name: string) => setRelation(name, 'block', false),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['connections'] }),
  });
  const problem = error ?? unblock.error;
  return (
    <>
      <h3>{t.following}</h3>
      {problem && <p role="alert">{describeError(t, errorCode(problem))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.following.length === 0 && <p>{t.followNobody}</p>}
      {data && data.following.length > 0 && (
        <ul className="rows">
          {data.following.map(({ name, playing }) => (
            <li key={name}>
              <div>
                <Link to={playerPath(name)}>{name}</Link>
                {playing && <small>{t.playingNow}</small>}
              </div>
              <span className="links">
                {playing && (
                  <Link to={matchPath(playing)} label={`${t.watch}: ${name}`}>
                    {t.watch}
                  </Link>
                )}
                <Link to={invitePath(name)} label={t.inviteThis(name)}>
                  {t.inviteShort}
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3>{t.blockedPlayers}</h3>
      {data?.blocked.length === 0 && <p>{t.blockedNobody}</p>}
      {data && data.blocked.length > 0 && (
        <ul className="rows">
          {data.blocked.map(({ name }) => (
            <li key={name}>
              <Link to={playerPath(name)}>{name}</Link>
              <button
                type="button"
                aria-label={`${t.unblock}: ${name}`}
                onClick={() => {
                  unblock.mutate(name);
                }}
              >
                {t.unblock}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
