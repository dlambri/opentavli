import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { join } from 'node:path';
import type pg from 'pg';

export type Database = NodePgDatabase;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export const openDatabase = (pool: pg.Pool): Database => drizzle(pool);

export const migrateDatabase = (db: Database): Promise<void> =>
  migrate(db, { migrationsFolder: join(import.meta.dirname, '../../drizzle') });
