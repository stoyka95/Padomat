import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import {
  normalizeToken,
  tokenKeyString,
  type Forms,
  type Gender,
  type NameStore,
  type NameToken,
  type NameTokenInput,
  type PossessiveForms,
  type TokenKey,
  type TokenKind,
  type TokenSource,
  type TokenStatus,
} from '@padomat/core';

interface SqliteTokenRow {
  id: string;
  token_norm: string;
  kind: TokenKind;
  gender: Gender;
  forms: string;
  possessive: string | null;
  source: TokenSource;
  confidence: number;
  status: TokenStatus;
  llm_provider: string | null;
  llm_model: string | null;
  created_at: string;
  updated_at: string;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS name_tokens (
  id            TEXT PRIMARY KEY,
  token_norm    TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('first', 'last')),
  gender        TEXT NOT NULL CHECK (gender IN ('m', 'f', 'fm')),
  forms         TEXT NOT NULL,
  possessive    TEXT,
  source        TEXT NOT NULL CHECK (source IN ('seed', 'rules', 'llm', 'manual')),
  confidence    REAL NOT NULL,
  status        TEXT NOT NULL DEFAULT 'auto'
                CHECK (status IN ('auto', 'review', 'verified', 'rejected')),
  llm_provider  TEXT,
  llm_model     TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  UNIQUE (token_norm, kind, gender)
);

CREATE TABLE IF NOT EXISTS titles (
  abbr        TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('academic', 'military', 'other')),
  before_name INTEGER NOT NULL DEFAULT 1,
  forms       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_name_tokens_status ON name_tokens (status, id);
`;

function rowToToken(row: SqliteTokenRow): NameToken {
  return {
    id: row.id,
    tokenNorm: row.token_norm,
    kind: row.kind,
    gender: row.gender,
    forms: JSON.parse(row.forms) as Forms,
    possessive: row.possessive ? (JSON.parse(row.possessive) as PossessiveForms) : undefined,
    source: row.source,
    confidence: row.confidence,
    status: row.status,
    llmProvider: row.llm_provider ?? undefined,
    llmModel: row.llm_model ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * SQLite implementation of NameStore using Node 22 built-in node:sqlite.
 */
export class SqliteNameStore implements NameStore {
  private readonly db: DatabaseSync;

  constructor(filename: string = ':memory:') {
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA_SQL);
  }

  async getTokens(
    keys: TokenKey[],
    opts?: { includeRejected?: boolean },
  ): Promise<Map<string, NameToken>> {
    const result = new Map<string, NameToken>();
    if (keys.length === 0) return result;

    const stmt = this.db.prepare(
      `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
              llm_provider, llm_model, created_at, updated_at
       FROM name_tokens
       WHERE token_norm = ? AND kind = ? AND gender = ?${opts?.includeRejected ? '' : " AND status != 'rejected'"}`,
    );

    for (const k of keys) {
      const norm = normalizeToken(k.tokenNorm);
      const row = stmt.get(norm, k.kind, k.gender) as SqliteTokenRow | undefined;
      if (row) {
        result.set(tokenKeyString({ tokenNorm: norm, kind: k.kind, gender: k.gender }), rowToToken(row));
      }
    }
    return result;
  }

  private upsertSync(input: NameTokenInput): { added: boolean } {
    const norm = normalizeToken(input.tokenNorm);
    const now = new Date().toISOString();

    const existing = this.db
      .prepare('SELECT id, status FROM name_tokens WHERE token_norm = ? AND kind = ? AND gender = ?')
      .get(norm, input.kind, input.gender) as { id: string; status: TokenStatus } | undefined;

    if (existing) {
      if ((existing.status === 'verified' || existing.status === 'rejected') && input.status !== 'verified') {
        return { added: false };
      }
      this.db
        .prepare(
          `UPDATE name_tokens
           SET forms = ?, possessive = COALESCE(?, possessive), source = ?, confidence = ?,
               status = COALESCE(?, status), llm_provider = COALESCE(?, llm_provider),
               llm_model = COALESCE(?, llm_model), updated_at = ?
           WHERE id = ?`,
        )
        .run(
          JSON.stringify(input.forms),
          input.possessive ? JSON.stringify(input.possessive) : null,
          input.source,
          input.confidence,
          input.status ?? null,
          input.llmProvider ?? null,
          input.llmModel ?? null,
          now,
          existing.id,
        );
      return { added: false };
    }

    const id = input.id ?? randomUUID();
    this.db
      .prepare(
        `INSERT INTO name_tokens
         (id, token_norm, kind, gender, forms, possessive, source, confidence, status,
          llm_provider, llm_model, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        norm,
        input.kind,
        input.gender,
        JSON.stringify(input.forms),
        input.possessive ? JSON.stringify(input.possessive) : null,
        input.source,
        input.confidence,
        input.status ?? 'auto',
        input.llmProvider ?? null,
        input.llmModel ?? null,
        now,
        now,
      );
    return { added: true };
  }

  async putToken(token: NameTokenInput): Promise<void> {
    this.upsertSync(token);
  }

  async listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]> {
    const limit = opts?.limit ?? 50;
    const rows = opts?.after
      ? (this.db
          .prepare(
            `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                    llm_provider, llm_model, created_at, updated_at
             FROM name_tokens
             WHERE status = 'review' AND id > ?
             ORDER BY id ASC
             LIMIT ?`,
          )
          .all(opts.after, limit) as unknown as SqliteTokenRow[])
      : (this.db
          .prepare(
            `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                    llm_provider, llm_model, created_at, updated_at
             FROM name_tokens
             WHERE status = 'review'
             ORDER BY id ASC
             LIMIT ?`,
          )
          .all(limit) as unknown as SqliteTokenRow[]);

    return rows.map(rowToToken);
  }

  async setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void> {
    const now = new Date().toISOString();
    const res = forms
      ? this.db
          .prepare('UPDATE name_tokens SET status = ?, forms = ?, updated_at = ? WHERE id = ?')
          .run(status, JSON.stringify(forms), now, id)
      : this.db
          .prepare('UPDATE name_tokens SET status = ?, updated_at = ? WHERE id = ?')
          .run(status, now, id);
    if (res.changes === 0) {
      throw new Error(`Token not found: ${id}`);
    }
  }

  async importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;
    this.db.exec('BEGIN');
    try {
      for (const tok of tokens) {
        const res = this.upsertSync(tok);
        if (res.added) added += 1;
        else updated += 1;
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return { added, updated };
  }

  /** Export tokens (optionally filtered by status) for CLI export command. */
  exportTokens(status?: TokenStatus): NameToken[] {
    const rows = status
      ? (this.db
          .prepare(
            `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                    llm_provider, llm_model, created_at, updated_at
             FROM name_tokens WHERE status = ? ORDER BY token_norm ASC`,
          )
          .all(status) as unknown as SqliteTokenRow[])
      : (this.db
          .prepare(
            `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                    llm_provider, llm_model, created_at, updated_at
             FROM name_tokens ORDER BY token_norm ASC`,
          )
          .all() as unknown as SqliteTokenRow[]);
    return rows.map(rowToToken);
  }

  /** Delete auto-cached rule entries (keeps verified, seed, manual, and llm entries). */
  clearAutoRulesCache(): number {
    const res = this.db
      .prepare(`DELETE FROM name_tokens WHERE source = 'rules' AND status IN ('auto', 'review')`)
      .run();
    return Number(res.changes);
  }

  close(): void {
    this.db.close();
  }
}
