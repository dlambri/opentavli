import { LOCALES } from '@opentavli/protocol';
import { z } from 'zod';
import { create } from 'zustand';
import { pickLocale } from './i18n.ts';
import { readStorage, writeStorage } from './storage.ts';

const STORAGE_KEY = 'settings';

export const THEMES = ['auto', 'light', 'dark', 'sand', 'sea', 'olive', 'night'] as const;
export const BOARD_THEMES = ['olive', 'walnut', 'aegean', 'contrast'] as const;

const settingsSchema = z.object({
  locale: z.enum(LOCALES),
  theme: z.enum(THEMES),
  boardTheme: z.enum(BOARD_THEMES),
  sound: z.boolean(),
  reduceMotion: z.boolean(),
  flipped: z.boolean(),
  autoRoll: z.boolean(),
  autoConfirm: z.boolean(),
  /** Hides what opponents write. */
  muteChat: z.boolean(),
  /** Null until someone opens or closes the chat. */
  chatOpen: z.boolean().nullable(),
  /** Someone did not want notifications when the start page offered them. */
  notificationsAsked: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;

function load(): Settings {
  const defaults: Settings = {
    locale: pickLocale(navigator.languages),
    theme: 'auto',
    boardTheme: 'olive',
    sound: true,
    reduceMotion: false,
    flipped: false,
    autoRoll: false,
    autoConfirm: false,
    muteChat: false,
    chatOpen: null,
    notificationsAsked: false,
  };
  try {
    const saved = settingsSchema.partial().parse(JSON.parse(readStorage(STORAGE_KEY) ?? '{}'));
    return settingsSchema.parse({ ...defaults, ...saved });
  } catch {
    return defaults;
  }
}

export const useSettings = create<Settings>()(() => load());

useSettings.subscribe((settings) => {
  writeStorage(STORAGE_KEY, JSON.stringify(settings));
});
