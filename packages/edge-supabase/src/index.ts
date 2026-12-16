import { MemoryNameStore, PadomatEngine, type Hooks, type LlmProvider, type NameStore } from '@padomat/core';
import { createLlmFromEnv } from '@padomat/llm';
import { createApp, createDefaultHooks, type AuthMode } from '@padomat/server';
import { PostgresNameStore, type PgQueryExecutor } from '@padomat/store-postgres';

export interface SupabaseEdgeConfig {
  store?: NameStore;
  pg?: PgQueryExecutor;
  llm?: LlmProvider | null;
  hooks?: Hooks;
  /** Store for the public playground engine (default: empty in-memory store). */
  playgroundStore?: NameStore;
  env?: Record<string, string | undefined>;
}

/**
 * Creates a web-standards Request -> Response handler suitable for
 * Supabase Edge Functions (Deno.serve) and Cloudflare Workers.
 */
export function createSupabaseHandler(config: SupabaseEdgeConfig = {}): (req: Request) => Promise<Response> {
  const env = config.env ?? {};
  const store = config.store ?? (config.pg ? new PostgresNameStore(config.pg) : undefined);
  const { provider, timeoutMs } =
    config.llm !== undefined ? { provider: config.llm, timeoutMs: 8000 } : createLlmFromEnv(env);

  const engine = new PadomatEngine({
    store,
    llm: provider,
    llmTimeoutMs: timeoutMs,
  });

  const authMode = (env.AUTH_MODE ?? 'static-key') as AuthMode;
  const hooks = config.hooks ?? createDefaultHooks({ authMode, staticKey: env.PADOMAT_API_KEY });
  // Opt-in, key-less playground: rules + dictionary only (no LLM), with its own store and rate limit.
  const playground =
    env.PADOMAT_PUBLIC_PLAYGROUND === 'true'
      ? {
          engine: new PadomatEngine({ store: config.playgroundStore ?? new MemoryNameStore() }),
          maxRequestsPerMinute: Number(env.PADOMAT_PLAYGROUND_RATE_LIMIT) || undefined,
        }
      : undefined;
  const app = createApp({ engine, hooks, playground });

  return (req: Request) => Promise.resolve(app.fetch(req));
}
