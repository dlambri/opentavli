import { APP_NAME, readinessSchema, type Readiness } from '@opentavli/protocol';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  catalogs,
  isLocale,
  LocaleContext,
  localeNames,
  pickLocale,
  useMessages,
  type Locale,
} from './i18n.ts';

const LOCALE_KEY = 'locale';

async function fetchReadiness(): Promise<Readiness> {
  // A 503 also carries a valid readiness body.
  const response = await fetch('/api/health/ready');
  return readinessSchema.parse(await response.json());
}

function ServerStatus() {
  const t = useMessages();
  const { data, isPending } = useQuery({
    queryKey: ['readiness'],
    queryFn: fetchReadiness,
    refetchInterval: 10_000,
    retry: false,
  });
  const message = data ? t[data.status] : isPending ? t.checking : t.unreachable;
  return (
    <section aria-labelledby="server-status">
      <h2 id="server-status">{t.serverStatus}</h2>
      <p role="status">{message}</p>
    </section>
  );
}

function LanguagePicker({ onChange, value }: { value: Locale; onChange: (l: Locale) => void }) {
  const t = useMessages();
  return (
    <label>
      {t.language}{' '}
      <select
        value={value}
        onChange={(event) => {
          if (isLocale(event.target.value)) onChange(event.target.value);
        }}
      >
        {Object.entries(localeNames).map(([locale, name]) => (
          <option key={locale} value={locale} lang={locale}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function App() {
  const [locale, setLocale] = useState(() =>
    pickLocale(localStorage.getItem(LOCALE_KEY), navigator.languages),
  );
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext value={locale}>
      <header>
        <h1>{APP_NAME}</h1>
        <LanguagePicker
          value={locale}
          onChange={(next) => {
            localStorage.setItem(LOCALE_KEY, next);
            setLocale(next);
          }}
        />
      </header>
      <main>
        <p>{catalogs[locale].tagline}</p>
        <ServerStatus />
      </main>
    </LocaleContext>
  );
}
