import { describe, expect, it } from 'vitest';
import { catalogs, pickLocale } from './i18n.ts';

describe('pickLocale', () => {
  it('uses the first supported browser language', () => {
    expect(pickLocale(['fr-FR', 'el-GR', 'en'])).toBe('el');
  });

  it('falls back to English', () => {
    expect(pickLocale(['fr', 'toString'])).toBe('en');
  });
});

describe('catalogs', () => {
  it('translate every text', () => {
    const { en, el } = catalogs;
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      if (typeof en[key] === 'string') expect(el[key], key).not.toBe(en[key]);
    }
  });
});
