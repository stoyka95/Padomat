import { LayeredNameStore, MemoryNameStore, PadomatEngine, type Hooks, type LlmProvider, type NameStore } from '@padomat/core';
import { createLlmFromEnv } from '@padomat/llm';
import { createApp, createDefaultHooks, type AuthMode } from '@padomat/server';
import { PostgresNameStore, type PgQueryExecutor } from '@padomat/store-postgres';

export interface SupabaseEdgeConfig {
  store?: NameStore;
  pg?: PgQueryExecutor;
  llm?: LlmProvider | null;
  hooks?: Hooks;
  /** Verified read-only dictionary used under `store` / `pg` (see LayeredNameStore). */
  seedStore?: NameStore;
  /** Store for the public playground engine (default: empty in-memory store). */
  playgroundStore?: NameStore;
  env?: Record<string, string | undefined>;
  /** Path prefix to strip. Supabase passes the function name in the path, e.g. '/padomat'. */
  basePath?: string;
}

/** A wrong LLM setting must not take the whole service down: log it and run on rules + dictionary. */
function llmFromEnv(env: Record<string, string | undefined>): ReturnType<typeof createLlmFromEnv> {
  try {
    return createLlmFromEnv(env);
  } catch (err) {
    console.error(`LLM je vypnutý, chybná konfigurace: ${err instanceof Error ? err.message : 'neznámá chyba'}`);
    return { provider: null, timeoutMs: 8000 };
  }
}

function stripBasePath(req: Request, basePath: string): Request {
  const url = new URL(req.url);
  if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) return req;
  url.pathname = url.pathname.slice(basePath.length) || '/';
  return new Request(url, req);
}

/**
 * Creates a web-standards Request -> Response handler suitable for
 * Supabase Edge Functions (Deno.serve) and Cloudflare Workers.
 */
export function createSupabaseHandler(config: SupabaseEdgeConfig = {}): (req: Request) => Promise<Response> {
  const env = config.env ?? {};
  const persistent = config.store ?? (config.pg ? new PostgresNameStore(config.pg) : undefined);
  const store =
    persistent && config.seedStore
      ? new LayeredNameStore(persistent, config.seedStore, (err) =>
          console.error('Úložiště neodpovídá, používá se jen slovník:', err instanceof Error ? err.message : ''),
        )
      : (persistent ?? config.seedStore ?? new MemoryNameStore());
  const { provider, timeoutMs } =
    config.llm !== undefined ? { provider: config.llm, timeoutMs: 8000 } : llmFromEnv(env);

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
          engine: new PadomatEngine({
            store: config.playgroundStore ?? config.seedStore ?? new MemoryNameStore(),
            cacheResults: false, // anonymous input must not grow or influence the store
          }),
          maxRequestsPerMinute: Number(env.PADOMAT_PLAYGROUND_RATE_LIMIT) || undefined,
        }
      : undefined;
  // Decisions must survive a restart and come from the one owner of the key
  const reviewStore = config.pg && !config.hooks && authMode === 'static-key' ? store : undefined;
  const app = createApp({ engine, hooks, playground, reviewStore });

  const basePath = config.basePath?.replace(/\/+$/, '');
  return (req: Request) => Promise.resolve(app.fetch(basePath ? stripBasePath(req, basePath) : req));
}
