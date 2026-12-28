import {
  DEFAULT_CONFIG,
  DEFAULT_MATCH_TARGET,
  VARIANTS,
  type MatchFormat,
  type MatchTarget,
  type RuleConfig,
  type Variant,
} from '@opentavli/rules';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store.ts';
import { useMessages, variantName } from '../i18n.ts';

const TARGETS: readonly MatchTarget[] = [3, 5, 7];
const RULE_KEYS = [
  'allowHitAndRunInHome',
  'allowBearOffWhilePinnedInHome',
  'forbidStartQuadrantPrime',
  'forbidPrimeBeforeFullStack',
] as const;

export function Setup({ onStart }: { onStart: (f: MatchFormat, config: RuleConfig) => void }) {
  const t = useMessages();
  const [kind, setKind] = useState<'tavli' | Variant>('tavli');
  const [length, setLength] = useState<MatchTarget | 1>(DEFAULT_MATCH_TARGET);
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
        onStart(format(), config);
      }}
    >
      <p>{t.tagline}</p>
      <h2 ref={heading} tabIndex={-1}>
        {t.newMatch}
      </h2>
      <p>{t.setupIntro}</p>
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
      <details>
        <summary>{t.houseRules}</summary>
        {RULE_KEYS.map((key) => checkbox(t[key], config[key], { [key]: !config[key] }))}
        {checkbox(t.replayDraw, config.afterDraw === 'replay', {
          afterDraw: config.afterDraw === 'replay' ? 'advance' : 'replay',
        })}
      </details>
      <button type="submit" className="primary">
        {t.start}
      </button>
    </form>
  );
}
