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

/**
 * Minimal SQL executor interface compatible with node-postgres (pg Pool/Client),
 * postgres.js adapters, and serverless Postgres drivers.
 */
export interface PgQueryExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[]; rowCount?: number | null }>;
}

interface PgTokenRow {
  id: string;
  token_norm: string;
  kind: TokenKind;
  gender: Gender;
  forms: Forms | string;
  possessive: PossessiveForms | string | null;
  source: TokenSource;
  confidence: number | string;
  status: TokenStatus;
  llm_provider: string | null;
  llm_model: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export const POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS name_tokens (
  id            TEXT PRIMARY KEY,
  token_norm    TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('first', 'last')),
  gender        TEXT NOT NULL CHECK (gender IN ('m', 'f', 'fm')),
  forms         JSONB NOT NULL,
  possessive    JSONB,
  source        TEXT NOT NULL CHECK (source IN ('seed', 'rules', 'llm', 'manual')),
  confidence    NUMERIC NOT NULL,
  status        TEXT NOT NULL DEFAULT 'auto'
                CHECK (status IN ('auto', 'review', 'verified', 'rejected')),
  llm_provider  TEXT,
  llm_model     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (token_norm, kind, gender)
);

CREATE TABLE IF NOT EXISTS titles (
  abbr        TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('academic', 'military', 'other')),
  before_name BOOLEAN NOT NULL DEFAULT true,
  forms       JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_name_tokens_status ON name_tokens (status, id);

