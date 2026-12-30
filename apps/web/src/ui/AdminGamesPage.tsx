import { GAMES_PER_PAGE, type AdminGame, type DeviceGame } from '@opentavli/protocol';
import { applyAction, createPlay, type MatchPlay } from '@opentavli/rules';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { use, useMemo, useState, type ReactNode } from 'react';
import { LocaleContext, useMessages, type Messages } from '../i18n.ts';
import { errorCode, getAdminGames, getDeviceGame } from '../online/api.ts';
import { deviceGamePath, matchPath, replayPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { PlayerName } from './PlayerName.tsx';
import { MatchReplay } from './ReplayPages.tsx';
import { Table } from './Table.tsx';
import {
  describeError,
  describeFormat,
  formatDateTime,
  levelName,
  opponentName,
  statusName,
} from './texts.ts';

const REFRESH_MS = 5000;
/** The moves of the computer take about a second. */
const WATCH_MS = 1500;

/** Shows something to administrators only. The server checks it as well. */
function AdminOnly({ children }: { children: ReactNode }) {
  const t = useMessages();
  const { data: account, error } = useAccount();
  if (error) return <Message error={errorCode(error)} />;
  if (account === undefined) return <p role="status">{t.loading}</p>;
  if (account === null) return <Message error="signIn" />;
  if (!account.admin) return <Message error="notAllowed" />;
  return children;
}

export const AdminGamesPage = () => (
  <AdminOnly>
    <AllGames />
  </AdminOnly>
);

function AllGames() {
  const t = useMessages();
  return (
    <div className="page">
      <h2>{t.allGames}</h2>
      <p>{t.allGamesHint}</p>
      <GameSection live title={t.watchTitle} />
      <GameSection live={false} title={t.allGames} />
      <p>
        <Link to="/admin">{t.admin}</Link>
      </p>
    </div>
  );
}

function GameSection({ live, title }: { live: boolean; title: string }) {
  const t = useMessages();
  const [page, setPage] = useState(1);
  const { data, error } = useQuery({
    queryKey: ['admin', 'games', live, page],
    queryFn: () => getAdminGames(live, page),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / GAMES_PER_PAGE));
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
    <section className="page" aria-label={live ? title : t.gameList}>
      <h3>{live ? title : t.gameList}</h3>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data && <p>{t.gamesCount(data.total)}</p>}
      {data && data.games.length > 0 && (
        <ul className="rows">
          {data.games.map((game) => (
            <GameRow key={game.id} game={game} />
          ))}
        </ul>
      )}
      {(pages > 1 || page > 1) && (
        <div className="buttons">
          {turn(t.previousPage, page - 1)}
          <span className="page-number">{t.pageOf(page, pages)}</span>
          {turn(t.nextPage, page + 1)}
        </div>
      )}
    </section>
  );
}

type Seat = AdminGame['players'][1];
const seatText = (t: Messages, seat: Seat): string =>
  'level' in seat ? t.computer(levelName(t, seat.level)) : opponentName(t, seat);

function GameRow({ game }: { game: AdminGame }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { id, format, startedAt, status, score, winner, online } = game;
  const [first, second] = game.players;
  const versus = t.versus(seatText(t, first), seatText(t, second));
  const link = status === 'playing' ? t.watch : status === 'finished' ? t.replay : t.viewGame;
  const path = !online
    ? deviceGamePath(id)
    : status === 'finished'
      ? replayPath(id)
      : matchPath(id);
  const won = winner === null ? null : seatText(t, game.players[winner]);
  return (
    <li>
      <div>
        <PlayerName player={first} /> –{' '}
        {'level' in second ? seatText(t, second) : <PlayerName player={second} />}
        <small>
          <time dateTime={startedAt}>{formatDateTime(locale, startedAt)}</time> ·{' '}
          {describeFormat(t, format)}
          {online && <> · {online.rated ? t.rated : t.casual}</>}
        </small>
        <small>
          {statusName(t, status)}
          {score && (
            <>
              {' · '}
              {t.score}: <strong>{score.join('–')}</strong>
            </>
          )}
          {status === 'finished' && <> · {won === null ? t.draw : t.wonBy(won)}</>}
        </small>
      </div>
      {(!online || status !== 'unfinished') && (
        <Link to={path} label={`${link}: ${versus}`}>
          {link}
        </Link>
      )}
    </li>
  );
}

/** A game against the computer, live or afterwards. */
export const DeviceGamePage = ({ id }: { id: string }) => (
  <AdminOnly>
    <WatchDeviceGame id={id} />
  </AdminOnly>
);

function WatchDeviceGame({ id }: { id: string }) {
  const t = useMessages();
  const { data, error } = useQuery({
    queryKey: ['admin', 'game', id],
    queryFn: () => getDeviceGame(id),
    // A game that seems to be over can still go on.
    refetchInterval: ({ state }) => (state.data?.status === 'finished' ? false : WATCH_MS),
  });
  if (!data) {
    return error ? <Message error={errorCode(error)} /> : <p role="status">{t.loading}</p>;
  }
  return data.status === 'finished' ? (
    <MatchReplay
      format={data.format}
      config={data.config}
      actions={data.actions}
      names={namesIn(t, data)}
      viewer={0}
    >
      <BackToList />
    </MatchReplay>
  ) : (
    <Watching game={data} lost={error !== null} />
  );
}

const namesIn = (t: Messages, { player, level }: DeviceGame): [ReactNode, ReactNode] => [
  <PlayerName key="player" player={player} />,
  t.computer(levelName(t, level)),
];

const BackToList = () => {
  const t = useMessages();
  return (
    <p>
      <Link to="/admin/games">{t.allGames}</Link>
    </p>
  );
};

const nothing = () => {
  // Someone who watches cannot do anything on the board.
};

function Watching({ game, lost }: { game: DeviceGame; lost: boolean }) {
  const t = useMessages();
  const { format, config, actions } = game;
  const play = useMemo((): MatchPlay | null => {
    try {
      return actions.reduce(applyAction, createPlay(format, config));
    } catch {
      // Played by older rules.
      return null;
    }
  }, [format, config, actions]);
  if (!play) return <Message text={t.noReplay} />;
  const names = namesIn(t, game);
  return (
    <Table
      game={play}
      partial={[]}
      you={null}
      watching
      busy
      onRoll={nothing}
      onMove={nothing}
      onUndo={nothing}
      onConfirm={nothing}
      onNextGame={nothing}
      after={{ label: '', run: nothing }}
      playerName={(player) => names[player]}
      notice={
        <>
          {lost && <p role="alert">{t.reconnecting}</p>}
          <p className="note">{game.status === 'playing' ? t.watching : t.gameIdle}</p>
        </>
      }
      buttons={null}
    >
      <BackToList />
    </Table>
  );
}
