import { describe, expect, it } from 'vitest';
import { MemoryNameStore, PadomatEngine, type Forms } from '@padomat/core';
import { createApp, createDefaultHooks } from '@padomat/server';

const FORMS: Forms = {
  '1': 'Dvořák',
  '2': 'Dvořáka',
  '3': 'Dvořákovi',
  '4': 'Dvořáka',
  '5': 'Dvořáče',
  '6': 'Dvořákovi',
  '7': 'Dvořákem',
};

async function setup() {
  const store = new MemoryNameStore();
  await store.putToken({ tokenNorm: 'Dvořák', kind: 'last', gender: 'm', forms: FORMS, source: 'llm', confidence: 0.85, status: 'review' });
  const hooks = createDefaultHooks({ authMode: 'static-key', staticKey: 'test-key' });
  const engine = new PadomatEngine({ store });
  const app = createApp({ engine, hooks, reviewStore: store });
  const call = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(path, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer test-key', ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  const items = async () => ((await (await call('/v1/review')).json()) as { items: Array<{ id: string; token: string }> }).items;
  return { app, engine, hooks, call, items };
}

describe('review API', () => {
  it('is off unless a review store is configured', async () => {
    const { engine, hooks } = await setup();
    const app = createApp({ engine, hooks });
    expect((await app.request('/kontrola')).status).toBe(404);
    expect((await app.request('/v1/review', { headers: { authorization: 'Bearer test-key' } })).status).toBe(404);
  });

  it('requires the key', async () => {
    const { call, items } = await setup();
    const id = (await items())[0]!.id;
    expect((await call('/v1/review', undefined, { authorization: 'Bearer wrong' })).status).toBe(401);
    expect((await call(`/v1/review/${id}`, { status: 'verified' }, { authorization: 'Bearer wrong' })).status).toBe(401);
  });

  it('confirms corrected forms, which are then used', async () => {
    const { call, items, engine } = await setup();
    const [item] = await items();
    expect(item!.token).toBe('Dvořák');
    const res = await call(`/v1/review/${item!.id}`, { status: 'verified', forms: { ...FORMS, '5': 'Dvořáku' } });
    expect(res.status).toBe(200);
    expect(await items()).toEqual([]);
    const result = await engine.declineOne({ name: 'Tomáš Dvořák' }, 5);
    expect(result.output).toBe('pane Dvořáku');
    expect(result.needsReview).toBe(false);
  });

  it('refuses markup, incomplete forms, other content types and unknown ids', async () => {
    const { call, items } = await setup();
    const id = (await items())[0]!.id;
    const verified = { status: 'verified' };
    expect((await call(`/v1/review/${id}`, { ...verified, forms: { ...FORMS, '5': '<img src=x>' } })).status).toBe(400);
    expect((await call(`/v1/review/${id}`, { ...verified, forms: { '5': 'Dvořáku' } })).status).toBe(400);
    expect((await call(`/v1/review/${id}`, verified, { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await call('/v1/review/nope', verified)).status).toBe(404);
    expect(await items()).toHaveLength(1);
  });
});
