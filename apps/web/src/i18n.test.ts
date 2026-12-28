import { describe, expect, it } from 'vitest';
import { pickLocale } from './i18n.ts';

describe('pickLocale', () => {
  it('prefers a valid saved choice', () => {
    expect(pickLocale('en', ['el-GR'])).toBe('en');
  });

  it('ignores an invalid saved choice', () => {
    expect(pickLocale('toString', ['el-GR'])).toBe('el');
  });

  it('uses the first supported browser language', () => {
    expect(pickLocale(null, ['fr-FR', 'el', 'en'])).toBe('el');
  });

  it('falls back to English', () => {
    expect(pickLocale(null, ['fr'])).toBe('en');
  });
});
