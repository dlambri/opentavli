import { applyTurn, decode, encode, legalTurns, VARIANTS } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { LESSONS } from './lessons.ts';

describe.each(VARIANTS)('the %s lesson', (variant) => {
  const steps = LESSONS[variant];
  it.each(steps.map((step, i) => [i + 1, step] as const))('step %i can be solved', (_, step) => {
    expect(decode(encode(step.state))).toEqual(step.state);
    const { task, texts } = step;
    // A task says something afterwards, and a step to read has nothing to wait for.
    for (const text of Object.values(texts)) expect(text.done !== undefined).toBe(!!task);
    if (!task) return;
    const turns = legalTurns(step.state, task.dice);
    expect(turns[0]?.length).toBeGreaterThan(0);
    const right = turns.filter((turn) => task.goal(applyTurn(step.state, task.dice, turn), turn));
    expect(right.length).toBeGreaterThan(0);
  });
});

it.each(VARIANTS)('names the same points and dice for %s in every language', (variant) => {
  const numbers = (text = ''): string[] => text.match(/\d+/g) ?? [];
  for (const { texts } of LESSONS[variant]) {
    for (const [locale, { title, text, done }] of Object.entries(texts)) {
      // A word can replace a number, as in the Greek name of a double 5, but not change it.
      const strange = [
        ...numbers(text).filter((n) => !numbers(texts.en.text).includes(n)),
        ...numbers(done).filter((n) => !numbers(texts.en.done).includes(n)),
      ];
      expect([locale, title, strange]).toEqual([locale, title, []]);
    }
  }
});

describe('what the texts say', () => {
  const turnsOf = (variant: (typeof VARIANTS)[number], step: number) => {
    const { state, task } = LESSONS[variant][step - 1] ?? {};
    if (!state || !task) throw new Error('No task');
    return legalTurns(state, task.dice);
  };
  const played = (turns: ReturnType<typeof turnsOf>) =>
    turns.map((turn) => turn.map(({ from, to }) => `${from}/${to}`).join(' '));

  it('is true about the dice in Portes', () => {
    // The 4 is closed on the bar, and only the larger of 6 and 5 may be played.
    expect(turnsOf('portes', 5).every((turn) => turn[0]?.from === 25 && turn[0].die === 3)).toBe(
      true,
    );
    expect(played(turnsOf('portes', 6))).toEqual(['22/16']);
    expect(played(turnsOf('portes', 8))).toEqual(['4/0 4/0']);
  });

  it('is true about the first checker and its way in Fevga', () => {
    expect(turnsOf('fevga', 2).map((turn) => turn.at(-1)?.to)).toEqual([14]);
    expect(turnsOf('fevga', 3).every((turn) => turn[0]?.to === 10)).toBe(true);
  });

  it('is true about the pinned checker in Plakoto', () => {
    expect(
      turnsOf('plakoto', 4)
        .flat()
        .some(({ from, to }) => from === 10 || to === 10),
    ).toBe(false);
  });
});
