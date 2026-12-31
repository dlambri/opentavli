import { APP_NAME, SOURCE_IS_PUBLIC, SOURCE_URL, TEST_HOST } from '@opentavli/protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, use, useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store.ts';
import { LocaleContext, messagesIn, shownLocale, useMessages } from '../i18n.ts';
import { errorCode } from '../online/api.ts';
import { refreshNotifications } from '../notifications.ts';
import { setPageTitle } from '../page-title.ts';
import {
  navigate,
  PLAY,
  playerPath,
  replaceAddress,
  useHash,
  useRoute,
  WAYS,
  type Way,
} from '../router.ts';
import { useSettings } from '../settings.ts';
import { useAccount, useSite, useMailLanguage } from './account.ts';
import { AccountPage } from './AccountPage.tsx';
import { CommunityPage } from './CommunityPage.tsx';
import { GamesPage } from './GamesPage.tsx';
import { InvitationBanner } from './OwnMatches.tsx';
import { BotMatch } from './BotMatch.tsx';
import { ConfirmPage, ForgotPage, ResetPage, SignInPage, SignUpPage } from './SignInPages.tsx';
import { Link } from './Link.tsx';
import { LeaderboardPage } from './LeaderboardPage.tsx';
import { WatchPage } from './LiveMatches.tsx';
import { LobbyPage } from './LobbyPage.tsx';
import { ModerationPage } from './ModerationPage.tsx';
import { PrivacyPage } from './PrivacyPage.tsx';
import { PlayersPage } from './PlayersPage.tsx';
import { PositionPage } from './PositionPage.tsx';
import { ProfilePage } from './ProfilePage.tsx';
import { LocalReplayPage, MatchReplayPage } from './ReplayPages.tsx';
import { LocalMatch } from './LocalMatch.tsx';
import { MatchPage } from './MatchPage.tsx';
import { Message } from './Message.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { useShell } from './shell.ts';
import { Setup } from './Setup.tsx';
import { StartPage } from './StartPage.tsx';
import { describeEnd, titleOf } from './texts.ts';
import { TournamentPage } from './TournamentPage.tsx';
import { TournamentsPage } from './TournamentsPage.tsx';
import { useOnline } from './useOnline.ts';
import { VerifyPage } from './VerifyPage.tsx';

