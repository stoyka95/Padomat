import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { FONTS } from './fonts.js';
import { renderPlaygroundHtml } from './playground.js';
import { renderReviewHtml } from './review-page.js';
import { isPlausibleToken } from '@padomat/core';
import type {
  CaseNumber,
  CaseOrGender,
  DeclineOptions,
  DeclineResult,
  Gender,
  Forms,
  Hooks,
  NameStore,
  PadomatEngine,
  PossessiveGender,
  Principal,
  UseGreetingOption,
  UseTitleOption,
} from '@padomat/core';

/**
 * Optional public, key-less endpoint for the web playground (POST /playground/decline).
 * It must be given its own engine without an LLM, so anonymous traffic can never spend LLM credit.
 */
export interface PlaygroundConfig {
  engine: PadomatEngine;
  /** Max names per request (default 20). */
  maxNames?: number;
  /** Max length of one name (default 100). */
  maxNameLength?: number;
  /** Max requests per client per minute (default 120). Best effort: counted per server instance. */
  maxRequestsPerMinute?: number;
}

export interface ServerAppConfig {
  engine: PadomatEngine;
  hooks?: Hooks;
  version?: string;
  playground?: PlaygroundConfig;
  /**
   * Turns on the review page (GET /kontrola) and its API (/v1/review). Anyone who passes
   * `hooks.authenticate` can then change the dictionary, so use it only for single-owner deployments
   * and with a store that survives a restart.
   */
  reviewStore?: NameStore;
}

export type AuthMode = 'none' | 'static-key';

const MAX_LEGACY_LEN = 8000;
const MAX_V1_NAMES = 500;
const ALL_CASES: readonly CaseNumber[] = [1, 2, 3, 4, 5, 6, 7];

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
  /** Also return all seven cases of every name. */
  all_cases: z.boolean().optional(),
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

const FormSchema = z.string().trim().min(1).refine(isPlausibleToken, 'Tvar obsahuje nepovolené znaky.');

const ReviewDecisionSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  /** Corrected forms, all seven cases. Left out = the proposed forms stay. */
  forms: z
    .object({
      '1': FormSchema,
      '2': FormSchema,
      '3': FormSchema,
      '4': FormSchema,
      '5': FormSchema,
      '6': FormSchema,
      '7': FormSchema,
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

type V1DeclineBody = z.infer<typeof V1DeclineBodySchema>;

function v1DeclineOptions(body: V1DeclineBody): DeclineOptions {
  return {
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
}

async function runV1Decline(engine: PadomatEngine, body: V1DeclineBody) {
  const defaultGender = body.gender ?? body.options?.gender ?? null;
  const inputs = body.names.map((n) => ({ name: n.name, gender: n.gender ?? defaultGender }));
  const options = v1DeclineOptions(body);
  const results = await engine.declineBatch(inputs, body.case as CaseOrGender, options);
  if (!body.all_cases) return results.map((r) => ({ ...r, cases: undefined }));

  const byCase: DeclineResult[][] = [];
  for (const c of ALL_CASES) byCase.push(await engine.declineBatch(inputs, c, options));
  return results.map((r, i) => ({
    ...r,
    cases: Object.fromEntries(ALL_CASES.map((c, k) => [String(c), byCase[k]![i]!.output])),
  }));
}

type V1Results = Awaited<ReturnType<typeof runV1Decline>>;

function v1ResultsJson(results: V1Results) {
  return {
    results: results.map((r) => ({
      input: r.input,
      output: r.output,
      gender: r.gender,
      type: r.type,
      confidence: Number(r.confidence.toFixed(3)),
      source: r.source,
      needs_review: r.needsReview,
      ...(r.cases ? { cases: r.cases } : {}),
    })),
  };
}

const MAX_TRACKED_CLIENTS = 5000;

/** Fixed-window per-key rate limiter kept in memory (best effort in serverless). */
function createRateLimiter(max: number, windowMs: number) {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now: number = Date.now()): { allowed: boolean; retryAfterSec: number } => {
    const current = windows.get(key);
    if (!current || current.resetAt <= now) {
      if (windows.size >= MAX_TRACKED_CLIENTS) {
        for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
        // Still full of live windows: drop the oldest so memory stays bounded
        if (windows.size >= MAX_TRACKED_CLIENTS) windows.delete(windows.keys().next().value!);
      }
      windows.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    current.count += 1;
    if (current.count > max) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
    }
    return { allowed: true, retryAfterSec: 0 };
  };
}

function clientKey(req: Request): string {
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return 'unknown';
}

/** Counts the actual bytes, so a missing or false content-length does not get around it. */
function limitBody(maxSize: number) {
  return bodyLimit({
    maxSize,
    onError: (c: Context) => c.json({ error: 'Vstup je příliš dlouhý.' }, 413),
  });
}

export function createApp(config: ServerAppConfig): Hono {
  const app = new Hono();
  const hooks = config.hooks ?? createDefaultHooks({ authMode: 'none' });
  const version = config.version ?? '0.1.0';

  // Names are personal data and the legacy key travels in the URL: never cache, never leak a referrer
  app.use('*', async (c, next) => {
    await next();
    c.header('x-content-type-options', 'nosniff');
    c.header('referrer-policy', 'no-referrer');
    if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
  });

  // Never expose internals (store or provider errors) to the client
  app.onError((err, c) => {
    console.error('Unhandled request error:', err instanceof Error ? err.message : 'unknown');
    return c.json({ error: 'Vnitřní chyba serveru. Zkuste to prosím znovu.' }, 500);
  });

  const page = (c: Context, render: (nonce: string) => string) => {
    const nonce = crypto.randomUUID();
    c.header(
      'content-security-policy',
      [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        `style-src 'nonce-${nonce}'`,
        "font-src 'self'",
        'img-src data:',
        "connect-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    return c.html(render(nonce));
  };

  app.get('/', (c) =>
    page(c, (nonce) =>
      renderPlaygroundHtml(version, {
        publicPlayground: Boolean(config.playground),
        review: Boolean(config.reviewStore),
        nonce,
      }),
    ),
  );

  app.get('/fonts/:file', (c) => {
    const file = c.req.param('file');
    const font = Object.hasOwn(FONTS, file) ? FONTS[file] : undefined;
    if (!font) return c.notFound();
    return c.body(Uint8Array.from(atob(font), (ch) => ch.charCodeAt(0)), 200, {
      'content-type': 'font/woff2',
      'cache-control': 'public, max-age=31536000, immutable',
    });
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
  app.post('/v1/decline', limitBody(256_000), async (c) => {
    const started = Date.now();
    const principal = await hooks.authenticate(c.req.raw);
    if (!principal) {
      return c.json({ error: 'Klíč není platný. Zkontrolujte, zda je zadán celý.' }, 401);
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

    const results = await runV1Decline(config.engine, body);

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

    return c.json(v1ResultsJson(results));
  });

  // Review of unconfirmed forms (TECH.md 4.5)
  if (config.reviewStore) {
    const reviewStore = config.reviewStore;
    app.get('/kontrola', (c) => page(c, (nonce) => renderReviewHtml(nonce)));

    app.get('/v1/review', async (c) => {
      if (!(await hooks.authenticate(c.req.raw))) {
        return c.json({ error: 'Klíč není platný. Zkontrolujte, zda je zadán celý.' }, 401);
      }
      const limit = Math.min(100, Math.max(1, Number(c.req.query('limit')) || 50));
      const tokens = await reviewStore.listReview({ limit, after: c.req.query('after') || undefined });
      return c.json({
        items: tokens.map((t) => ({
          id: t.id,
          token: t.forms['1'],
          kind: t.kind,
          gender: t.gender,
          forms: t.forms,
          source: t.source,
          confidence: t.confidence,
        })),
      });
    });

    app.post('/v1/review/:id', limitBody(4_000), async (c) => {
      if (!(await hooks.authenticate(c.req.raw))) {
        return c.json({ error: 'Klíč není platný. Zkontrolujte, zda je zadán celý.' }, 401);
      }
      // A cross-site form cannot send this content type, so a local server without a key stays safe
      if (!c.req.header('content-type')?.toLowerCase().startsWith('application/json')) {
        return c.json({ error: 'Pošlete tělo jako application/json.' }, 415);
      }
      const parsed = ReviewDecisionSchema.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) {
        return c.json({ error: 'Neplatné rozhodnutí. Zkontrolujte, zda je vyplněných všech sedm tvarů.' }, 400);
      }
      try {
        await reviewStore.setStatus(c.req.param('id'), parsed.data.status, parsed.data.forms as Forms | undefined);
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Token not found')) {
          return c.json({ error: 'Záznam už neexistuje. Načtěte seznam znovu.' }, 404);
        }
        throw err;
      }
      return c.json({ ok: true });
    });
  }

  // Public playground endpoint: no key, no LLM, small limits (TECH.md 4.4)
  if (config.playground) {
    const pg = config.playground;
    const maxNames = pg.maxNames ?? 20;
    const maxNameLength = pg.maxNameLength ?? 100;
    const limiter = createRateLimiter(pg.maxRequestsPerMinute ?? 120, 60_000);

    app.post('/playground/decline', limitBody(16_000), async (c) => {
      const rate = limiter(clientKey(c.req.raw));
      if (!rate.allowed) {
        return c.json(
          { error: 'Příliš mnoho požadavků z hřiště. Zkuste to za chvíli, nebo použijte API s klíčem.' },
          429,
          { 'retry-after': String(rate.retryAfterSec) },
        );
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
      if (body.names.length > maxNames) {
        return c.json(
          { error: `Hřiště zpracuje najednou nejvýše ${maxNames} jmen. Pro víc použijte API s klíčem.` },
          413,
        );
      }
      if (body.names.some((n) => n.name.length > maxNameLength)) {
        return c.json({ error: `Jméno může mít v hřišti nejvýše ${maxNameLength} znaků.` }, 413);
      }

      return c.json(v1ResultsJson(await runV1Decline(pg.engine, body)));
    });
  }

  return app;
}
