import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { POSTGRES_SCHEMA_SQL, PostgresNameStore, type PgQueryExecutor } from '@padomat/store-postgres';
import { runNameStoreContractTests } from '@padomat/core/test/store-contract';

/**
 * Lightweight SQLite-backed PgQueryExecutor adapter translating $1..$n and ::jsonb/::timestamptz casts
 * so PostgresNameStore SQL queries pass the full NameStore contract suite without a live Postgres daemon.
 */
function createSqlitePgAdapter(): { pg: PgQueryExecutor; close: () => void } {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE name_tokens (
      id TEXT PRIMARY KEY,
      token_norm TEXT NOT NULL,
      kind TEXT NOT NULL,
      gender TEXT NOT NULL,
      forms TEXT NOT NULL,
      possessive TEXT,
      source TEXT NOT NULL,
      confidence REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'auto',
      llm_provider TEXT,
      llm_model TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (token_norm, kind, gender)
    );
  `);

  const pg: PgQueryExecutor = {
    async query<T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) {
      const translated = sql
        .replace(/::jsonb/g, '')
        .replace(/::timestamptz/g, '')
        .replace(/\$\d+/g, '?');
      const bound = params as SQLInputValue[];
      if (/^\s*SELECT/i.test(translated)) {
        const rows = db.prepare(translated).all(...bound) as unknown as T[];
        return { rows, rowCount: rows.length };
      }
      const res = db.prepare(translated).run(...bound);
      return { rows: [], rowCount: Number(res.changes) };
    },
  };

  return { pg, close: () => db.close() };
}

runNameStoreContractTests('PostgresNameStore', async () => {
  const { pg, close } = createSqlitePgAdapter();
  return {
    store: new PostgresNameStore(pg),
    cleanup: close,
  };
});

it('docs/postgres-schema.sql matches the schema used by migrate()', () => {
  const file = readFileSync(new URL('../../../docs/postgres-schema.sql', import.meta.url), 'utf8');
  expect(file).toContain(POSTGRES_SCHEMA_SQL.trim());
});
