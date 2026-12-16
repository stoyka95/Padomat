import { Hono } from 'hono';
import { z } from 'zod';
import { renderPlaygroundHtml } from './playground.js';
import type {
  CaseOrGender,
  DeclineOptions,
  Gender,
  Hooks,
  PadomatEngine,
  PossessiveGender,
  Principal,
  UseGreetingOption,
  UseTitleOption,
} from '@padomat/core';

export interface ServerAppConfig {
  engine: PadomatEngine;
  hooks?: Hooks;
  version?: string;
}

export type AuthMode = 'none' | 'static-key';

const MAX_LEGACY_LEN = 8000;
const MAX_V1_NAMES = 500;

const POSSESSIVE_VALUES = [
  'muzsky-z',
  'muzsky-n',
  'zensky',
  'stredni',
  'muzsky-mn-z',
  'muzsky-mn-n',
  'zensky-mn',
  'stredni-mn',
] as const;

const V1DeclineBodySchema = z.object({
  names: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        gender: z.enum(['m', 'f', 'fm']).nullable().optional(),
      }),
    )
    .min(1)
    .max(MAX_V1_NAMES),
  case: z.number().int().min(0).max(7).default(5),
  gender: z.enum(['m', 'f', 'fm']).nullable().optional(),
  options: z
    .object({
      gender: z.enum(['m', 'f', 'fm']).nullable().optional(),
      greeting_male: z.string().max(64).optional(),
      greeting_female: z.string().max(64).optional(),
      greeting_company: z.string().max(64).optional(),
      use_first: z.union([z.boolean(), z.string().max(64)]).optional(),
      use_last: z.union([z.boolean(), z.string().max(64)]).optional(),
      use_greeting: z.enum(['yes', 'no', 'with-title']).optional(),
      use_title: z.enum(['standalone', 'yes', 'no', 'abbr']).optional(),
      possessive: z.enum(POSSESSIVE_VALUES).nullable().optional(),
      neutral: z.string().max(128).optional(),
      min_confidence: z.number().min(0).max(1).optional(),
    })
    .optional(),
});

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Default local-first Hooks supporting AUTH_MODE=none and AUTH_MODE=static-key. */
export function createDefaultHooks(opts: { authMode?: AuthMode; staticKey?: string } = {}): Hooks {
  const mode = opts.authMode ?? 'none';
  const expectedKey = opts.staticKey ?? '';

  return {
    async authenticate(req: Request): Promise<Principal | null> {
      if (mode === 'none') {
        return { id: 'local', isInternal: true };
      }
      if (!expectedKey) return null;

      const authHeader = req.headers.get('authorization');
      if (authHeader?.toLowerCase().startsWith('bearer ')) {
        const token = authHeader.slice(7).trim();
        if (constantTimeEquals(token, expectedKey)) {
          return { id: 'static-key', keyPrefix: token.slice(0, 6) };
        }
      }

      const url = new URL(req.url);
      const klic = url.searchParams.get('klic');
      if (klic && constantTimeEquals(klic, expectedKey)) {
        return { id: 'static-key', keyPrefix: klic.slice(0, 6) };
      }
      return null;
    },
  };
}

function parseLegacyGender(raw: string | null): Gender | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === '1' || norm === 'f' || norm === 'zena' || norm === 'žena') return 'f';
  if (norm === '2' || norm === 'm' || norm === 'muz' || norm === 'muž') return 'm';
  return null;
}

function parseLegacyBoolOrString(raw: string | null, defaultVal: boolean): boolean | string {
  if (raw === null || raw === '') return defaultVal;
  if (raw === 'ano') return true;
  if (raw === 'ne') return false;
  return raw;
}

function parseLegacyGreetingOption(raw: string | null): UseGreetingOption {
  if (raw === 'ne') return 'no';
  if (raw === 's-titulem') return 'with-title';
  return 'yes';
}

function parseLegacyTitleOption(raw: string | null): UseTitleOption {
  if (raw === 'ano') return 'yes';
  if (raw === 'ne') return 'no';
  if (raw === 'zkratka') return 'abbr';
  return 'standalone';
}

function parseLegacyPossessive(raw: string | null): PossessiveGender | null {
  if (!raw) return null;
  return (POSSESSIVE_VALUES as readonly string[]).includes(raw) ? (raw as PossessiveGender) : null;
}

