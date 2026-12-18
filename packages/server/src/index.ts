import { serve } from '@hono/node-server';
import type { Hono } from 'hono';
import type { AuthMode } from './app.js';

export {
  createApp,
  createDefaultHooks,
  type AuthMode,
  type PlaygroundConfig,
  type ServerAppConfig,
} from './app.js';

export interface StartServerOptions {
  app: Hono;
  hostname?: string;
  port?: number;
  authMode?: AuthMode;
}

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Starts the HTTP server on Node.js.
 * Enforces TECH.md section 11: binding to non-localhost requires AUTH_MODE=static-key.
 */
export function startServer(opts: StartServerOptions): ReturnType<typeof serve> {
  const hostname = opts.hostname ?? '127.0.0.1';
  const port = opts.port ?? 8787;
  const authMode = opts.authMode ?? 'none';

  if (!LOCAL_HOSTS.has(hostname) && authMode === 'none') {
    throw new Error(
      `Odmítnuto spuštění na adrese ${hostname} bez autentizace. Nastavte AUTH_MODE=static-key a PADOMAT_API_KEY.`,
    );
  }

  return serve({
    fetch: opts.app.fetch,
    hostname,
    port,
  });
}
