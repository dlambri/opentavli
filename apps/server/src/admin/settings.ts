import type { Operator, Site, SiteSettings } from '@opentavli/protocol';
import type { Database, Transaction } from '../db/database.ts';
import { siteSettings } from '../db/schema.ts';

const DEFAULTS: SiteSettings = {
  signUps: true,
  onlinePlay: true,
  guestPlay: true,
  chatText: true,
  tournaments: true,
  announcement: '',
  operatorName: '',
  operatorAddress: '',
  operatorEmail: '',
};

/**
 * What administrators can change while the server runs. One process owns them, so it keeps a copy
 * and asks the database only at the start.
 */
export class Settings {
  readonly #db: Database;
  readonly #defaults: SiteSettings;
  #current: SiteSettings;

  /** The operator from the environment counts until an administrator enters another one. */
  constructor(db: Database, operator?: Operator) {
    this.#db = db;
    this.#defaults = {
      ...DEFAULTS,
      ...(operator && {
        operatorName: operator.name,
        operatorAddress: operator.address,
        operatorEmail: operator.email,
      }),
    };
    this.#current = this.#defaults;
  }

  get current(): Readonly<SiteSettings> {
    return this.#current;
  }

  async load(): Promise<void> {
    const [row] = await this.#db.select().from(siteSettings);
    this.#current = { ...this.#defaults, ...row?.value };
  }

  /** Stores the settings in a transaction of the caller, who then calls `use`. */
  async save(tx: Transaction, value: SiteSettings): Promise<void> {
    await tx
      .insert(siteSettings)
      .values({ id: 1, value })
      .onConflictDoUpdate({ target: siteSettings.id, set: { value } });
  }

  use(value: SiteSettings): void {
    this.#current = value;
  }

  site(): Site {
    const { signUps, onlinePlay, guestPlay, tournaments, announcement } = this.#current;
    const { operatorName: name, operatorAddress: address, operatorEmail: email } = this.#current;
    const operator = name && address && email ? { name, address, email } : null;
    return { signUps, onlinePlay, guestPlay, tournaments, announcement, operator };
  }
}
