import { useGame } from '../game/store.ts';
import { useSavedGames } from '../game/saved-games.ts';
import { useMessages } from '../i18n.ts';
import { errorCode } from '../online/api.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { useOwnMatches } from './own-matches.ts';
import { OwnMatchList, RunningHere, SavedGames, SentInvitations } from './OwnMatches.tsx';
import { MatchHistory } from './ProfilePage.tsx';
import { describeError } from './texts.ts';

/** Everything that this person plays or has played. */
export function GamesPage() {
  const t = useMessages();
  const { data: account } = useAccount();
  const { data, error } = useOwnMatches();
  const { saved } = useSavedGames();
  const running = useGame(({ game }) => game !== null && game.phase !== 'matchOver');
  const nothing =
    data?.matches.length === 0 && data.sent.length === 0 && saved.length === 0 && !running;
  return (
    <div className="page">
      <h2>{t.myGames}</h2>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {nothing && <p>{t.noUnfinished}</p>}
      <SentInvitations />
      {data && <OwnMatchList matches={data.matches} />}
      <RunningHere />
      <SavedGames />
      <p className="note">{t.savedNote}</p>
      {account && <MatchHistory name={account.name} />}
      {account === null && (
        <p>
          {t.gamesSignIn} <Link to="/sign-in">{t.signIn}</Link>
        </p>
      )}
    </div>
  );
}
