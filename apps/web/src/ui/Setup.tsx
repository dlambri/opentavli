import { LEVELS, type Level } from '@opentavli/engine';
import { CLOCK_PRESETS, clockFor, RULE_KEYS, type ClockPreset } from '@opentavli/protocol';
import {
  DEFAULT_CONFIG,
  DEFAULT_MATCH_TARGET,
  VARIANTS,
  type MatchFormat,
  type MatchTarget,
  type RuleConfig,
  type Variant,
} from '@opentavli/rules';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useId, useState } from 'react';
import { useMessages, variantName } from '../i18n.ts';
import { createMatch, errorCode, getConnections, getPlayers } from '../online/api.ts';
import { matchPath, navigate, WAYS, type Way } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Field } from './SignInPages.tsx';
import { RatedChoice } from './SignInNote.tsx';
import { describeClock, describeError, levelName } from './texts.ts';

const TARGETS: readonly MatchTarget[] = [3, 5, 7];

interface Props {
  onStart: (f: MatchFormat, config: RuleConfig, bot?: Level) => void;
  /** How to play, until the person chooses something else. */
  way?: Way;
  /** Invites this player instead of asking who plays. When empty, it asks for the name. */
  invitee?: string;
}

export function Setup({ onStart, way = 'device', invitee }: Props) {
  const t = useMessages();
  const isNamed = !!invitee;
  const listId = useId();
  const [kind, setKind] = useState<'tavli' | Variant>('tavli');
  const [length, setLength] = useState<MatchTarget | 1>(DEFAULT_MATCH_TARGET);
  const [where, setWhere] = useState<Way>(invitee === undefined ? way : 'player');
  const [level, setLevel] = useState<Level>(3);
  const [name, setName] = useState(invitee ?? '');
  const online = where !== 'bot' && where !== 'device';
  const { data: account } = useAccount();
  const [wantsRated, setWantsRated] = useState(false);
  const [clock, setClock] = useState<ClockPreset>('rapid');
  const rated = online && wantsRated && !!account && clock !== 'unlimited';
  const [config, setConfig] = useState<RuleConfig>(DEFAULT_CONFIG);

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
      <h2>
        {isNamed ? t.inviteThis(invitee) : invitee === undefined ? t.newMatch : t.invitePlayer}
      </h2>
      <fieldset hidden={isNamed}>
        <legend>{t.where}</legend>
        {WAYS.map((option) => (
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
          <Field
            label={t.inviteName}
            autoComplete="off"
            list={listId}
            value={name}
            onChange={setName}
          />
          <PlayerNames id={listId} start={name.trim()} own={account.name} />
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

/** Suggests the players whom one follows, and then those whose names start like this. */
function PlayerNames({ id, start, own }: { id: string; start: string; own: string }) {
  const search = useDeferredValue(start);
  const query = { search, order: 'name', page: 1 } as const;
  const { data: connections } = useQuery({ queryKey: ['connections'], queryFn: getConnections });
  const { data: found } = useQuery({
    queryKey: ['players', query],
    queryFn: () => getPlayers(query),
    placeholderData: keepPreviousData,
    enabled: /^[0-9A-Za-z_-]{1,20}$/.test(search),
  });
  const names = new Set([
    ...(connections?.following ?? []).map(({ name }) => name),
    ...(search ? (found?.players ?? []) : []).map(({ name }) => name),
  ]);
  names.delete(own);
  return (
    <datalist id={id}>
      {[...names].map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );
}
