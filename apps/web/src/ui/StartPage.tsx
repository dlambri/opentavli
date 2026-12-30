import { CLOCK_PRESETS, clockFor, type ClockPreset } from '@opentavli/protocol';
import { decode, type MatchFormat } from '@opentavli/rules';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../game/store.ts';
import { useMessages, variantName } from '../i18n.ts';
import { loadPuzzles, puzzleOfDay } from '../learn/puzzles.ts';
import {
  errorCode,
  findOpponent,
  getLeaderboard,
  getLiveMatches,
  getLobby,
  getTournaments,
} from '../online/api.ts';
import {
  invitePath,
  matchPath,
  navigate,
  newMatchPath,
  playerPath,
  puzzlePath,
} from '../router.ts';
import { useAccount, useSite } from './account.ts';
import { BoardDrawing } from './BoardDrawing.tsx';
import type { Place } from './geometry.ts';
import { Link } from './Link.tsx';
import { LiveMatches } from './LiveMatches.tsx';
import { OpenMatchList } from './LobbyPage.tsx';
import { NotificationOffer } from './NotificationSettings.tsx';
import { OwnMatchList, RunningHere, SavedGames, SentInvitations } from './OwnMatches.tsx';
import { QUICK_FORMATS } from './quick-formats.ts';
import { RatedChoice } from './SignInNote.tsx';
import { describeClock, describeError, describeFormat } from './texts.ts';
import { TournamentList } from './TournamentsPage.tsx';

const SHOWN = 3;
const LEADERS = 5;
const LOBBY_MS = 5000;
const REFRESH_MS = 30_000;

/** All ways to play, and what happens here now. */
export function StartPage() {
  const t = useMessages();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The button that had the focus went away with the match.
    if (useGame.getState().hasLeft) heading.current?.focus();
  }, []);
  return (
    <div className="start">
      <div className="start-own">
        <RunningHere />
        <SentInvitations />
        <OwnMatchList />
        <SavedGames />
        <NotificationOffer />
      </div>
      <section className="start-play" aria-labelledby="new-match">
        <h2 id="new-match" ref={heading} tabIndex={-1}>
          {t.newMatch}
        </h2>
        <QuickTiles />
        <OpenNow />
      </section>
      <nav className="start-ways" aria-label={t.otherWays}>
        <Link to={newMatchPath('bot')}>{t.bot}</Link>
        <Link to={invitePath('')}>{t.inviteByName}</Link>
        <Link to={newMatchPath('link')}>{t.withFriend}</Link>
        <Link to={newMatchPath('device')}>{t.thisDevice}</Link>
        <Link to={newMatchPath('lobby')}>{t.createOwn}</Link>
      </nav>
      <div className="start-news">
        <p>
          {t.tagline} {t.aboutSite}
        </p>
        <Tournaments />
        <BestPlayers />
      </div>
      <LiveNow />
      <PuzzleOfDay />
    </div>
  );
}

/** One press looks for an opponent. */
function QuickTiles() {
  const t = useMessages();
  const { data: account } = useAccount();
  const { data: site } = useSite();
  const [format, setFormat] = useState<MatchFormat>(QUICK_FORMATS[0]);
  const [wantsRated, setWantsRated] = useState(true);
  const find = useMutation({
    mutationFn: findOpponent,
    onSuccess: ({ id }) => {
      navigate(matchPath(id));
    },
  });
  const pair = (clock: ClockPreset) => {
    if (find.isPending) return;
    // Nobody can win a match without a time limit against someone who stays away.
    find.mutate({ format, clock, rated: wantsRated && !!account && clock !== 'unlimited' });
  };
  if (site?.onlinePlay === false) return <p>{t.onlineClosed}</p>;
  return (
    <>
      <h3>{t.quickPairing}</h3>
      <p>{t.quickHint}</p>
      <fieldset className="games">
        <legend>{t.game}</legend>
        {QUICK_FORMATS.map((option) => (
          <label key={describeFormat(t, option)}>
            <input
              type="radio"
              name="format"
              checked={format === option}
              onChange={() => {
                setFormat(option);
              }}
            />
            <span>{describeFormat(t, option)}</span>
          </label>
        ))}
      </fieldset>
      <div className="tiles">
        {CLOCK_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-disabled={find.isPending}
            onClick={() => {
              pair(preset);
            }}
          >
            <strong>{t[preset]}</strong> <small>{describeClock(t, clockFor(preset, format))}</small>
          </button>
        ))}
        <Link to={newMatchPath('lobby')}>
          <strong>{t.customMatch}</strong>
        </Link>
      </div>
      {find.error && <p role="alert">{describeError(t, errorCode(find.error))}</p>}
      <RatedChoice checked={wantsRated} onChange={setWantsRated} />
    </>
  );
}

