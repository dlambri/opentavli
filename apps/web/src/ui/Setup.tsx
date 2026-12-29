import { LEVELS, type Level } from '@opentavli/engine';
import { CLOCK_PRESETS, clockFor, type ClockPreset } from '@opentavli/protocol';
import {
  DEFAULT_CONFIG,
  DEFAULT_MATCH_TARGET,
  VARIANTS,
  type MatchFormat,
  type MatchTarget,
  type RuleConfig,
  type Variant,
} from '@opentavli/rules';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store.ts';
import { useMessages, variantName } from '../i18n.ts';
import { createMatch, errorCode } from '../online/api.ts';
import { matchPath, navigate } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Field } from './SignInPages.tsx';
import { RatedChoice } from './SignInNote.tsx';
import { describeClock, describeError, levelName, RULE_KEYS } from './texts.ts';

const TARGETS: readonly MatchTarget[] = [3, 5, 7];

interface Props {
  onStart: (f: MatchFormat, config: RuleConfig, bot?: Level) => void;
  /** Invites this player instead of asking who plays. When empty, it asks for the name. */
  invitee?: string;
}

export function Setup({ onStart, invitee }: Props) {
  const t = useMessages();
  const isNamed = !!invitee;
  const [kind, setKind] = useState<'tavli' | Variant>('tavli');
  const [length, setLength] = useState<MatchTarget | 1>(DEFAULT_MATCH_TARGET);
  const [where, setWhere] = useState<'bot' | 'device' | 'player' | 'link' | 'lobby'>(
    invitee === undefined ? 'device' : 'player',
  );
  const [level, setLevel] = useState<Level>(3);
  const [name, setName] = useState(invitee ?? '');
  const online = where !== 'bot' && where !== 'device';
  const { data: account } = useAccount();
  const [wantsRated, setWantsRated] = useState(false);
  const [clock, setClock] = useState<ClockPreset>('rapid');
  const rated = online && wantsRated && !!account && clock !== 'unlimited';
  const [config, setConfig] = useState<RuleConfig>(DEFAULT_CONFIG);

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The button that had the focus went away with the match.
    if (useGame.getState().hasLeft) heading.current?.focus();
  }, []);

  const format = (): MatchFormat => {
    if (kind === 'tavli') {
      return { type: 'tavli', target: length === 1 ? DEFAULT_MATCH_TARGET : length };
    }
    if (length === 1) return { type: 'game', variant: kind };
    return { type: 'variant', variant: kind, target: length };
  };

  const create = useMutation({
    mutationFn: createMatch,
    onSuccess: ({ id }) => {
      navigate(matchPath(id));
    },
  });

  const checkbox = (label: string, checked: boolean, change: Partial<RuleConfig>) => (
    <label className="check" key={label}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => {
          setConfig({ ...config, ...change });
        }}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <form
      className="setup"
      onSubmit={(event) => {
        event.preventDefault();
        if (where === 'bot') onStart(format(), config, level);
        else if (!online) onStart(format(), config);
        else if (!create.isPending) {
          create.mutate({
            format: format(),
            config: rated ? DEFAULT_CONFIG : config,
            clock,
            rated,
            lobby: where === 'lobby',
            ...(where === 'player' && { invite: name.trim() }),
          });
        }
      }}
    >
      {invitee === undefined && <p>{t.tagline}</p>}
      <h2 ref={heading} tabIndex={-1}>
        {isNamed ? t.inviteThis(invitee) : invitee === undefined ? t.newMatch : t.invitePlayer}
      </h2>
      <fieldset hidden={isNamed}>
        <legend>{t.where}</legend>
        {(['bot', 'device', 'player', 'link', 'lobby'] as const).map((option) => (
          <label className="check" key={option}>
            <input
              type="radio"
              name="where"
              checked={where === option}
              onChange={() => {
                setWhere(option);
              }}
            />
            <span>
              {
                {
                  bot: t.bot,
                  device: t.thisDevice,
                  player: t.onlinePlayer,
                  link: t.online,
                  lobby: t.onlineLobby,
                }[option]
              }
            </span>
          </label>
        ))}
      </fieldset>
      {where === 'player' && account === null && (
        <p>
          {t.inviteNeedsAccount} <Link to="/sign-in">{t.signIn}</Link>
        </p>
      )}
      {where === 'player' && !isNamed && account && (
        <div className="form">
          <Field label={t.inviteName} autoComplete="off" value={name} onChange={setName} />
        </div>
      )}
      {where === 'bot' && (
        <fieldset>
          <legend>{t.botLevel}</legend>
          {LEVELS.map((option) => (
            <label className="check" key={option}>
              <input
                type="radio"
                name="level"
                checked={level === option}
                onChange={() => {
                  setLevel(option);
                }}
              />
              <span>{levelName(t, option)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>{t.game}</legend>
        {(['tavli', ...VARIANTS] as const).map((option) => (
          <label className="check" key={option}>
            <input
              type="radio"
              name="kind"
              checked={kind === option}
              onChange={() => {
                setKind(option);
                if (option === 'tavli' && length === 1) setLength(DEFAULT_MATCH_TARGET);
              }}
            />
            <span>{option === 'tavli' ? t.tavliMatch : variantName(t, option)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t.length}</legend>
        {([...(kind === 'tavli' ? [] : [1 as const]), ...TARGETS] as const).map((option) => (
          <label className="check" key={option}>
            <input
              type="radio"
              name="length"
              checked={length === option}
              onChange={() => {
                setLength(option);
              }}
            />
            <span>{option === 1 ? t.singleGame : t.pointsMatch(option)}</span>
          </label>
        ))}
      </fieldset>
      {online && (
        <fieldset>
          <legend>{t.clock}</legend>
          {CLOCK_PRESETS.map((preset) => (
            <label className="check" key={preset}>
              <input
                type="radio"
                name="clock"
                checked={clock === preset}
                onChange={() => {
                  setClock(preset);
                }}
              />
              <span>
                {t[preset]} <small>{describeClock(t, clockFor(preset, format()))}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {online && clock !== 'unlimited' && <RatedChoice checked={rated} onChange={setWantsRated} />}
      <details hidden={rated}>
        <summary>{t.houseRules}</summary>
        {RULE_KEYS.map((key) => checkbox(t[key], config[key], { [key]: !config[key] }))}
        {checkbox(t.replayDraw, config.afterDraw === 'replay', {
          afterDraw: config.afterDraw === 'replay' ? 'advance' : 'replay',
        })}
      </details>
      <button type="submit" className="primary" aria-disabled={create.isPending}>
        {
          {
            bot: t.start,
            device: t.start,
            player: t.sendInvitation,
            link: t.createLink,
            lobby: t.openMatch,
          }[where]
        }
      </button>
      {create.error && <p role="alert">{describeError(t, errorCode(create.error))}</p>}
    </form>
  );
}