export function createApp(config: ServerAppConfig): Hono {
  const app = new Hono();
  const hooks = config.hooks ?? createDefaultHooks({ authMode: 'none' });
  const version = config.version ?? '0.1.0';

  app.get('/', (c) => {
    return c.html(renderPlaygroundHtml(version));
  });

  app.get('/healthz', (c) => {
    return c.json({ status: 'ok', version });
  });

  // Legacy endpoint: GET /api (TECH.md 4.1)
  app.get('/api', async (c) => {
    const started = Date.now();
    const principal = await hooks.authenticate(c.req.raw);
    if (!principal) {
      return c.text('1', 200);
    }

    const q = (name: string): string | null => {
      const val = c.req.query(name);
      return val === undefined ? null : val;
    };

    const padRaw = q('pad');
    const jmenoRaw = q('jmeno');

    if (padRaw === null || jmenoRaw === null) {
      return c.text('6', 200);
    }
    if (jmenoRaw.trim().length === 0) {
      return c.text('5', 200);
    }
    if (jmenoRaw.length > MAX_LEGACY_LEN) {
      return c.text('7', 200);
    }

    const padNum = Number(padRaw);
    if (!Number.isInteger(padNum) || padNum < 0 || padNum > 7) {
      return c.text('4', 200);
    }

    const names = jmenoRaw.split('|');
    try {
      await hooks.beforeProcess?.(principal, names.length);
    } catch {
      return c.text('3', 200);
    }

    const osloveniFirmyRaw = q('osloveni-firmy');
    const skipValidation = osloveniFirmyRaw === 'ano';
    const minJistotaRaw = q('x-min-jistota');
    const minConfidence =
      minJistotaRaw !== null && !Number.isNaN(Number(minJistotaRaw))
        ? Math.max(0, Math.min(1, Number(minJistotaRaw)))
        : 0.8;

    const options: DeclineOptions = {
      greetingFemale: q('osloveni-zeny') ?? 'paní',
      greetingMale: q('osloveni-muze') ?? 'pane',
      greetingCompany: osloveniFirmyRaw && osloveniFirmyRaw !== 'ano' ? osloveniFirmyRaw : 'vážení',
      skipValidation,
      useFirst: parseLegacyBoolOrString(q('pouzit-krestni'), false),
      useLast: parseLegacyBoolOrString(q('pouzit-prijmeni'), true),
      useGreeting: parseLegacyGreetingOption(q('pouzit-osloveni')),
      useTitle: parseLegacyTitleOption(q('pouzit-titul')),
      possessive: parseLegacyPossessive(q('privlastnovaci-rod')),
      neutral: q('x-neutralni') ?? 'Dobrý den',
      minConfidence,
    };

    const explicitGender = parseLegacyGender(q('pohlavi'));
    const results = await config.engine.declineBatch(
      names.map((name) => ({ name, gender: explicitGender })),
      padNum as CaseOrGender,
      options,
    );

    const storeHits = results.filter((r) => r.source === 'store').length;
    const rulesHits = results.filter((r) => r.source === 'rules').length;
    const llmCalls = results.filter((r) => r.source === 'llm').length;
    const neutralCount = results.filter((r) => r.source === 'neutral').length;

    await hooks.afterProcess?.(principal, {
      endpoint: '/api',
      namesCount: names.length,
      creditsUsed: names.length,
      storeHits,
      rulesHits,
      llmCalls,
      neutralCount,
      latencyMs: Date.now() - started,
      status: 200,
    });

    const format = q('format');
    if (format === 'json') {
      return c.json(
        results.map((r) => ({
          dotaz: r.input,
          odpoved: r.errorCode ? String(r.errorCode) : r.output,
        })),
      );
    }

    if (results.length === 1 && results[0]!.errorCode) {
      return c.text(String(results[0]!.errorCode), 200);
    }

    return c.text(
      results.map((r) => (r.errorCode ? String(r.errorCode) : r.output)).join('|'),
      200,
    );
  });

  // New API v1: POST /v1/decline (TECH.md 4.2)
  app.post('/v1/decline', async (c) => {
    const started = Date.now();
    const principal = await hooks.authenticate(c.req.raw);
    if (!principal) {
      return c.json({ error: 'Klíč není platný. Zkontrolujte, zda je zadán celý.' }, 401);
    }

    const contentLength = Number(c.req.header('content-length') ?? '0');
    if (contentLength > 256_000) {
      return c.json({ error: 'Vstup je příliš dlouhý.' }, 413);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Neplatný JSON v těle požadavku.' }, 400);
    }

    const parsed = V1DeclineBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: 'Neplatné parametry požadavku.', details: parsed.error.flatten() }, 400);
    }

    const body = parsed.data;
    try {
      await hooks.beforeProcess?.(principal, body.names.length);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Překročen limit nebo vyčerpaný kredit.';
      return c.json({ error: msg }, 402);
    }

    const opts: DeclineOptions = {
      greetingMale: body.options?.greeting_male ?? 'pane',
      greetingFemale: body.options?.greeting_female ?? 'paní',
      greetingCompany: body.options?.greeting_company ?? 'Vážení',
      useFirst: body.options?.use_first ?? false,
      useLast: body.options?.use_last ?? true,
      useGreeting: body.options?.use_greeting ?? 'yes',
      useTitle: body.options?.use_title ?? 'standalone',
      possessive: body.options?.possessive ?? null,
      neutral: body.options?.neutral ?? 'Dobrý den',
      minConfidence: body.options?.min_confidence ?? 0.8,
    };

    const defaultGender = body.gender ?? body.options?.gender ?? null;
    const results = await config.engine.declineBatch(
      body.names.map((n) => ({ name: n.name, gender: n.gender ?? defaultGender })),
      body.case as CaseOrGender,
      opts,
    );

    await hooks.afterProcess?.(principal, {
      endpoint: '/v1/decline',
      namesCount: body.names.length,
      creditsUsed: body.names.length,
      storeHits: results.filter((r) => r.source === 'store').length,
      rulesHits: results.filter((r) => r.source === 'rules').length,
      llmCalls: results.filter((r) => r.source === 'llm').length,
      neutralCount: results.filter((r) => r.source === 'neutral').length,
      latencyMs: Date.now() - started,
      status: 200,
    });

    return c.json({
      results: results.map((r) => ({
        input: r.input,
        output: r.output,
        gender: r.gender,
        type: r.type,
        confidence: Number(r.confidence.toFixed(3)),
        source: r.source,
        needs_review: r.needsReview,
      })),
    });
  });

  return app;
}
