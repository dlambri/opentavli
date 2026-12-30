import type { CurrentMatch, Invitation } from '@opentavli/protocol';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { use, useEffect, useMemo, useRef, useState } from 'react';
import { restoreGame } from '../game/saved-game.ts';
import { deleteSaved, useSavedGames } from '../game/saved-games.ts';
import { useGame } from '../game/store.ts';
import { LocaleContext, useMessages } from '../i18n.ts';
import { declineInvitation, errorCode } from '../online/api.ts';
import { matchPath, navigate, PLAY, playerPath, useRoute } from '../router.ts';
import { useSettings } from '../settings.ts';
import { playSound } from '../sound.ts';
import { useAccount } from './account.ts';
import { Dialog } from './Dialog.tsx';
import { Link } from './Link.tsx';
import { OWN_MATCHES, useOwnMatches } from './own-matches.ts';
import { PlayerName } from './PlayerName.tsx';
import {
  describeError,
  describeFormat,
  formatDate,
  formatDateTime,
  levelName,
  opponentName,
} from './texts.ts';

/** A knock for each invitation that arrives while the page is open. */
function useInvitationSound(invitations: readonly Invitation[] | undefined): void {
  const known = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!invitations) return;
    const before = known.current;
    known.current = new Set(invitations.map(({ id }) => id));
    const isNew = before !== null && invitations.some(({ id }) => !before.has(id));
    if (isNew && useSettings.getState().sound) playSound('dice');
  }, [invitations]);
}

/** Invitations by name, on every page except the ones of matches. */
export function InvitationBanner() {
  const t = useMessages();
  const { page } = useRoute();
  const { data: account } = useAccount();
  const shown = !!account && page !== 'match';
  const { data } = useOwnMatches(shown);
  useInvitationSound(data?.invitations);
  const queryClient = useQueryClient();
  const decline = useMutation({
    mutationFn: declineInvitation,
    onSettled: () => queryClient.invalidateQueries({ queryKey: OWN_MATCHES }),
  });
  return (
    // Always there, so that screen readers notice a new invitation.
    <section className="invitations" aria-label={t.invitations} aria-live="polite">
      {shown &&
        data?.invitations.map(({ id, host, format, clock, rated }) => {
          const name = opponentName(t, host);
          return (
            <div className="banner" key={id}>
              <p>
                <strong>{t.invitesYou(name)}</strong>{' '}
                <small>
                  {describeFormat(t, format)} · {t[clock]} · {rated ? t.rated : t.casual}
                </small>
              </p>
              <p className="links">
                <Link to={matchPath(id)} label={`${t.view}: ${t.invitesYou(name)}`}>
                  {t.view}
                </Link>
                <button
                  type="button"
                  aria-label={`${t.decline}: ${t.invitesYou(name)}`}
                  onClick={() => {
                    if (!decline.isPending) decline.mutate(id);
                  }}
                >
                  {t.decline}
                </button>
              </p>
            </div>
          );
        })}
      {shown &&
        data?.sent
          .filter(({ ready }) => ready)
          .map(({ id, name }) => (
            <div className="banner" key={id}>
              <p>
                <strong>{t.guestReady(name)}</strong>
              </p>
              <p className="links">
                <Link to={matchPath(id)} label={`${t.view}: ${t.guestReady(name)}`}>
                  {t.view}
                </Link>
              </p>
            </div>
          ))}
      {decline.error && <p role="alert">{describeError(t, errorCode(decline.error))}</p>}
    </section>
  );
}