// Most visits need none of these, so they load on first use.
const EditorPage = lazy(() =>
  import('./EditorPage.tsx').then((module) => ({ default: module.EditorPage })),
);
const AdminGamesPage = lazy(() =>
  import('./AdminGamesPage.tsx').then((module) => ({ default: module.AdminGamesPage })),
);
const DeviceGamePage = lazy(() =>
  import('./AdminGamesPage.tsx').then((module) => ({ default: module.DeviceGamePage })),
);
const AdminPage = lazy(() =>
  import('./AdminPage.tsx').then((module) => ({ default: module.AdminPage })),
);
const HistoryPage = lazy(() =>
  import('./HistoryPage.tsx').then((module) => ({ default: module.HistoryPage })),
);
const ToolsPage = lazy(() =>
  import('./ToolsPage.tsx').then((module) => ({ default: module.ToolsPage })),
);
const OpeningsPage = lazy(() =>
  import('./ToolsPage.tsx').then((module) => ({ default: module.OpeningsPage })),
);
const ImportPage = lazy(() =>
  import('./ToolsPage.tsx').then((module) => ({ default: module.ImportPage })),
);
const LearnPage = lazy(() =>
  import('./LearnPage.tsx').then((module) => ({ default: module.LearnPage })),
);
const LessonPage = lazy(() =>
  import('./LearnPage.tsx').then((module) => ({ default: module.LessonPage })),
);
const PuzzlesPage = lazy(() =>
  import('./PuzzlesPage.tsx').then((module) => ({ default: module.PuzzlesPage })),
);
const RulesPage = lazy(() =>
  import('./RulesPage.tsx').then((module) => ({ default: module.RulesPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // An answer with a reason will not change by asking again.
      retry: (failures, error) =>
        navigator.onLine && errorCode(error) === 'unavailable' && failures < 3,
      refetchOnWindowFocus: false,
      // Without a network, say so at once instead of waiting for it. Then ask again.
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always' },
  },
});

function Page() {
  const route = useRoute();
  const hash = useHash();
  const t = useMessages();
  switch (route.page) {
    case 'home':
      return <StartPage />;
    case 'play':
      return <MatchHere />;
    case 'new':
      return <NewMatch key={hash} way={WAYS.find((way) => way === hash)} />;
    case 'invite':
      return <Invite key={hash} name={hash} />;
    case 'games':
      return <GamesPage />;
    case 'history':
      return <HistoryPage />;
    case 'privacy':
      return <PrivacyPage />;
    case 'tools':
      return <ToolsPage />;
    case 'openings':
      return <OpeningsPage />;
    case 'import':
      return <ImportPage />;
    case 'community':
      return <CommunityPage />;
    case 'match':
      return <MatchPage key={route.id} id={route.id} />;
    case 'matchReplay':
      return <MatchReplayPage key={route.id} id={route.id} />;
    case 'replay':
      return <LocalReplayPage />;
    case 'position':
      return <PositionPage />;
    case 'editor':
      return <EditorPage />;
    case 'learn':
      return <LearnPage />;
    case 'lesson':
      return <LessonPage key={route.variant} variant={route.variant} />;
    case 'puzzles':
      return <PuzzlesPage />;
    case 'rules':
      return <RulesPage />;
    case 'verify':
      return <VerifyPage key={route.id} id={route.id} />;
    case 'watch':
      return <WatchPage />;
    case 'leaderboard':
      return <LeaderboardPage />;
    case 'tournaments':
      return <TournamentsPage />;
    case 'tournament':
      return <TournamentPage key={route.id} id={route.id} />;
    case 'players':
      return <PlayersPage />;
    case 'moderation':
      return <ModerationPage />;
    case 'adminGames':
      return <AdminGamesPage />;
    case 'deviceGame':
      return <DeviceGamePage key={route.id} id={route.id} />;
    case 'admin':
      return <AdminPage />;
    case 'lobby':
      return <LobbyPage />;
    case 'signIn':
      return <SignInPage />;
    case 'signUp':
      return <SignUpPage />;
    case 'confirm':
      return <ConfirmPage />;
    case 'forgot':
      return <ForgotPage />;
    case 'reset':
      return <ResetPage />;
    case 'account':
      return <AccountPage />;
    case 'player':
      return <ProfilePage key={route.name} name={route.name} />;
    case 'notFound':
      return <Message text={t.notFoundPage} />;
  }
}

/** The match that is being played on this device. After leaving it, the start page follows. */
function MatchHere() {
  const { game, bot } = useGame();
  const isPlaying = game !== null;
  useEffect(() => {
    if (!isPlaying) replaceAddress('/');
  }, [isPlaying]);
  if (!game) return null;
  return bot ? <BotMatch game={game} level={bot} /> : <LocalMatch game={game} />;
}

/** The form for a new match, which can begin with a way to play from the address. */
function NewMatch({ way }: { way: Way | undefined }) {
  const start = useStart();
  return start.failed ? <NotSaved /> : <Setup onStart={start.run} {...(way && { way })} />;
}

/** Inviting the player whose name is in the address. */
function Invite({ name }: { name: string }) {
  const start = useStart();
  return start.failed ? <NotSaved /> : <Setup onStart={start.run} invitee={name} />;
}

/** Starts a match on this device. One that is still being played is put aside. */
function useStart() {
  const { start, saveForLater } = useGame();
  const [failed, setFailed] = useState(false);
  const run: typeof start = (...match) => {
    if (!saveForLater()) {
      setFailed(true);
      return;
    }
    start(...match);
    navigate(PLAY);
  };
  return { run, failed };
}

/** The other match is still there, because the browser could not put it aside. */
function NotSaved() {
  const t = useMessages();
  return (
    <div className="page">
      <p role="alert">{t.saveFailed}</p>
      <p>
        <Link to={PLAY}>{t.backToMatch}</Link>
      </p>
    </div>
  );
}

function Navigation() {
  const t = useMessages();
  const { data: account, isPending } = useAccount();
  return (
    <nav aria-label={t.mainMenu}>
      <Link to="/lobby">{t.lobby}</Link>
      {account ? (
        <Link to={playerPath(account.name)} className="own">
          {account.name}
        </Link>
      ) : (
        !isPending && <Link to="/sign-in">{t.signIn}</Link>
      )}
    </nav>
  );
}

/** The pages about other people. Matches leave this out, to have room for the board. */
function Community() {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { page } = useRoute();
  const { data: account } = useAccount();
  const name = account?.name;
  useEffect(() => {
    if (name === undefined) return;
    refreshNotifications(locale).catch(() => {
      // The next visit tries again.
    });
  }, [name, locale]);
  if (BOARD_PAGES.includes(page)) return null;
  return (
    <>
      <nav className="community links" aria-label={t.morePages}>
        <Link to="/">{t.startPage}</Link>
        <Link to="/learn">{t.learn}</Link>
        <Link to="/tools">{t.tools}</Link>
        <Link to="/community">{t.community}</Link>
        <Link to="/players">{t.players}</Link>
        <Link to="/games">{t.myGames}</Link>
        {(account?.moderator || account?.admin) && <Link to="/moderation">{t.moderation}</Link>}
        {account?.admin && <Link to="/admin">{t.admin}</Link>}
      </nav>
      {account?.suspendedUntil && (
        <p className="banner">
          {t.accountSuspended(describeEnd(t, locale, account.suspendedUntil))}
        </p>
      )}
      {account?.mutedUntil && (
        <p className="banner">{t.accountMuted(describeEnd(t, locale, account.mutedUntil))}</p>
      )}
    </>
  );
}

/** What administrators want everyone to know now. */
function Announcement() {
  const { data: site } = useSite();
  if (!site?.announcement) return null;
  return (
    <p className="banner" dir="auto">
      {site.announcement}
    </p>
  );
}

const BOARD_PAGES: readonly string[] = [
  'play',
  'match',
  'matchReplay',
  'deviceGame',
  'replay',
  'position',
  'editor',
  'lesson',
  'puzzles',
];

/** The content of the page. Going to another page names it and moves the focus there. */
function Main() {
  const t = useMessages();
  const route = useRoute();
  const online = useOnline();
  const main = useRef<HTMLElement>(null);
  useMailLanguage();
  const title = titleOf(t, route);
  const shown = useRef(location.pathname);
  useEffect(() => {
    setPageTitle(title);
    if (shown.current === location.pathname) return;
    shown.current = location.pathname;
    // Some pages choose a better place themselves.
    if (!main.current?.contains(document.activeElement)) main.current?.focus();
  });
  return (
    <main ref={main} id="content" tabIndex={-1} aria-label={title ?? t.newMatch}>
      {location.hostname === TEST_HOST && <p className="banner">{t.testSite}</p>}
      <Announcement />
      <InvitationBanner />
      <div aria-live="polite">{!online && <p className="banner">{t.noNetwork}</p>}</div>
      <Suspense fallback={<p role="status">{t.loading}</p>}>
        <Page />
      </Suspense>
    </main>
  );
}

export function App() {
  const { theme, boardTheme, reduceMotion, ...settings } = useSettings();
  const locale = shownLocale(settings.locale);
  const t = messagesIn(locale);
  const { settingsOpen } = useShell();

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dataset['theme'] = theme;
    root.dataset['board'] = boardTheme;
    root.toggleAttribute('data-reduce-motion', reduceMotion);
  }, [locale, theme, boardTheme, reduceMotion]);

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleContext value={locale}>
        <a
          className="skip"
          href="#content"
          onClick={(event) => {
            // The address after # belongs to the pages.
            event.preventDefault();
            document.getElementById('content')?.focus();
          }}
        >
          {t.skipToContent}
        </a>
        <header>
          <h1>
            <Link to="/" label={`${APP_NAME}: ${t.startPage}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="house">
                <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6" />
              </svg>
              {APP_NAME}
            </Link>
          </h1>
          <Navigation />
          <button
            type="button"
            onClick={() => {
              useShell.setState({ settingsOpen: true });
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="sliders">
              <path d="M3 7h7m4 0h7M3 17h3m4 0h11" />
              <circle cx="12" cy="7" r="2" />
              <circle cx="8" cy="17" r="2" />
            </svg>
            <span>{t.settings}</span>
          </button>
        </header>
        <Community />
        <Main />
        <footer>
          <Link to="/privacy">{t.privacy}</Link> ·{' '}
          {SOURCE_IS_PUBLIC ? <a href={SOURCE_URL}>{t.sourceCode}</a> : t.sourceSoon}
        </footer>
        {settingsOpen && (
          <SettingsDialog
            onClose={() => {
              useShell.setState({ settingsOpen: false });
            }}
          />
        )}
      </LocaleContext>
    </QueryClientProvider>
  );
}
