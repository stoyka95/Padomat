import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryNameStore, type NameTokenInput } from '@padomat/core';
import { createSupabaseHandler } from '@padomat/edge-supabase';

// Vercel entry point (Fluid compute, Node.js runtime).
// The function filesystem is read-only/ephemeral, so the store is in-memory and
// seeded from the verified seed dictionary on cold start. Persistent storage
// (Postgres) can be plugged in later through `pg` in createSupabaseHandler.

function loadSeed(): NameTokenInput[] {
  try {
    const raw = readFileSync(join(process.cwd(), 'data', 'names', 'seed-cs.jsonl'), 'utf8');
    const tokens: NameTokenInput[] = [];
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      tokens.push(JSON.parse(trimmed) as NameTokenInput);
    }
    return tokens;
  } catch {
    return [];
  }
}

const handler = createSupabaseHandler({
  store: new MemoryNameStore(loadSeed()),
  playgroundStore: new MemoryNameStore(loadSeed()),
  env: process.env,
});

export default { fetch: (req: Request): Promise<Response> => handler(req) };
