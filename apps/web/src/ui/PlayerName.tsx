import type { Opponent, Rating } from '@opentavli/protocol';
import { useMessages } from '../i18n.ts';
import { playerPath } from '../router.ts';
import { Link } from './Link.tsx';
import { opponentName } from './texts.ts';

export function RatingValue({ rating }: { rating: Rating }) {
  const t = useMessages();
  if (!rating.provisional) return rating.value;
  return (
    <>
      {rating.value}
      <span aria-hidden="true">?</span>
      <span className="visually-hidden"> ({t.provisional})</span>
    </>
  );
}

/** Someone in a match, with a link to the profile and the rating of an account. */
export function PlayerName({ player }: { player: Opponent }) {
  const t = useMessages();
  if (player.name === null) return opponentName(t, player);
  return (
    <>
      <Link to={playerPath(player.name)}>{player.name}</Link>{' '}
      {player.rating && <RatingValue rating={player.rating} />}
    </>
  );
}
