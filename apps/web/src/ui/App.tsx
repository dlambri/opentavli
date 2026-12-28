import { APP_NAME } from '@opentavli/protocol';
import { useEffect, useState } from 'react';
import { useGame } from '../game/store.ts';
import { catalogs, LocaleContext } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { Match } from './Match.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { Setup } from './Setup.tsx';

export function App() {
  const { locale, theme, boardTheme, reduceMotion } = useSettings();
  const { game, start } = useGame();
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dataset['theme'] = theme;
    root.dataset['board'] = boardTheme;
    root.toggleAttribute('data-reduce-motion', reduceMotion);
  }, [locale, theme, boardTheme, reduceMotion]);

  return (
    <LocaleContext value={locale}>
      <header>
        <h1>{APP_NAME}</h1>
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
          }}
        >
          {catalogs[locale].settings}
        </button>
      </header>
      <main>{game ? <Match game={game} /> : <Setup onStart={start} />}</main>
      {settingsOpen && (
        <SettingsDialog
          onClose={() => {
            setSettingsOpen(false);
          }}
        />
      )}
    </LocaleContext>
  );
}