/** A part of the page that stays away when there is nothing to show. */
function Panel(props: { id: string; title: string; more?: ReactNode; children: ReactNode }) {
  const { id, title, more, children } = props;
  return (
    <section className={`panel panel-${id}`} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
      {more && <p className="links">{more}</p>}
    </section>
  );
}

function OpenNow() {
  const t = useMessages();
  const { data } = useQuery({
    queryKey: ['lobby'],
    queryFn: getLobby,
    refetchInterval: LOBBY_MS,
  });
  const others = data?.filter(({ own }) => !own) ?? [];
  if (others.length === 0) return null;
  return (
    <Panel id="open" title={t.openMatches} more={<Link to="/lobby">{t.lobby}</Link>}>
      <OpenMatchList matches={others.slice(0, SHOWN)} />
    </Panel>
  );
}

function Tournaments() {
  const t = useMessages();
  const { data } = useQuery({
    queryKey: ['tournaments'],
    queryFn: getTournaments,
    refetchInterval: REFRESH_MS,
  });
  const open = data?.filter(({ status }) => status === 'running' || status === 'planned') ?? [];
  if (open.length === 0) return null;
  // The ones being played come first.
  open.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return (
    <div className="panel">
      <TournamentList title={t.tournaments} tournaments={open.slice(0, SHOWN)} />
      <p className="links">
        <Link to="/tournaments">{t.allTournaments}</Link>
      </p>
    </div>
  );
}

function BestPlayers() {
  const t = useMessages();
  const { data } = useQuery({
    queryKey: ['leaderboard', 'tavli'],
    queryFn: () => getLeaderboard('tavli'),
  });
  if (!data || data.leaders.length === 0) return null;
  return (
    <Panel id="best" title={t.bestPlayers} more={<Link to="/leaderboard">{t.leaderboard}</Link>}>
      <ol>
        {data.leaders.slice(0, LEADERS).map(({ name, value }) => (
          <li key={name}>
            <Link to={playerPath(name)}>{name}</Link> {value}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function LiveNow() {
  const t = useMessages();
  const { data } = useQuery({
    queryKey: ['live'],
    queryFn: getLiveMatches,
    refetchInterval: REFRESH_MS,
  });
  if (!data || data.length === 0) return null;
  return (
    <Panel id="live" title={t.watchTitle} more={<Link to="/watch">{t.watch}</Link>}>
      <LiveMatches matches={data.slice(0, SHOWN)} />
    </Panel>
  );
}

const NOWHERE: ReadonlySet<Place> = new Set();

/** The same position for everyone on a day. It needs no server. */
function PuzzleOfDay() {
  const t = useMessages();
  const { data: puzzles } = useQuery({
    queryKey: ['puzzles'],
    queryFn: loadPuzzles,
    staleTime: Infinity,
  });
  const [now] = useState(() => Date.now());
  const puzzle = puzzles && puzzleOfDay(puzzles, now);
  const state = useMemo(() => (puzzle ? decode(puzzle.position) : null), [puzzle]);
  if (!puzzle || !state) return null;
  const { id, variant, dice } = puzzle;
  return (
    <Panel id="puzzle" title={t.puzzleOfDay} more={<Link to="/puzzles">{t.puzzles}</Link>}>
      <p>
        <Link to={puzzlePath(id)}>
          <span className="picture">
            <BoardDrawing
              state={state}
              viewer={state.turn}
              homeLabel={t.home}
              sources={NOWHERE}
              targets={NOWHERE}
              lastMove={NOWHERE}
              selected={null}
              drag={null}
            />
          </span>
          {variantName(t, variant)}: {t.rolled(state.turn, dice[0], dice[1])}
        </Link>
      </p>
    </Panel>
  );
}
