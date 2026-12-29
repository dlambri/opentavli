import type { ClockSettings, ClockView } from '@opentavli/protocol';
import type { Player } from '@opentavli/rules';
import { useEffect, useState } from 'react';
import { useMessages } from '../i18n.ts';
import { formatTime } from './texts.ts';

const LOW_MS = 20_000;

interface Props {
  player: Player;
  time: ClockView;
  /** When `time` was received, by `performance.now()`. */
  receivedAt: number;
  settings: ClockSettings;
}

/** Nothing in a match without a time limit. */
export const Clock = (props: Props) =>
  props.settings.bankMs === null ? null : <RunningClock {...props} />;

/** A player's remaining time. The server decides when it has run out. */
function RunningClock({ player, time, receivedAt, settings }: Props) {
  const t = useMessages();
  const running = time.running === player;
  const [now, setNow] = useState(receivedAt);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setNow(performance.now());
    }, 200);
    return () => {
      clearInterval(timer);
    };
  }, [running]);

  const elapsed = running ? time.elapsedMs + Math.max(0, now - receivedAt) : 0;
  const free = running ? Math.ceil((settings.delayMs - elapsed) / 1000) : 0;
  const bank = time.banks[player] - Math.max(0, elapsed - settings.delayMs);
  const text = formatTime(bank);
  return (
    <>
      {free > 0 && <small>{t.freeSeconds(free)}</small>}
      <span
        role="timer"
        aria-label={t.timeLeft(text)}
        className={bank < LOW_MS ? 'clock low' : 'clock'}
      >
        {text}
      </span>
      {/* Always there, so that screen readers notice the text. */}
      <span aria-live="polite" className="visually-hidden">
        {running && bank < LOW_MS && t.littleTime(player)}
      </span>
    </>
  );
}