/** Online matches that have not ended. Nothing at all if there are none. */
export function OwnMatchList({ matches }: { matches?: readonly CurrentMatch[] }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { data } = useOwnMatches(matches === undefined);
  const shown = matches ?? data?.matches ?? [];
  if (shown.length === 0) return null;
  return (
    <section className="page" aria-labelledby="unfinished">
      <h3 id="unfinished">{t.unfinishedMatches}</h3>
      <ul className="rows">
        {shown.map(({ id, opponent, format, clock, score, paused, yourTurn, ...match }) => (
          <li key={id}>
            <div>
              <PlayerName player={opponent} />{' '}
              {match.opponentOnline && <small className="inline">{t.isHere}</small>}
              <small>
                {describeFormat(t, format)} · {t[clock]}
                {format.type !== 'game' && ` · ${score.join('-')}`}
              </small>
              <small>
                {paused ? t.pausedMatch : yourTurn ? t.yourTurn : t.opponentsTurn}
                {match.keptUntil && ` · ${t.keptUntil(formatDate(locale, match.keptUntil))}`}
              </small>
            </div>
            <Link to={matchPath(id)} label={`${t.goOn}: ${opponentName(t, opponent)}`}>
              {t.goOn}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The match that is being played in this browser. Nothing at all if there is none. */
export function RunningHere() {
  const t = useMessages();
  const { game, bot } = useGame();
  if (!game || game.phase === 'matchOver') return null;
  const name = bot ? t.computer(levelName(t, bot)) : t.thisDevice;
  return (
    <section className="page" aria-labelledby="running">
      <h3 id="running">{t.runningHere}</h3>
      <ul className="rows">
        <li>
          <div>
            {name}
            <small>{describeFormat(t, game.format)}</small>
          </div>
          <Link to={PLAY} label={`${t.goOn}: ${name}`}>
            {t.goOn}
          </Link>
        </li>
      </ul>
    </section>
  );
}

/** Invitations by name that nobody has answered. Nothing at all if there are none. */
export function SentInvitations() {
  const t = useMessages();
  const { data } = useOwnMatches();
  const sent = data?.sent ?? [];
  if (sent.length === 0) return null;
  return (
    <section className="page" aria-labelledby="sent">
      <h3 id="sent">{t.sentInvitations}</h3>
      <ul className="rows">
        {sent.map(({ id, name, format, clock, rated }) => (
          <li key={id}>
            <div>
              <Link to={playerPath(name)}>{name}</Link>
              <small>
                {describeFormat(t, format)} · {t[clock]} · {rated ? t.rated : t.casual}
              </small>
            </div>
            <Link to={matchPath(id)} label={`${t.view}: ${name}`}>
              {t.view}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Matches that this browser has put aside. Nothing at all if there are none. */
export function SavedGames() {
  const t = useMessages();
  const { saved } = useSavedGames();
  const [deleting, setDeleting] = useState<string | null>(null);
  const close = () => {
    setDeleting(null);
  };
  if (saved.length === 0) return null;
  return (
    <section className="page" aria-labelledby="saved">
      <h3 id="saved">{t.savedOnDevice}</h3>
      <ul className="rows">
        {saved.map(({ id, savedAt, text }) => (
          <SavedGame
            key={id}
            savedAt={savedAt}
            text={text}
            onOpen={() => {
              useGame.getState().openSaved(id);
              navigate(PLAY);
            }}
            onDelete={() => {
              setDeleting(id);
            }}
          />
        ))}
      </ul>
      {deleting !== null && (
        <Dialog title={t.deleteSavedQuestion} onClose={close}>
          <div className="buttons">
            <button type="button" onClick={close}>
              {t.cancel}
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                deleteSaved(deleting);
                close();
              }}
            >
              {t.deleteSaved}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function SavedGame(props: {
  savedAt: string;
  text: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { savedAt, text, onOpen, onDelete } = props;
  const t = useMessages();
  const locale = use(LocaleContext);
  const saved = useMemo(() => restoreGame(text), [text]);
  const date = formatDateTime(locale, savedAt);
  const name = !saved
    ? t.savedDamaged
    : saved.bot
      ? t.computer(levelName(t, saved.bot))
      : t.thisDevice;
  return (
    <li>
      <div>
        {name}
        {saved && (
          <small>
            {describeFormat(t, saved.game.format)}
            {saved.game.match &&
              saved.game.format.type !== 'game' &&
              ` · ${saved.game.match.scores.join('-')}`}
          </small>
        )}
        <small>{date}</small>
      </div>
      <span className="buttons">
        {saved && (
          <button type="button" aria-label={`${t.goOn}: ${name}, ${date}`} onClick={onOpen}>
            {t.goOn}
          </button>
        )}
        <button type="button" aria-label={`${t.deleteSaved}: ${name}, ${date}`} onClick={onDelete}>
          {t.deleteSaved}
        </button>
      </span>
    </li>
  );
}
