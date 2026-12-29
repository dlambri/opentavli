import { CLOCK_PRESETS, clockFor, type ClockPreset, type OpenMatch } from '@opentavli/protocol';
import type { MatchFormat } from '@opentavli/rules';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '../i18n.ts';
import { errorCode, findOpponent, getLobby } from '../online/api.ts';
import { matchPath, navigate } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { OwnMatchList } from './OwnMatches.tsx';
import { PlayerName } from './PlayerName.tsx';
import { RatedChoice } from './SignInNote.tsx';
import { describeClock, describeError, describeFormat, opponentName } from './texts.ts';

/** Few choices, so that people who look for an opponent find each other. */
const QUICK_FORMATS: readonly [MatchFormat, ...MatchFormat[]] = [
  { type: 'tavli', target: 5 },
  { type: 'variant', variant: 'portes', target: 3 },
  { type: 'variant', variant: 'plakoto', target: 3 },
  { type: 'variant', variant: 'fevga', target: 3 },
];
const REFRESH_MS = 3000;

export function LobbyPage() {
  const t = useMessages();
  return (
    <div className="page">
      <OwnMatchList />
      <h2>{t.quickPairing}</h2>
      <QuickPairing />
      <h2>{t.openMatches}</h2>
      <OpenMatches />
      <p>
        <Link to="/">{t.createOwn}</Link>
      </p>
    </div>
  );
}

function QuickPairing() {
  const t = useMessages();
  const { data: account } = useAccount();
  const [format, setFormat] = useState<MatchFormat>(QUICK_FORMATS[0]);
  const [clock, setClock] = useState<ClockPreset>('rapid');
  const [wantsRated, setWantsRated] = useState(true);
  const rated = wantsRated && !!account && clock !== 'unlimited';
  const find = useMutation({
    mutationFn: findOpponent,
    onSuccess: ({ id }) => {
      navigate(matchPath(id));
    },
  });
  return (
    <form
      className="setup"
      onSubmit={(event) => {
        event.preventDefault();
        if (!find.isPending) find.mutate({ format, clock, rated });
      }}
    >
      <fieldset>
        <legend>{t.game}</legend>
        {QUICK_FORMATS.map((option) => (
          <label className="check" key={describeFormat(t, option)}>
            <input
              type="radio"
              name="format"
              checked={format === option}
              onChange={() => {
                setFormat(option);
              }}
            />
            <span>{describeFormat(t, option)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t.clock}</legend>
        {CLOCK_PRESETS.map((preset) => (
          <label className="check" key={preset}>
            <input
              type="radio"
              name="clock"
              checked={clock === preset}
              onChange={() => {
                setClock(preset);
              }}
            />
            <span>
              {t[preset]} <small>{describeClock(t, clockFor(preset, format))}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {clock !== 'unlimited' && <RatedChoice checked={rated} onChange={setWantsRated} />}
      <button type="submit" className="primary" aria-disabled={find.isPending}>
        {t.findOpponent}
      </button>
      {find.error && <p role="alert">{describeError(t, errorCode(find.error))}</p>}
    </form>
  );
}

function OpenMatches() {
  const t = useMessages();
  const { data, error } = useQuery({
    queryKey: ['lobby'],
    queryFn: getLobby,
    refetchInterval: REFRESH_MS,
  });
  if (error) return <p role="alert">{describeError(t, errorCode(error))}</p>;
  if (!data) return <p role="status">{t.loading}</p>;
  if (data.length === 0) return <p>{t.noOpenMatches}</p>;
  return (
    <ul className="rows">
      {data.map((match) => (
        <OpenMatchRow key={match.id} match={match} />
      ))}
    </ul>
  );
}

function OpenMatchRow({ match }: { match: OpenMatch }) {
  const t = useMessages();
  const { id, format, clock, rated, standardRules, host, own } = match;
  const details = [
    t[clock],
    rated ? t.rated : t.casual,
    ...(standardRules ? [] : [t.specialRules]),
  ];
  return (
    <li>
      <div>
        {own ? t.yourMatch : <PlayerName player={host} />}
        <small>{describeFormat(t, format)}</small>
        <small>{details.join(' · ')}</small>
      </div>
      <Link to={matchPath(id)} label={`${t.view}: ${own ? t.yourMatch : opponentName(t, host)}`}>
        {t.view}
      </Link>
    </li>
  );
}
