import { APP_NAME, SOURCE_URL } from '@opentavli/protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useGame } from '../game/store.ts';
import { catalogs, LocaleContext, useMessages } from '../i18n.ts';
import { errorCode } from '../online/api.ts';
import { playerPath, useRoute } from '../router.ts';
import { useSettings } from '../settings.ts';
import { useAccount } from './account.ts';
import { AccountPage } from './AccountPage.tsx';
import { BotMatch } from './BotMatch.tsx';
import { ConfirmPage, ForgotPage, ResetPage, SignInPage, SignUpPage } from './SignInPages.tsx';
import { Link } from './Link.tsx';
import { LobbyPage } from './LobbyPage.tsx';
import { PositionPage } from './PositionPage.tsx';
import { ProfilePage } from './ProfilePage.tsx';
import { LocalReplayPage, MatchReplayPage } from './ReplayPages.tsx';
import { LocalMatch } from './LocalMatch.tsx';
import { MatchPage } from './MatchPage.tsx';
import { Message } from './Message.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { Setup } from './Setup.tsx';
import { VerifyPage } from './VerifyPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // An answer with a reason will not change by asking again.
      retry: (failures, error) => errorCode(error) === 'unavailable' && failures < 3,
      refetchOnWindowFocus: false,
    },
  },
});

function Page() {
  const route = useRoute();
  const { game, bot, start } = useGame();
  const t = catalogs[useSettings().locale];
  switch (route.page) {
    case 'home':
      if (!game) return <Setup onStart={start} />;
      return bot ? <BotMatch game={game} level={bot} /> : <LocalMatch game={game} />;
    case 'match':
      return <MatchPage key={route.id} id={route.id} />;
    case 'matchReplay':
      return <MatchReplayPage key={route.id} id={route.id} />;
    case 'replay':
      return <LocalReplayPage />;
    case 'position':
      return <PositionPage />;
    case 'verify':
      return <VerifyPage key={route.id} id={route.id} />;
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

function Navigation() {
  const t = useMessages();
  const { data: account, isPending } = useAccount();
  return (
    <nav>
      <Link to="/lobby">{t.lobby}</Link>
      {account ? (
        <Link to={playerPath(account.name)}>{account.name}</Link>
      ) : (
        !isPending && <Link to="/sign-in">{t.signIn}</Link>
      )}
    </nav>
  );
}

export function App() {
  const { locale, theme, boardTheme, reduceMotion } = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);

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
        <header>
          <h1>
            <Link to="/">{APP_NAME}</Link>
          </h1>
          <Navigation />
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(true);
            }}
          >
            {catalogs[locale].settings}
          </button>
        </header>
        <main>
          <Page />
        </main>
        <footer>
          <a href={SOURCE_URL}>{catalogs[locale].sourceCode}</a>
        </footer>
        {settingsOpen && (
          <SettingsDialog
            onClose={() => {
              setSettingsOpen(false);
            }}
          />
        )}
      </LocaleContext>
    </QueryClientProvider>
  );
}
