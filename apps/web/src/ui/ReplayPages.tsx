import type { Opponent } from '@opentavli/protocol';
import type { MatchFormat, PlayAction, RuleConfig } from '@opentavli/rules';
import { useQuery } from '@tanstack/react-query';
import { useMemo, type ReactNode } from 'react';
import { replayMatch } from '../game/replay.ts';
import { useGame } from '../game/store.ts';
import { useMessages } from '../i18n.ts';
import { errorCode, getMatch, getRecord } from '../online/api.ts';
import { PLAY, verifyPath } from '../router.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { PlayerName } from './PlayerName.tsx';
import { Replay } from './Replay.tsx';
import { levelName } from './texts.ts';

interface Props {
  format: MatchFormat;
  config: RuleConfig;
  actions: readonly PlayAction[];
  names: readonly [ReactNode, ReactNode];
  viewer: 0 | 1;
  children?: ReactNode;
}

export function MatchReplay({ format, config, actions, names, viewer, children }: Props) {
  const t = useMessages();
  const games = useMemo(() => {
    try {
      return replayMatch(format, config, actions);
    } catch {
      return [];
    }
  }, [format, config, actions]);
  if (games.length === 0) return <Message text={t.noReplay} />;
  return (
    <Replay games={games} names={names} viewer={viewer}>
      {children}
    </Replay>
  );
}

/** The match that was just finished in this browser. */
export function LocalReplayPage() {
  const t = useMessages();
  const { game, bot } = useGame();
  if (game?.phase !== 'matchOver') return <Message text={t.noReplay} />;
  return (
    <MatchReplay
      format={game.format}
      config={game.config}
      actions={game.actions}
      names={[null, bot ? t.computer(levelName(t, bot)) : null]}
      viewer={0}
    >
      <p>
        <Link to={PLAY}>{t.backToMatch}</Link>
      </p>
    </MatchReplay>
  );
}

const seatName = (seat: Opponent | null): ReactNode => seat && <PlayerName player={seat} />;

/** A finished online match. Everyone who has the address can see it. */
export function MatchReplayPage({ id }: { id: string }) {
  const t = useMessages();
  const match = useQuery({ queryKey: ['match', id], queryFn: () => getMatch(id) });
  const record = useQuery({ queryKey: ['record', id], queryFn: () => getRecord(id) });
  const error = match.error ?? record.error;
  if (error) {
    const code = errorCode(error);
    return code === 'notAllowed' ? <Message text={t.noReplay} /> : <Message error={code} />;
  }
  if (!match.data || !record.data) return <p role="status">{t.loading}</p>;
  const { format, config, players, slot } = match.data;
  return (
    <MatchReplay
      format={format}
      config={config}
      actions={record.data.actions}
      names={[seatName(players[0]), seatName(players[1])]}
      viewer={slot ?? 0}
    >
      <p>
        <Link to={verifyPath(id)}>{t.diceCheck}</Link>
      </p>
    </MatchReplay>
  );
}
