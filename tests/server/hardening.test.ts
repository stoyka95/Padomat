import { describe, expect, it, vi } from 'vitest';
import { MemoryNameStore, PadomatEngine } from '@padomat/core';
import { createApp } from '@padomat/server';
import { createSupabaseHandler } from '@padomat/edge-supabase';

const app = createApp({ engine: new PadomatEngine({ store: new MemoryNameStore() }) });
const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

describe('server hardening', () => {
  it('serves the page with a nonce-based CSP and no third-party requests', async () => {
    const res = await app.request('/');
    const html = await res.text();
    const nonce = /script-src 'nonce-([^']+)'/.exec(res.headers.get('content-security-policy') ?? '')?.[1];
    expect(nonce).toBeTruthy();
    expect(html).toContain(`<script nonce="${nonce}">`);
    expect(html).not.toMatch(/googleapis|gstatic|\sstyle="/);
  });

  it('serves embedded fonts and nothing else from /fonts', async () => {
    const font = await app.request('/fonts/dm-sans-latin-ext.woff2');
    expect(font.headers.get('content-type')).toBe('font/woff2');
    expect(new TextDecoder().decode((await font.arrayBuffer()).slice(0, 4))).toBe('wOF2');
    expect((await app.request('/fonts/constructor')).status).toBe(404);
  });

  it('never lets responses with names be cached', async () => {
    const res = await app.request('/api?pad=5&jmeno=Tomáš Dvořák');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('limits the body by its real size, not by content-length', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('x'.repeat(300_000)));
        controller.close();
      },
    });
    const req = new Request('http://x/v1/decline', { method: 'POST', body, duplex: 'half' } as RequestInit);
    expect((await app.request(req)).status).toBe(413);
  });

  it('hides internal errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new MemoryNameStore();
    store.getTokens = () => Promise.reject(new Error('postgres://user:pass@db'));
    const res = await createApp({ engine: new PadomatEngine({ store }) }).request(
      '/v1/decline',
      json({ names: [{ name: 'Tomáš Dvořák' }] }),
    );
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('postgres');
    log.mockRestore();
  });

  it('returns all seven cases on request', async () => {
    const res = await app.request(
      '/v1/decline',
      json({ names: [{ name: 'Tomáš Dvořák' }], all_cases: true, options: { use_greeting: 'no' } }),
    );
    const body = (await res.json()) as { results: Array<{ cases: Record<string, string> }> };
    expect(body.results[0]!.cases).toMatchObject({ '1': 'Dvořák', '2': 'Dvořáka', '5': 'Dvořáku', '7': 'Dvořákem' });
  });
});

describe('createSupabaseHandler', () => {
  it('keeps running without the LLM when its key is missing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = createSupabaseHandler({ env: { AUTH_MODE: 'none', PADOMAT_LLM_PROVIDER: 'openrouter' } });
    expect((await handler(new Request('http://x/healthz'))).status).toBe(200);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('PADOMAT_LLM_API_KEY'));
    log.mockRestore();
  });

  it('strips the function name from the path', async () => {
    const handler = createSupabaseHandler({ env: { AUTH_MODE: 'none' }, basePath: '/padomat' });
    const res = await handler(new Request('http://x/padomat/v1/decline', json({ names: [{ name: 'Tomáš Dvořák' }] })));
    expect(res.status).toBe(200);
    expect((await handler(new Request('http://x/padomat/healthz'))).status).toBe(200);
  });
});
