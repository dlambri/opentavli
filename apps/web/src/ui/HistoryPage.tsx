import { use } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { loadHistory, SECTIONS, SOURCES } from '../learn/history.ts';
import { Link } from './Link.tsx';

/** Where tavli comes from, with sources. */
export function HistoryPage() {
  const t = useMessages();
  const texts = use(loadHistory(use(LocaleContext)));
  return (
    <div className="page rules">
      <h2>{t.historyTitle}</h2>
      <p>{texts.intro}</p>
      {SECTIONS.map((name) => {
        const { title, text } = texts.sections[name];
        return (
          <section key={name} aria-labelledby={name}>
            <h3 id={name}>{title}</h3>
            {text.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        );
      })}
      <section aria-labelledby="sources">
        <h3 id="sources">{texts.sourcesTitle}</h3>
        <p>{texts.sourcesNote}</p>
        <ul>
          {SOURCES.map(([name, url]) => (
            <li key={url}>
              <a href={url} rel="noreferrer" lang="en">
                {name}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <p className="links">
        <Link to="/rules">{t.rules}</Link>
        <Link to="/learn">{t.learn}</Link>
      </p>
    </div>
  );
}
