import { useState } from 'react';
import { isLocale, loadMessages, localeNames, useMessages, type TextKey } from '../i18n.ts';
import { BOARD_THEMES, THEMES, useSettings, type Settings } from '../settings.ts';
import { Dialog } from './Dialog.tsx';

const themeNames: Record<Settings['theme'], TextKey> = {
  auto: 'themeAuto',
  light: 'themeLight',
  dark: 'themeDark',
  sand: 'themeSand',
  sea: 'themeSea',
  olive: 'themeOlive',
  night: 'themeNight',
};
const boardNames: Record<Settings['boardTheme'], TextKey> = {
  olive: 'boardOlive',
  walnut: 'boardWalnut',
  aegean: 'boardAegean',
  contrast: 'boardContrast',
};

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useMessages();
  const settings = useSettings();
  const set = useSettings.setState;
  const [failed, setFailed] = useState(false);
  return (
    <Dialog title={t.settings} onClose={onClose}>
      <div className="fields">
        <label>
          <span>{t.language}</span>
          <select
            value={settings.locale}
            onChange={({ target }) => {
              const locale = target.value;
              if (!isLocale(locale)) return;
              setFailed(false);
              loadMessages(locale).then(
                () => {
                  set({ locale });
                },
                () => {
                  setFailed(true);
                },
              );
            }}
          >
            {Object.entries(localeNames).map(([locale, name]) => (
              <option key={locale} value={locale} lang={locale}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {failed && <p role="alert">{t.errorUnavailable}</p>}
        <label>
          <span>{t.theme}</span>
          <select
            value={settings.theme}
            onChange={({ target }) => {
              const theme = THEMES.find((name) => name === target.value);
              if (theme) set({ theme });
            }}
          >
            {THEMES.map((theme) => (
              <option key={theme} value={theme}>
                {t[themeNames[theme]]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t.boardTheme}</span>
          <select
            value={settings.boardTheme}
            onChange={({ target }) => {
              const boardTheme = BOARD_THEMES.find((name) => name === target.value);
              if (boardTheme) set({ boardTheme });
            }}
          >
            {BOARD_THEMES.map((theme) => (
              <option key={theme} value={theme}>
                {t[boardNames[theme]]}
              </option>
            ))}
          </select>
        </label>
        {(['autoRoll', 'autoConfirm', 'sound', 'reduceMotion'] as const).map((key) => (
          <label key={key} className="check">
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={({ target }) => {
                set({ [key]: target.checked });
              }}
            />
            <span>{t[key]}</span>
          </label>
        ))}
      </div>
      <div className="buttons">
        <button type="button" className="primary" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </Dialog>
  );
}
