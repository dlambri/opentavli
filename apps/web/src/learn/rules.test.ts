import { LOCALES } from '@opentavli/protocol';
import { applyTurn, decode, encode, legalTurns, result, type Turn } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { loadRuleTexts, PARTS, QUESTIONS, RULES, type Example, type Part } from './rules.ts';

const examplesOf = (part: Part): [string, Example | null][] => Object.entries(RULES[part]);

const pictures = PARTS.flatMap(examplesOf).filter(
  (entry): entry is [string, Example] => entry[1] !== null,
);

/** Whether a turn has all these steps, in any order. */
function contains(turn: Turn, steps: Turn): boolean {
  const left = turn.map(({ from, to }) => `${from}/${to}`);
  return steps.every(({ from, to }) => {
    const index = left.indexOf(`${from}/${to}`);
    if (index >= 0) left.splice(index, 1);
    return index >= 0;
  });
}

describe('the pictures of the rules', () => {
  it.each(pictures)('show the truth about %s', (_, example) => {
    const { state, dice, allowed, forbidden } = example;
    expect(decode(encode(state))).toEqual(state);
    if (!dice) {
      expect([allowed, forbidden]).toEqual([undefined, undefined]);
      return;
    }
    const turns = legalTurns(state, dice);
    for (const { die } of [...(allowed ?? []), ...(forbidden ?? [])]) expect(dice).toContain(die);
    if (allowed) expect(turns.some((turn) => contains(turn, allowed))).toBe(true);
    if (forbidden) expect(turns.some((turn) => contains(turn, forbidden))).toBe(false);
  });

  const { shared, portes, plakoto, fevga } = RULES;
  const ends = ({ state, dice }: Example, steps: Turn) =>
    result(applyTurn(state, dice ?? [1, 1], steps));

  it('agree with their texts about the dice', () => {
    const only = ({ state, dice }: Example) =>
      legalTurns(state, dice ?? [1, 1]).map((turn) => turn.map(({ from, to }) => `${from}/${to}`));
    expect(only(shared.dice)).toEqual([['22/16']]);
    expect(only(shared.highest)).toEqual([['4/0', '4/0']]);
    expect(only(portes.bar).every(([first]) => first === '25/22')).toBe(true);
    expect(only(plakoto.pinnedHome)).toEqual([['6/1']]);
    expect(
      only(fevga.first)
        .flat()
        .some((step) => step.startsWith('24/')),
    ).toBe(false);
  });

  it('agree with their texts about the end of a game', () => {
    expect(ends(plakoto.mother, plakoto.mother.allowed)).toMatchObject({ points: 2, winner: 0 });
    expect(result(plakoto.motherWaits.state)).toBeNull();
    expect(result(plakoto.draw.state)).toMatchObject({ type: 'draw' });
    const double = legalTurns(shared.score.state, [2, 1])[0] ?? [];
    expect(result(applyTurn(shared.score.state, [2, 1], double))).toMatchObject({ points: 2 });
  });

  it('agree with their texts about the house rules', () => {
    const possible = (example: Example, steps: Turn, change: object) => {
      const state = { ...example.state, config: { ...example.state.config, ...change } };
      return legalTurns(state, example.dice ?? [1, 1]).some((turn) => contains(turn, steps));
    };
    const { hitAndRun } = portes;
    expect(possible(hitAndRun, hitAndRun.allowed, { allowHitAndRunInHome: false })).toBe(false);
    const { pinnedHome } = plakoto;
    const bearOff = { allowBearOffWhilePinnedInHome: true };
    expect(possible(pinnedHome, pinnedHome.forbidden, bearOff)).toBe(true);
    const { startQuarter, wallBeforeAll } = fevga;
    const quarter = { forbidStartQuadrantPrime: false };
    expect(possible(startQuarter, startQuarter.forbidden, quarter)).toBe(true);
    const wall = { forbidPrimeBeforeFullStack: false };
    expect(possible(wallBeforeAll, wallBeforeAll.forbidden, wall)).toBe(true);
  });
});

describe.each(LOCALES)('the texts of the rules in %s', (locale) => {
  const numbers = (text = ''): string[] => text.match(/\d+/g) ?? [];

  it('describe every picture and answer every question', async () => {
    const { parts, questions } = await loadRuleTexts(locale);
    for (const part of PARTS) {
      const texts = Object.entries(parts[part].rules);
      expect(texts.map(([name, { picture }]) => [name, picture !== undefined])).toEqual(
        examplesOf(part).map(([name, example]) => [name, example !== null]),
      );
    }
    expect(Object.keys(questions)).toEqual([...QUESTIONS]);
  });

  it('name the same points and dice as in English', async () => {
    const [english, texts] = await Promise.all([loadRuleTexts('en'), loadRuleTexts(locale)]);
    const flat = (value: object): string[] =>
      Object.values(value).flatMap((item: string | object) =>
        typeof item === 'string' ? [item] : flat(item),
      );
    const [original, translated] = [flat(english), flat(texts)];
    expect(translated.length).toBe(original.length);
    translated.forEach((text, i) => {
      const strange = numbers(text).filter((n) => !numbers(original[i]).includes(n));
      expect([text, strange]).toEqual([text, []]);
    });
  });
});
