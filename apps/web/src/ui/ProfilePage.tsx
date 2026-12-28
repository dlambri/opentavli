import {
  MATCH_RESULTS,
  RATING_CATEGORIES,
  type HistoryQuery,
  type PastMatch,
  type Profile,
  type RatingCategory,
} from '@opentavli/protocol';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { use, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { errorCode, getHistory, getProfile, getRatingHistory } from '../online/api.ts';
import { replayPath, verifyPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { PlayerName, RatingValue } from './PlayerName.tsx';
import { RatingChart } from './RatingChart.tsx';
import { describeError, describeFormat, formatDate, opponentName } from './texts.ts';

export function ProfilePage({ name }: { name: string }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { data: account } = useAccount();
  const { data, error } = useQuery({
    queryKey: ['player', name],
    queryFn: () => getProfile(name),
  });
  if (error) return <Message error={errorCode(error)} />;
  if (!data) return <p role="status">{t.loading}</p>;
  return (
    <div className="page">
      <h2>{data.name}</h2>
      <p>{t.joined(formatDate(locale, data.joinedAt))}</p>
      {account?.name === data.name && (
        <p className="links">
          <Link to="/account">{t.account}</Link>
        </p>
      )}
      <h3>{t.ratings}</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.game}</th>
            <th scope="col">{t.rating}</th>
            <th scope="col">{t.ratedMatches}</th>
          </tr>
        </thead>
        <tbody>
          {data.ratings.map((rating) => (
            <tr key={rating.category}>
              <th scope="row">{t[rating.category]}</th>
              <td>{rating.matches === 0 ? '–' : <RatingValue rating={rating} />}</td>
              <td>{rating.matches}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Ratings profile={data} />
      <History name={data.name} />
    </div>
  );
}

function Select<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  const { label, value, options, onChange } = props;
  return (
    <label>
      <span>{label}</span>
      <select
        value={value}
        onChange={({ target }) => {
          const chosen = options.find(([option]) => option === target.value);
          if (chosen) onChange(chosen[0]);
        }}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Ratings({ profile }: { profile: Profile }) {
  const t = useMessages();
  const [category, setCategory] = useState<RatingCategory>(
    () => profile.ratings.toSorted((a, b) => b.matches - a.matches)[0]?.category ?? 'tavli',
  );
  const { data, error } = useQuery({
    queryKey: ['player', profile.name, 'ratings', category],
    queryFn: () => getRatingHistory(profile.name, category),
  });
  return (
    <>
      <h3>{t.ratingHistory}</h3>
      <div className="filters">
        <Select
          label={t.game}
          value={category}
          options={RATING_CATEGORIES.map((option) => [option, t[option]] as const)}
          onChange={setCategory}
        />
      </div>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {data &&
        (data.points.length > 1 ? (
          <RatingChart points={data.points} />
        ) : (
          <p>{data.points.length === 1 ? t.chartLater : t.noRatedMatches}</p>
        ))}
    </>
  );
}

function History({ name }: { name: string }) {
  const t = useMessages();
  const [category, setCategory] = useState<RatingCategory | ''>('');
  const [result, setResult] = useState<PastMatch['result'] | ''>('');
  const [rated, setRated] = useState<'true' | 'false' | ''>('');
  const query: HistoryQuery = {
    ...(category && { category }),
    ...(result && { result }),
    ...(rated && { rated }),
  };
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ['player', name, 'matches', query],
    queryFn: ({ pageParam }) =>
      getHistory(name, { ...query, ...(pageParam !== null && { before: pageParam }) }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => (page.more ? (page.matches.at(-1)?.id ?? null) : null),
  });
  const matches = data?.pages.flatMap((page) => page.matches);
  return (
    <>
      <h3>{t.matchHistory}</h3>
      <div className="filters">
        <Select
          label={t.game}
          value={category}
          options={[['', t.all], ...RATING_CATEGORIES.map((c) => [c, t[c]] as const)]}
          onChange={setCategory}
        />
        <Select
          label={t.result}
          value={result}
          options={[['', t.all], ...MATCH_RESULTS.map((r) => [r, t[r]] as const)]}
          onChange={setResult}
        />
        <Select
          label={t.kind}
          value={rated}
          options={[
            ['', t.all],
            ['true', t.rated],
            ['false', t.casual],
          ]}
          onChange={setRated}
        />
      </div>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!matches && !error && <p role="status">{t.loading}</p>}
      {matches?.length === 0 && <p role="status">{t.noMatches}</p>}
      {matches && matches.length > 0 && (
        <ul className="rows">
          {matches.map((match) => (
            <Row key={match.id} match={match} />
          ))}
        </ul>
      )}
      {hasNextPage && (
        <button
          type="button"
          aria-disabled={isFetchingNextPage}
          onClick={() => {
            if (!isFetchingNextPage) void fetchNextPage();
          }}
        >
          {t.showMore}
        </button>
      )}
    </>
  );
}

function Row({ match }: { match: PastMatch }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { result, score, endedBy, opponent, ratingChange } = match;
  const how = { play: '', resignation: ` ${t.byResignation}`, timeout: ` ${t.onTime}` }[endedBy];
  const date = formatDate(locale, match.endedAt);
  return (
    <li>
      <div>
        <strong>{t[result]}</strong> {score.join('-')}
        {how} {t.against} <PlayerName player={opponent} />
        <small>
          {describeFormat(t, match.format)} · {t[match.clock]}
        </small>
        <small>
          {date} ·{' '}
          {ratingChange ? `${t.rated}: ${ratingChange.before} → ${ratingChange.after}` : t.casual}
        </small>
      </div>
      <span className="links">
        <Link
          to={replayPath(match.id)}
          label={`${t.replay}: ${opponentName(t, opponent)}, ${date}`}
        >
          {t.replay}
        </Link>
        <Link
          to={verifyPath(match.id)}
          label={`${t.diceCheck}: ${opponentName(t, opponent)}, ${date}`}
        >
          {t.diceCheck}
        </Link>
      </span>
    </li>
  );
}
