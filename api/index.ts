import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryNameStore, type NameTokenInput } from '@padomat/core';
import { createSupabaseHandler } from '@padomat/edge-supabase';
import { PostgresNameStore, type PgQueryExecutor } from '@padomat/store-postgres';
import pg from 'pg';

// Vercel entry point (Fluid compute, Node.js runtime).
// The function filesystem is read-only/ephemeral, so without a database everything learned at runtime
// is lost on a cold start. The verified seed dictionary is always loaded from the bundle.

const SEED_DIR = join(process.cwd(), 'data', 'names');

/** Loads every seed file in data/names. A missing dictionary is logged, the rules still work without it. */
function loadSeed(): NameTokenInput[] {
  try {
    return readdirSync(SEED_DIR)
      .filter((file) => file.endsWith('.jsonl'))
      .sort()
      .flatMap((file) => readFileSync(join(SEED_DIR, file), 'utf8').split(/\r?\n/))
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => JSON.parse(line) as NameTokenInput);
  } catch (err) {
    console.error('Seed dictionary not loaded:', err instanceof Error ? err.message : 'unknown error');
    return [];
  }
}

/**
 * Persistent storage is optional: connect any Postgres (Neon, Supabase, …) through DATABASE_URL.
 * The schema is created only when PADOMAT_DB_MIGRATE=true, otherwise apply docs/postgres-schema.sql yourself.
 */
function connectPostgres(): PgQueryExecutor | undefined {
  const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!connectionString) return undefined;

  const pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 3_000 });
  // Without a listener an idle connection dropped by the database would crash the process
  pool.on('error', (err) => console.error('Postgres:', err.message));
  const db: PgQueryExecutor = {
    query: async <T>(sql: string, params?: readonly unknown[]) => {
      const res = await pool.query(sql, params as unknown[] | undefined);
      return { rows: res.rows as T[], rowCount: res.rowCount };
    },
  };
  if (process.env.PADOMAT_DB_MIGRATE !== 'true') return db;

  const migrated = new PostgresNameStore(db)
    .migrate()
    .catch((err: unknown) => console.error('Migrace databáze selhala:', err instanceof Error ? err.message : ''));
  return {
    query: async (sql, params) => {
      await migrated;
      return db.query(sql, params);
    },
  };
}

const handler = createSupabaseHandler({
  pg: connectPostgres(),
  seedStore: new MemoryNameStore(loadSeed()),
  playgroundStore: new MemoryNameStore(loadSeed()),
  env: process.env,
});

export default { fetch: (req: Request): Promise<Response> => handler(req) };
