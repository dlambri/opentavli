import { verifyTranscript } from '@opentavli/dice';
import type { Transcript } from '@opentavli/protocol';
import { useQuery } from '@tanstack/react-query';
import { useMessages } from '../i18n.ts';
import { errorCode, getMatch, getTranscript } from '../online/api.ts';
import { matchPath } from '../router.ts';
import { DiceCheck } from './DiceCheck.tsx';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';

/** Shows how the dice of a finished match were made, and checks them. */
export function VerifyPage({ id }: { id: string }) {
  const t = useMessages();
  const match = useQuery({ queryKey: ['match', id], queryFn: () => getMatch(id) });
  const transcript = useQuery({ queryKey: ['transcript', id], queryFn: () => getTranscript(id) });
  const error = match.error ?? transcript.error;
  if (error) return <Message error={errorCode(error)} />;
  if (!match.data || !transcript.data) return <p role="status">{t.loading}</p>;
  return (
    <div className="page">
      <h2>{t.diceCheck}</h2>
      <DiceCheck transcript={transcript.data} slot={match.data.slot} rolls={null} />
      <p>{t.verifyIntro}</p>
      <p>{t.verifyLimit}</p>
      <Details transcript={transcript.data} />
      {match.data.slot !== null && (
        <p>
          <Link to={matchPath(id)}>{t.backToMatch}</Link>
        </p>
      )}
    </div>
  );
}

function Details({ transcript }: { transcript: Transcript }) {
  const t = useMessages();
  const { serverSeed, serverHash, clientSeeds, clientHashes, rolls } = transcript;
  const wrong = new Set(
    verifyTranscript(transcript).flatMap((p) => ('position' in p ? [p.position] : [])),
  );
  return (
    <>
      <h3>{t.secrets}</h3>
      <dl>
        <dt>{t.matchId}</dt>
        <dd>{transcript.matchId}</dd>
        <dt>{t.protocolVersion}</dt>
        <dd>{transcript.protocolVersion}</dd>
        {[
          { name: t.server, seed: serverSeed, hash: serverHash },
          { name: t.player(0), seed: clientSeeds[0], hash: clientHashes[0] },
          { name: t.player(1), seed: clientSeeds[1], hash: clientHashes[1] },
        ].map(({ name, seed, hash }) => (
          <div key={name}>
            <dt>
              {name}: {t.secretNumber}
            </dt>
            <dd>
              <code>{seed}</code>
            </dd>
            <dt>
              {name}: {t.hash}
            </dt>
            <dd>
              <code>{hash}</code>
            </dd>
          </div>
        ))}
      </dl>
      <h3>{t.rolls}</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.rollNumber}</th>
            <th scope="col">{t.game}</th>
            <th scope="col">{t.rollType}</th>
            <th scope="col">{t.dice}</th>
            <th scope="col">{t.check}</th>
          </tr>
        </thead>
        <tbody>
          {rolls.map((roll, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{roll.gameNumber}</td>
              <td>{roll.type === 'opening' ? t.openingRoll : t.turnRoll}</td>
              <td>{roll.dice.join(' ')}</td>
              <td>{wrong.has(i) ? `✗ ${t.wrong}` : `✓ ${t.correct}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
