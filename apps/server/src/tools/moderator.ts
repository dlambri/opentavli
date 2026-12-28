/**
 * Makes an account a moderator, or takes that away:
 *
 *   pnpm --filter @opentavli/server moderator <name> [off]
 */
import pg from 'pg';
import { loadConfig } from '../config.ts';
import { openDatabase } from '../db/database.ts';
import { AppError } from '../errors.ts';
import { Moderation } from '../moderation/moderation.ts';

const [name, off] = process.argv.slice(2);
if (!name || (off !== undefined && off !== 'off')) {
  console.error('Usage: moderator <name> [off]');
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: loadConfig(process.env).DATABASE_URL });
const moderation = new Moderation({
  db: openDatabase(pool),
  onSuspend: () => Promise.resolve(),
});
try {
  await moderation.appoint(name, off === undefined);
  console.log(`${name} is ${off === undefined ? 'now' : 'no longer'} a moderator.`);
} catch (error) {
  if (!(error instanceof AppError)) throw error;
  console.error(`There is no confirmed account with the name ${name}.`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
