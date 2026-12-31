import { clockFor, LOCALES, type MatchInfo } from '@opentavli/protocol';
import { DEFAULT_CONFIG } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { writeInvitation } from '../src/accounts/invitation-mail.ts';

const user = { name: 'Ben', email: 'ben@example.org' };
const links = { match: 'https://x.test/match/abc', account: 'https://x.test/account' };
const match = (change: Partial<MatchInfo> = {}): MatchInfo => {
  const format = { type: 'tavli', target: 5 } as const;
  return {
    id: 'abcdefghijkl',
    status: 'waiting',
    format,
    config: DEFAULT_CONFIG,
    clock: 'classic',
    clockSettings: clockFor('classic', format),
    rated: true,
    lobby: false,
    slot: null,
    players: [null, null],
    tournamentId: null,
    invited: 'Ben',
    ...change,
  };
};

describe.each(LOCALES)('the invitation by email in %s', (locale) => {
  it('names the host, the link and the terms', () => {
    const { to, subject, text } = writeInvitation(locale, user, 'Ada', match(), links);
    expect(to).toBe(user.email);
    expect(subject).toContain('Ada');
    expect(subject).not.toMatch(/[\r\n]/);
    for (const part of ['Ben', 'Ada', links.match, links.account, '5', '15:00', '20', '24']) {
      expect(text).toContain(part);
    }
    // All words were there.
    expect(text).not.toMatch(/undefined|\$\{/);
  });

  it('says when there is no time limit, and which house rules apply', () => {
    const off = {
      allowHitAndRunInHome: false,
      allowBearOffWhilePinnedInHome: false,
      forbidStartQuadrantPrime: false,
      forbidPrimeBeforeFullStack: false,
      afterDraw: 'advance' as const,
    };
    const plain = writeInvitation(locale, user, 'Ada', match({ config: off }), links).text;
    const special = match({
      clock: 'unlimited',
      clockSettings: clockFor('unlimited', { type: 'game', variant: 'portes' }),
      rated: false,
      config: {
        allowHitAndRunInHome: true,
        allowBearOffWhilePinnedInHome: true,
        forbidStartQuadrantPrime: true,
        forbidPrimeBeforeFullStack: true,
        afterDraw: 'replay',
      },
    });
    const { text } = writeInvitation(locale, user, 'Ada', special, links);
    // A heading and five rules.
    expect(text.split('\n')).toHaveLength(plain.split('\n').length + 6);
    expect(text).not.toMatch(/\d:\d\d|undefined/);
  });
});
