import type { MatchInfo } from '@opentavli/protocol';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMessages } from '../i18n.ts';
import { errorCode, getMatch, joinMatch } from '../online/api.ts';
import { useAccount } from './account.ts';
import { Message } from './Message.tsx';
import { OnlineMatch } from './OnlineMatch.tsx';
import { PlayerName } from './PlayerName.tsx';
import { SignInNote } from './SignInNote.tsx';
import { describeClock, describeError, describeFormat, enabledRules } from './texts.ts';

export function MatchPage({ id }: { id: string }) {
  const t = useMessages();
  const { data, error } = useQuery({ queryKey: ['match', id], queryFn: () => getMatch(id) });
  if (error) return <Message error={errorCode(error)} />;
  if (!data) return <p role="status">{t.loading}</p>;
  if (data.slot !== null) return <OnlineMatch id={id} slot={data.slot} />;
  if (data.status === 'cancelled') return <Message error="closed" />;
  if (data.status === 'waiting') return <Invitation match={data} />;
  return <OnlineMatch id={id} slot={null} />;
}

export function MatchTerms({ match }: { match: MatchInfo }) {
  const t = useMessages();
  const rules = enabledRules(t, match.format, match.config);
  return (
    <>
      <ul>
        <li>{describeFormat(t, match.format)}</li>
        <li>{match.rated ? t.rated : t.casual}</li>
        <li>
          {t[match.clock]}: {describeClock(t, match.clockSettings)}
        </li>
      </ul>
      {rules.length > 0 && (
        <>
          <h3>{t.houseRules}</h3>
          <ul>
            {rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Invitation({ match }: { match: MatchInfo }) {
  const t = useMessages();
  const queryClient = useQueryClient();
  const join = useMutation({
    mutationFn: () => joinMatch(match.id),
    onSuccess: (joined) => {
      queryClient.setQueryData(['match', match.id], joined);
    },
  });
  const { data: account } = useAccount();
  const [host] = match.players;
  return (
    <div className="page">
      <h2>{t.invited}</h2>
      {host && (
        <p>
          <PlayerName player={host} />
        </p>
      )}
      <MatchTerms match={match} />
      {match.rated && account === null ? (
        <SignInNote />
      ) : (
        <button
          type="button"
          className="primary"
          aria-disabled={join.isPending}
          onClick={() => {
            if (!join.isPending) join.mutate();
          }}
        >
          {t.join}
        </button>
      )}
      {join.error && <p role="alert">{describeError(t, errorCode(join.error))}</p>}
    </div>
  );
}
