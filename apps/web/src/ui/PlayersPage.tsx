import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '../i18n.ts';
import { errorCode, getConnections, getProfile, setRelation } from '../online/api.ts';
import { matchPath, navigate, playerPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Field } from './SignInPages.tsx';
import { describeError } from './texts.ts';

const REFRESH_MS = 15_000;

/** Finding players, and the ones that someone follows or has blocked. */
export function PlayersPage() {
  const t = useMessages();
  const { data: account } = useAccount();
  return (
    <div className="page">
      <h2>{t.players}</h2>
      <FindPlayer />
      {account && <Connections />}
    </div>
  );
}

function FindPlayer() {
  const t = useMessages();
  const [name, setName] = useState('');
  const find = useMutation({
    mutationFn: () => getProfile(name.trim()),
    onSuccess: (profile) => {
      navigate(playerPath(profile.name));
    },
  });
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !find.isPending) find.mutate();
      }}
    >
      <Field label={t.findPlayer} type="text" autoComplete="off" value={name} onChange={setName} />
      {find.error && <p role="alert">{describeError(t, errorCode(find.error))}</p>}
      <div className="buttons">
        <button type="submit" className="primary" aria-disabled={find.isPending}>
          {t.find}
        </button>
      </div>
    </form>
  );
}

function Connections() {
  const t = useMessages();
  const queryClient = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ['connections'],
    queryFn: getConnections,
    refetchInterval: REFRESH_MS,
  });
  const unblock = useMutation({
    mutationFn: (name: string) => setRelation(name, 'block', false),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['connections'] }),
  });
  const problem = error ?? unblock.error;
  return (
    <>
      <h3>{t.following}</h3>
      {problem && <p role="alert">{describeError(t, errorCode(problem))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.following.length === 0 && <p>{t.followNobody}</p>}
      {data && data.following.length > 0 && (
        <ul className="rows">
          {data.following.map(({ name, playing }) => (
            <li key={name}>
              <div>
                <Link to={playerPath(name)}>{name}</Link>
                {playing && <small>{t.playingNow}</small>}
              </div>
              {playing && (
                <Link to={matchPath(playing)} label={`${t.watch}: ${name}`}>
                  {t.watch}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      <h3>{t.blockedPlayers}</h3>
      {data?.blocked.length === 0 && <p>{t.blockedNobody}</p>}
      {data && data.blocked.length > 0 && (
        <ul className="rows">
          {data.blocked.map(({ name }) => (
            <li key={name}>
              <Link to={playerPath(name)}>{name}</Link>
              <button
                type="button"
                aria-label={`${t.unblock}: ${name}`}
                onClick={() => {
                  unblock.mutate(name);
                }}
              >
                {t.unblock}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
