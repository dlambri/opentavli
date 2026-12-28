import { RATING_CATEGORIES, type Leader, type RatingCategory } from '@opentavli/protocol';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '../i18n.ts';
import { errorCode, getLeaderboard } from '../online/api.ts';
import { playerPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Select } from './Select.tsx';
import { describeError } from './texts.ts';

export function LeaderboardPage() {
  const t = useMessages();
  const [category, setCategory] = useState<RatingCategory>('tavli');
  const { data, error } = useQuery({
    queryKey: ['leaderboard', category],
    queryFn: () => getLeaderboard(category),
  });
  return (
    <div className="page">
      <h2>{t.leaderboard}</h2>
      <div className="filters">
        <Select
          label={t.game}
          value={category}
          options={RATING_CATEGORIES.map((option) => [option, t[option]] as const)}
          onChange={setCategory}
        />
      </div>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.leaders.length === 0 && <p>{t.noLeaders}</p>}
      {data && data.leaders.length > 0 && <Leaders leaders={data.leaders} />}
      {data?.own && (
        <>
          <h3>{t.yourPlace}</h3>
          <Leaders leaders={[data.own]} />
        </>
      )}
      <p className="note">{t.leaderboardNote}</p>
    </div>
  );
}

function Leaders({ leaders }: { leaders: readonly Leader[] }) {
  const t = useMessages();
  const { data: account } = useAccount();
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.rank}</th>
          <th scope="col">{t.name}</th>
          <th scope="col">{t.rating}</th>
          <th scope="col">{t.matchesPlayed}</th>
        </tr>
      </thead>
      <tbody>
        {leaders.map(({ rank, name, value, matches }) => (
          <tr key={name} className={account?.name === name ? 'own' : undefined}>
            <td>{rank}</td>
            <th scope="row">
              <Link to={playerPath(name)}>{name}</Link>
            </th>
            <td>{value}</td>
            <td>{matches}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
