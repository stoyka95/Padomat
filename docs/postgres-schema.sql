-- Schéma úložiště Pádomat pro Postgres (Neon, Supabase i vlastní server).
-- Stejné SQL spustí PostgresNameStore.migrate(); shodu hlídá test packages/store-postgres/test/postgres.test.ts.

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
