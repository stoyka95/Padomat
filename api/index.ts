import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryNameStore, type NameTokenInput } from '@padomat/core';
import { createSupabaseHandler } from '@padomat/edge-supabase';

// Vercel entry point (Fluid compute, Node.js runtime).
// The function filesystem is read-only/ephemeral, so the store is in-memory and
// seeded from the verified seed dictionary on cold start. Persistent storage
// (Postgres) can be plugged in later through `pg` in createSupabaseHandler.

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

const seed = loadSeed();
const handler = createSupabaseHandler({
  store: new MemoryNameStore(seed),
  playgroundStore: new MemoryNameStore(seed),
  env: process.env,
});

export default { fetch: (req: Request): Promise<Response> => handler(req) };
