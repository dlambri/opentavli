import { MIN_AGE } from '@opentavli/protocol';
import { useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { errorCode, getOperator } from '../online/api.ts';
import { DATA, loadPrivacy, PRIVACY_DATE } from '../privacy.ts';
import { describeError, formatDate } from './texts.ts';

/** Who runs the site. The server knows it, so that it is not in the source code. */
function OperatorAddress() {
  const t = useMessages();
  const { data, error } = useQuery({ queryKey: ['operator'], queryFn: getOperator });
  if (error) return <p role="alert">{describeError(t, errorCode(error))}</p>;
  if (data === undefined) return <p>{t.loading}</p>;
  if (data === null) return <p>{t.noOperator}</p>;
  return (
    <address>
      {data.name}
      <br />
      {data.address}
      <br />
      <a href={`mailto:${data.email}`}>{data.email}</a>
    </address>
  );
}

/** What the site stores about people. Its texts are true for opentavli.org. */
export function PrivacyPage() {
  const t = useMessages();
  const locale = use(LocaleContext);
  const texts = use(loadPrivacy(locale));
  const paragraphs = (list: readonly string[]) => list.map((text) => <p key={text}>{text}</p>);
  return (
    <div className="page rules">
      <h2>{t.privacy}</h2>
      <p>
        <time dateTime={PRIVACY_DATE}>{formatDate(locale, PRIVACY_DATE)}</time>
      </p>
      <p>{texts.who}</p>
      <OperatorAddress />
      <h3>{texts.storeTitle}</h3>
      <p>{texts.storeIntro}</p>
      <dl>
        {DATA.map((name) => {
          const { what, why, howLong } = texts.data[name];
          return (
            <div key={name}>
              <dt>{what}</dt>
              <dd>{why}</dd>
              <dd>
                {texts.howLong} {howLong}
              </dd>
            </div>
          );
        })}
      </dl>
      {paragraphs(texts.store)}
      <p>{texts.age(MIN_AGE)}</p>
      <h3>{texts.othersTitle}</h3>
      <p>{texts.othersIntro}</p>
      <ul>
        {Object.entries(texts.others).map(([name, text]) => (
          <li key={name}>
            <strong>{name}</strong> {text}
          </li>
        ))}
        <li>
          <strong>{texts.browserMaker}</strong> {texts.browserMakerText}
        </li>
      </ul>
      <h3>{texts.browserTitle}</h3>
      {paragraphs(texts.browser)}
      <h3>{texts.rightsTitle}</h3>
      {paragraphs(texts.rights)}
      <h3>{texts.changesTitle}</h3>
      <p>{texts.changes}</p>
    </div>
  );
}