-- Supabase exposes the public schema over its API: without RLS anyone with the anon key could read and
-- write these tables. The table owner (this store) is not affected.
ALTER TABLE name_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE titles ENABLE ROW LEVEL SECURITY;
`;

const KEYS_PER_QUERY = 500;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function rowToToken(row: PgTokenRow): NameToken {
  return {
    id: row.id,
    tokenNorm: row.token_norm,
    kind: row.kind,
    gender: row.gender,
    forms: typeof row.forms === 'string' ? (JSON.parse(row.forms) as Forms) : row.forms,
    possessive:
      row.possessive === null
        ? undefined
        : typeof row.possessive === 'string'
          ? (JSON.parse(row.possessive) as PossessiveForms)
          : row.possessive,
    source: row.source,
    confidence: typeof row.confidence === 'string' ? Number(row.confidence) : row.confidence,
    status: row.status,
    llmProvider: row.llm_provider ?? undefined,
    llmModel: row.llm_model ?? undefined,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

/**
 * PostgreSQL / Supabase NameStore implementation.
 * Uses only web standards + an injected PgQueryExecutor so it works in Node, Deno, and Edge Functions.
 */
export class PostgresNameStore implements NameStore {
  constructor(private readonly db: PgQueryExecutor) {}

  async migrate(): Promise<void> {
    await this.db.query(POSTGRES_SCHEMA_SQL);
  }

  async getTokens(
    keys: TokenKey[],
    opts?: { includeRejected?: boolean },
  ): Promise<Map<string, NameToken>> {
    const result = new Map<string, NameToken>();
    if (keys.length === 0) return result;

    // One round trip per chunk: a batch of names asks for hundreds of keys
    for (let start = 0; start < keys.length; start += KEYS_PER_QUERY) {
      const chunk = keys.slice(start, start + KEYS_PER_QUERY);
      const values = chunk.map((_, i) => `($${i * 3 + 1}, $${i * 3 + 2}, $${i * 3 + 3})`).join(', ');
      const { rows } = await this.db.query<PgTokenRow>(
        `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                llm_provider, llm_model, created_at, updated_at
         FROM name_tokens
         WHERE (token_norm, kind, gender) IN (VALUES ${values})${opts?.includeRejected ? '' : " AND status != 'rejected'"}`,
        chunk.flatMap((k) => [normalizeToken(k.tokenNorm), k.kind, k.gender]),
      );
      for (const row of rows) {
        const token = rowToToken(row);
        result.set(tokenKeyString(token), token);
      }
    }
    return result;
  }

  async putToken(input: NameTokenInput): Promise<void> {
    await this.upsertOne(input);
  }

  private async upsertOne(input: NameTokenInput): Promise<{ added: boolean }> {
    const norm = normalizeToken(input.tokenNorm);
    const now = new Date().toISOString();
    const existing = await this.db.query<{ id: string; status: TokenStatus }>(
      `SELECT id, status FROM name_tokens WHERE token_norm = $1 AND kind = $2 AND gender = $3`,
      [norm, input.kind, input.gender],
    );

    const row = existing.rows[0];
    if (row) {
      if ((row.status === 'verified' || row.status === 'rejected') && input.status !== 'verified') {
        return { added: false };
      }
      await this.db.query(
        `UPDATE name_tokens
         SET forms = $1::jsonb,
             possessive = COALESCE($2::jsonb, possessive),
             source = $3,
             confidence = $4,
             status = COALESCE($5, status),
             llm_provider = COALESCE($6, llm_provider),
             llm_model = COALESCE($7, llm_model),
             updated_at = $8::timestamptz
         WHERE id = $9 AND (status NOT IN ('verified', 'rejected') OR $10 = 'verified')`,
        [
          JSON.stringify(input.forms),
          input.possessive ? JSON.stringify(input.possessive) : null,
          input.source,
          input.confidence,
          input.status ?? null,
          input.llmProvider ?? null,
          input.llmModel ?? null,
          now,
          row.id,
          input.status ?? 'auto',
        ],
      );
      return { added: false };
    }

    const id = input.id ?? createId();
    await this.db.query(
      `INSERT INTO name_tokens
       (id, token_norm, kind, gender, forms, possessive, source, confidence, status,
        llm_provider, llm_model, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, $10, $11, $12::timestamptz, $13::timestamptz)
       ON CONFLICT (token_norm, kind, gender) DO UPDATE
       SET forms = EXCLUDED.forms,
           possessive = COALESCE(EXCLUDED.possessive, name_tokens.possessive),
           source = EXCLUDED.source,
           confidence = EXCLUDED.confidence,
           status = EXCLUDED.status,
           llm_provider = COALESCE(EXCLUDED.llm_provider, name_tokens.llm_provider),
           llm_model = COALESCE(EXCLUDED.llm_model, name_tokens.llm_model),
           updated_at = EXCLUDED.updated_at
       WHERE name_tokens.status NOT IN ('verified', 'rejected') OR EXCLUDED.status = 'verified'`,
      [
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
      ],
    );
    return { added: true };
  }

  async listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]> {
    const limit = opts?.limit ?? 50;
    const { rows } = opts?.after
      ? await this.db.query<PgTokenRow>(
          `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                  llm_provider, llm_model, created_at, updated_at
           FROM name_tokens
           WHERE status = 'review' AND id > $1
           ORDER BY id ASC
           LIMIT $2`,
          [opts.after, limit],
        )
      : await this.db.query<PgTokenRow>(
          `SELECT id, token_norm, kind, gender, forms, possessive, source, confidence, status,
                  llm_provider, llm_model, created_at, updated_at
           FROM name_tokens
           WHERE status = 'review'
           ORDER BY id ASC
           LIMIT $1`,
          [limit],
        );

    return rows.map(rowToToken);
  }

  async setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void> {
    const now = new Date().toISOString();
    const res = forms
      ? await this.db.query(
          `UPDATE name_tokens SET status = $1, forms = $2::jsonb, updated_at = $3::timestamptz WHERE id = $4`,
          [status, JSON.stringify(forms), now, id],
        )
      : await this.db.query(
          `UPDATE name_tokens SET status = $1, updated_at = $2::timestamptz WHERE id = $3`,
          [status, now, id],
        );
    if (res.rowCount === 0) {
      throw new Error(`Token not found: ${id}`);
    }
  }

  async importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;
    for (const tok of tokens) {
      const res = await this.upsertOne(tok);
      if (res.added) added += 1;
      else updated += 1;
    }
    return { added, updated };
  }
}
