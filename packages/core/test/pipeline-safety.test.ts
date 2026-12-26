import { describe, expect, it } from 'vitest';
import {
  isCompany,
  matchCase,
  MemoryNameStore,
  PadomatEngine,
  type Gender,
  type LlmProvider,
  type NameToken,
} from '@padomat/core';

const GRAY = { '1': 'Gray', '2': 'Graye', '3': 'Grayovi', '4': 'Graye', '5': 'Grayi', '6': 'Grayovi', '7': 'Grayem' };

function fakeLlm(over: { gender?: Gender; possessive?: unknown; fail?: Error } = {}) {
  const state = { calls: 0 };
  const llm: LlmProvider = {
    name: 'fake',
    model: 'fake-1',
    generate: async () => {
      state.calls += 1;
      await Promise.resolve();
      if (over.fail) throw over.fail;
      return {
        json: { gender: over.gender ?? 'm', forms: GRAY, confidence: 0.9, possessive: over.possessive },
        usage: { inputTokens: 1, outputTokens: 1 },
      };
    },
  };
  return { llm, state };
}

const tokens = (store: MemoryNameStore): NameToken[] =>
  store.exportJsonl().split('\n').filter(Boolean).map((l) => JSON.parse(l) as NameToken);

describe('letter case', () => {
  it('does not let the case of one input leak into later results through the cache', async () => {
    const engine = new PadomatEngine({ store: new MemoryNameStore() });
    const out = async (name: string, options = {}) => (await engine.declineOne({ name }, 5, options)).output;
    expect(await out('TOMÁŠ DVOŘÁK')).toBe('pane DVOŘÁKU');
    expect(await out('Tomáš Dvořák')).toBe('pane Dvořáku');
    expect(await out('tomáš dvořák')).toBe('pane dvořáku');
    expect(await out('tomáš novák', { possessive: 'zensky' })).toBe('novákova');
    expect(await out('Tomáš Novák', { possessive: 'zensky' })).toBe('Novákova');
  });

  it('keeps inner capitals', () => {
    expect(matchCase('McDonald', 'mcdonalde')).toBe('McDonalde');
    expect(matchCase("O'Brien", "o'briene")).toBe("O'Briene");
    expect(matchCase('Zdeněk', 'zdeňku')).toBe('Zdeňku');
  });

  it('accepts a typographic apostrophe', async () => {
    const r = await new PadomatEngine().declineOne({ name: 'Patrick O’Brien' }, 5);
    expect(r.output).toBe("pane O'Briene");
  });
});

describe('hyphenated names', () => {
  const engine = new PadomatEngine();
  it('declines both parts of a double surname', async () => {
    expect((await engine.declineOne({ name: 'Josef Novák-Dvořák' }, 5)).output).toBe('pane Nováku-Dvořáku');
    expect((await engine.declineOne({ name: 'Josef Novák-Dvořák' }, 3)).output).toBe('Novákovi-Dvořákovi');
    expect((await engine.declineOne({ name: 'Jana Nováková-Svobodová' }, 2)).output).toBe('Novákové-Svobodové');
  });
  it('stays neutral for hyphenated first names', async () => {
    const r = await engine.declineOne({ name: 'Anna-Marie Nováková' }, 5, { useFirst: true });
    expect(r.source).toBe('neutral');
  });
});

describe('companies', () => {
  it('matches keywords with leading diacritics and keeps people with such surnames', () => {
    expect(isCompany('Základní škola Beta')).toBe(true);
    expect(isCompany('Ústav Beta')).toBe(true);
    expect(isCompany('Jan Škola')).toBe(false);
    expect(isCompany('Jan Škola s.r.o.')).toBe(true);
  });
});

describe('LLM fallback', () => {
  it('asks once per token, then reuses the unconfirmed answer', async () => {
    const { llm, state } = fakeLlm();
    const engine = new PadomatEngine({ store: new MemoryNameStore(), llm });
    const first = await engine.declineOne({ name: 'John Gray' }, 5);
    expect(first).toMatchObject({ output: 'pane Grayi', source: 'llm', needsReview: true });
    const second = await engine.declineOne({ name: 'John Gray' }, 2);
    expect(second).toMatchObject({ output: 'Graye', source: 'store', needsReview: true });
    expect(state.calls).toBe(1);
  });

  it('shares one call between concurrent requests', async () => {
    const { llm, state } = fakeLlm();
    const engine = new PadomatEngine({ llm });
    const res = await engine.declineBatch(Array.from({ length: 8 }, () => ({ name: 'John Gray' })), 5);
    expect(res.every((r) => r.output === 'pane Grayi')).toBe(true);
    expect(state.calls).toBe(1);
  });

  it('drops invalid possessive forms and answers for another gender', async () => {
    const bad = new PadomatEngine({ llm: fakeLlm({ possessive: { zensky: '<img src=x>' } }).llm });
    expect((await bad.declineOne({ name: 'John Gray' }, 5, { possessive: 'zensky' })).output).toBe('Dobrý den');
    const other = new PadomatEngine({ llm: fakeLlm({ gender: 'f' }).llm });
    expect((await other.declineOne({ name: 'John Gray' }, 5)).source).toBe('neutral');
  });

  it('does not repeat a failed request', async () => {
    const { llm, state } = fakeLlm({ fail: new Error('HTTP 500') });
    expect((await new PadomatEngine({ llm }).declineOne({ name: 'John Gray' }, 5)).source).toBe('neutral');
    expect(state.calls).toBe(1);
  });

  it('is not switched off for others by a caller with min_confidence 0', async () => {
    const { llm } = fakeLlm();
    const engine = new PadomatEngine({ store: new MemoryNameStore(), llm });
    await engine.declineOne({ name: 'John Gray' }, 5, { minConfidence: 0 });
    expect((await engine.declineOne({ name: 'John Gray' }, 5)).source).toBe('llm');
  });
});

describe('store use', () => {
  it('stays neutral for a rejected token', async () => {
    const store = new MemoryNameStore();
    const engine = new PadomatEngine({ store });
    await engine.declineOne({ name: 'Tomáš Dvořák' }, 5);
    await store.setStatus(tokens(store)[0]!.id, 'rejected');
    expect((await engine.declineOne({ name: 'Tomáš Dvořák' }, 5)).source).toBe('neutral');
    expect(tokens(store)[0]!.status).toBe('rejected');
  });

  it('does not write with cacheResults: false and survives a failing write', async () => {
    const store = new MemoryNameStore();
    await new PadomatEngine({ store, cacheResults: false }).declineOne({ name: 'Tomáš Dvořák' }, 5);
    expect(tokens(store)).toHaveLength(0);
    store.putToken = () => Promise.reject(new Error('read-only'));
    expect((await new PadomatEngine({ store }).declineOne({ name: 'Tomáš Dvořák' }, 5)).output).toBe('pane Dvořáku');
  });
});
