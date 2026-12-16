import { describe, expect, it } from 'vitest';
import { MemoryNameStore, PadomatEngine } from '@padomat/core';
import { createApp, createDefaultHooks } from '@padomat/server';
import { createSupabaseHandler } from '@padomat/edge-supabase';

const KEY = 'secret-123';

function makeApp(playground?: Parameters<typeof createApp>[0]['playground']) {
  return createApp({
    engine: new PadomatEngine({ store: new MemoryNameStore() }),
    hooks: createDefaultHooks({ authMode: 'static-key', staticKey: KEY }),
    playground,
  });
}

function post(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

const oneName = { names: [{ name: 'Tomáš Dvořák' }], case: 5 };

describe('public playground endpoint (POST /playground/decline)', () => {
  it('does not exist unless explicitly enabled', async () => {
    const app = makeApp();
    expect((await post(app, '/playground/decline', oneName)).status).toBe(404);
  });

  it('works without a key when enabled, while the real API stays protected', async () => {
    const app = makeApp({ engine: new PadomatEngine({ store: new MemoryNameStore() }) });

    const pub = await post(app, '/playground/decline', oneName);
    expect(pub.status).toBe(200);
    const json = (await pub.json()) as { results: Array<{ output: string }> };
    expect(json.results[0]!.output).toBe('pane Dvořáku');

    expect((await post(app, '/v1/decline', oneName)).status).toBe(401);
    expect(await (await app.request('/api?pad=5&jmeno=Tomáš Dvořák')).text()).toBe('1');
    expect((await post(app, '/v1/decline', oneName, { authorization: `Bearer ${KEY}` })).status).toBe(200);
  });

  it('uses only the playground engine, never the main one', async () => {
    const mainEngine = new PadomatEngine({ store: new MemoryNameStore() });
    let mainCalls = 0;
    const original = mainEngine.declineBatch.bind(mainEngine);
    mainEngine.declineBatch = (...args: Parameters<typeof original>) => {
      mainCalls++;
      return original(...args);
    };
    const app = createApp({
      engine: mainEngine,
      hooks: createDefaultHooks({ authMode: 'static-key', staticKey: KEY }),
      playground: { engine: new PadomatEngine({ store: new MemoryNameStore() }) },
    });
    await post(app, '/playground/decline', oneName);
    expect(mainCalls).toBe(0);
  });

  it('limits the number of names and the length of a name', async () => {
    const app = makeApp({
      engine: new PadomatEngine({ store: new MemoryNameStore() }),
      maxNames: 3,
      maxNameLength: 20,
    });
    const tooMany = { names: Array.from({ length: 4 }, () => ({ name: 'Petr Svoboda' })), case: 5 };
    expect((await post(app, '/playground/decline', tooMany)).status).toBe(413);

    const tooLong = { names: [{ name: 'A'.repeat(21) }], case: 5 };
    expect((await post(app, '/playground/decline', tooLong)).status).toBe(413);

    const ok = { names: Array.from({ length: 3 }, () => ({ name: 'Petr Svoboda' })), case: 5 };
    expect((await post(app, '/playground/decline', ok)).status).toBe(200);
  });

  it('rejects invalid JSON and invalid parameters', async () => {
    const app = makeApp({ engine: new PadomatEngine({ store: new MemoryNameStore() }) });
    const badJson = await app.request('/playground/decline', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });
    expect(badJson.status).toBe(400);
    expect((await post(app, '/playground/decline', { names: [], case: 5 })).status).toBe(400);
  });

  it('rate-limits per client and reports Retry-After', async () => {
    const app = makeApp({
      engine: new PadomatEngine({ store: new MemoryNameStore() }),
      maxRequestsPerMinute: 2,
    });
    const ipA = { 'x-forwarded-for': '203.0.113.1' };
    const ipB = { 'x-forwarded-for': '203.0.113.2' };

    expect((await post(app, '/playground/decline', oneName, ipA)).status).toBe(200);
    expect((await post(app, '/playground/decline', oneName, ipA)).status).toBe(200);
    const limited = await post(app, '/playground/decline', oneName, ipA);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);

    expect((await post(app, '/playground/decline', oneName, ipB)).status).toBe(200);
  });

  it('makes the web UI use the public endpoint only when enabled', async () => {
    const off = await (await makeApp().request('/')).text();
    const on = await (await makeApp({ engine: new PadomatEngine() }).request('/')).text();
    expect(off).toContain('const PUBLIC_PLAYGROUND = false;');
    expect(on).toContain('const PUBLIC_PLAYGROUND = true;');
    expect(on).toContain('/playground/decline');
  });
});

describe('createSupabaseHandler: PADOMAT_PUBLIC_PLAYGROUND', () => {
  const body = JSON.stringify(oneName);
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body };

  it('is off by default (secure by default)', async () => {
    const handler = createSupabaseHandler({ env: { AUTH_MODE: 'static-key', PADOMAT_API_KEY: KEY } });
    expect((await handler(new Request('http://x/playground/decline', init))).status).toBe(404);
  });

  it('is on when PADOMAT_PUBLIC_PLAYGROUND=true, without opening the API', async () => {
    const handler = createSupabaseHandler({
      env: { AUTH_MODE: 'static-key', PADOMAT_API_KEY: KEY, PADOMAT_PUBLIC_PLAYGROUND: 'true' },
    });
    expect((await handler(new Request('http://x/playground/decline', init))).status).toBe(200);
    expect((await handler(new Request('http://x/v1/decline', init))).status).toBe(401);
  });
});
