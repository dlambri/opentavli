import { APP_NAME, SOURCE_URL } from '@opentavli/protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useGame } from '../game/store.ts';
import { catalogs, LocaleContext } from '../i18n.ts';
import { errorCode } from '../online/api.ts';
import { useRoute } from '../router.ts';
import { useSettings } from '../settings.ts';
import { Link } from './Link.tsx';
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
  const { game, start } = useGame();
  const t = catalogs[useSettings().locale];
  switch (route.page) {
    case 'home':
      return game ? <LocalMatch game={game} /> : <Setup onStart={start} />;
    case 'match':
      return <MatchPage key={route.id} id={route.id} />;
    case 'verify':
      return <VerifyPage key={route.id} id={route.id} />;
    case 'notFound':
      return <Message text={t.notFoundPage} />;
  }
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
