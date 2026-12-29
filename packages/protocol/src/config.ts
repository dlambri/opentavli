/** The product name. Change it here only. */
export const APP_NAME = 'OpenTavli';

/** The license requires every public server to offer its source code. */
export const SOURCE_URL = 'https://github.com/dlambri/tavli';

/** The languages of the app and of its emails. */
export const LOCALES = ['en', 'el', 'de', 'es', 'it', 'ro', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

/** The youngest age, in years, for an account. */
export const MIN_AGE = 15;
