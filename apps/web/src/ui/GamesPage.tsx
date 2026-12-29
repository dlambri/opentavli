import { useGame } from '../game/store.ts';
import { useSavedGames } from '../game/saved-games.ts';
import { useMessages } from '../i18n.ts';
import { errorCode } from '../online/api.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { useOwnMatches } from './own-matches.ts';
import { OwnMatchList, SavedGames } from './OwnMatches.tsx';
import { MatchHistory } from './ProfilePage.tsx';
import { describeError, describeFormat, levelName } from './texts.ts';

/** Everything that this person plays or has played. */
export function GamesPage() {
  const t = useMessages();
  const { data: account } = useAccount();
  const { data, error } = useOwnMatches();
  const { saved } = useSavedGames();
  const { game, bot } = useGame();
  const running = game && game.phase !== 'matchOver' ? game : null;
  const nothing = data?.matches.length === 0 && saved.length === 0 && !running;
  return (
    <div className="page">
      <h2>{t.myGames}</h2>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {nothing && <p>{t.noUnfinished}</p>}
      {data && <OwnMatchList matches={data.matches} />}
      {running && (
        <section className="page" aria-labelledby="running">
          <h3 id="running">{t.runningHere}</h3>
          <ul className="rows">
            <li>
              <div>
                {bot ? t.computer(levelName(t, bot)) : t.thisDevice}
                <small>{describeFormat(t, running.format)}</small>
              </div>
              <Link to="/">{t.goOn}</Link>
            </li>
          </ul>
        </section>
      )}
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
