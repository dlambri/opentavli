import {
  MAX_TOURNAMENT_AHEAD_MS,
  TOURNAMENT_CLOCKS,
  TOURNAMENT_LENGTHS,
  type Tournament,
} from '@opentavli/protocol';
import type { MatchFormat } from '@opentavli/rules';
import { useMutation, useQuery } from '@tanstack/react-query';
import { use, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { createTournament, errorCode, getTournaments } from '../online/api.ts';
import { navigate, tournamentPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Select } from './Select.tsx';
import { RatedChoice } from './SignInNote.tsx';
import { describeError, describeFormat, formatDateTime } from './texts.ts';

const REFRESH_MS = 10_000;

/** Short matches, so that everyone plays several of them. */
const FORMATS: readonly [MatchFormat, ...MatchFormat[]] = [
  { type: 'game', variant: 'portes' },
  { type: 'game', variant: 'plakoto' },
  { type: 'game', variant: 'fevga' },
  { type: 'variant', variant: 'portes', target: 3 },
  { type: 'variant', variant: 'plakoto', target: 3 },
  { type: 'variant', variant: 'fevga', target: 3 },
  { type: 'tavli', target: 3 },
];

export function TournamentsPage() {
  const t = useMessages();
  const { data: account } = useAccount();
  const { data, error } = useQuery({
    queryKey: ['tournaments'],
    queryFn: getTournaments,
    refetchInterval: REFRESH_MS,
  });
  const now = data?.filter(({ status }) => status === 'running' || status === 'finishing') ?? [];
  const planned = data?.filter(({ status }) => status === 'planned') ?? [];
  const past = data?.filter(({ status }) => status === 'finished').reverse() ?? [];
  return (
    <div className="page">
      <h2>{t.tournaments}</h2>
      <p>{t.tournamentIntro}</p>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.length === 0 && <p>{t.noTournaments}</p>}
      <TournamentList title={t.runningTournaments} tournaments={now} />
      <TournamentList title={t.plannedTournaments} tournaments={planned} />
      <h3>{t.planTournament}</h3>
      {account ? (
        <PlanTournament />
      ) : (
        <p>
          {t.tournamentNeedsAccount} <Link to="/sign-in">{t.signIn}</Link>
        </p>
      )}
      <TournamentList title={t.pastTournaments} tournaments={past} />
    </div>
  );
}

export function TournamentList(props: { title: string; tournaments: readonly Tournament[] }) {
  const { title, tournaments } = props;
  const t = useMessages();
  const locale = use(LocaleContext);
  if (tournaments.length === 0) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul className="rows">
        {tournaments.map((tournament) => {
          const { id, format, clock, rated, startsAt, endsAt, players } = tournament;
          const name = describeFormat(t, format);
          const start = formatDateTime(locale, startsAt);
          const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
          return (
            <li key={id}>
              <div>
                {name}
                <small>
                  {start} · {t.minutes(minutes)}
                </small>
                <small>
                  {t[clock]} · {rated ? t.rated : t.casual} · {t.playersCount(players)}
                </small>
              </div>
              <Link to={tournamentPath(id)} label={`${t.view}: ${name}, ${start}`}>
                {t.view}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** A time in the form that a field for local date and time takes. */
function toLocalField(time: number): string {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const FIRST_START_MS = 10 * 60_000;

function PlanTournament() {
  const t = useMessages();
  const [format, setFormat] = useState('0');
  const [clock, setClock] = useState<(typeof TOURNAMENT_CLOCKS)[number]>('blitz');
  const [minutes, setMinutes] = useState('60');
  const [rated, setRated] = useState(true);
  const [opened] = useState(() => Date.now());
  const [start, setStart] = useState(() => toLocalField(opened + FIRST_START_MS));
  const create = useMutation({
    mutationFn: createTournament,
    onSuccess: ({ id }) => {
      navigate(tournamentPath(id));
    },
  });
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (create.isPending || !start) return;
        create.mutate({
          format: FORMATS[Number(format)] ?? FORMATS[0],
          clock,
          rated,
          startsAt: new Date(start).toISOString(),
          minutes: TOURNAMENT_LENGTHS.find((length) => String(length) === minutes) ?? 60,
        });
      }}
    >
      <Select
        label={t.game}
        value={format}
        options={FORMATS.map((option, i) => [String(i), describeFormat(t, option)] as const)}
        onChange={setFormat}
      />
      <Select
        label={t.clock}
        value={clock}
        options={TOURNAMENT_CLOCKS.map((preset) => [preset, t[preset]] as const)}
        onChange={setClock}
      />
      <label>
        <span>{t.startTime}</span>
        <input
          type="datetime-local"
          required
          min={toLocalField(opened)}
          max={toLocalField(opened + MAX_TOURNAMENT_AHEAD_MS)}
          value={start}
          onChange={({ target }) => {
            setStart(target.value);
          }}
        />
      </label>
      <Select
        label={t.duration}
        value={minutes}
        options={TOURNAMENT_LENGTHS.map((length) => [String(length), t.minutes(length)] as const)}
        onChange={setMinutes}
      />
      <RatedChoice checked={rated} onChange={setRated} />
      {create.error && <p role="alert">{describeError(t, errorCode(create.error))}</p>}
      <div className="buttons">
        <button type="submit" className="primary" aria-disabled={create.isPending}>
          {t.createTournament}
        </button>
      </div>
    </form>
  );
}
