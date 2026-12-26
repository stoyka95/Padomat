import { describe, expect, it, vi } from 'vitest';
import { LayeredNameStore, MemoryNameStore, type NameTokenInput, type NameStore } from '@padomat/core';
import { runNameStoreContractTests } from '@padomat/core/test/store-contract';

runNameStoreContractTests('LayeredNameStore', async () => ({
  store: new LayeredNameStore(new MemoryNameStore(), new MemoryNameStore()),
}));

const token = (vocative: string, status: NameTokenInput['status']): NameTokenInput => ({
  tokenNorm: 'Dvořák',
  kind: 'last',
  gender: 'm',
  forms: {
    '1': 'Dvořák',
    '2': 'Dvořáka',
    '3': 'Dvořákovi',
    '4': 'Dvořáka',
    '5': vocative,
    '6': 'Dvořákovi',
    '7': 'Dvořákem',
  },
  source: 'manual',
  confidence: 1,
  status,
});
const KEY = { tokenNorm: 'Dvořák', kind: 'last', gender: 'm' } as const;
const vocative = async (store: NameStore) => [...(await store.getTokens([KEY])).values()][0]?.forms['5'];

describe('LayeredNameStore', () => {
  const base = () => new MemoryNameStore([token('Dvořáku', 'verified')]);

  it('reads the base and never writes to it', async () => {
    const seed = base();
    const store = new LayeredNameStore(new MemoryNameStore(), seed);
    expect(await vocative(store)).toBe('Dvořáku');
    await store.putToken(token('Oprava', 'verified'));
    expect(await vocative(store)).toBe('Oprava');
    expect(await vocative(seed)).toBe('Dvořáku');
  });

  it('does not let an unconfirmed token hide a verified base token', async () => {
    const store = new LayeredNameStore(new MemoryNameStore([token('Odhad', 'review')]), base());
    expect(await vocative(store)).toBe('Dvořáku');
  });

  it('hides the base token once it is rejected', async () => {
    const store = new LayeredNameStore(new MemoryNameStore([token('Dvořáku', 'rejected')]), base());
    expect(await vocative(store)).toBeUndefined();
    expect((await store.getTokens([KEY], { includeRejected: true })).size).toBe(1);
  });

  it('answers from the base when the primary store is down', async () => {
    const primary = new MemoryNameStore();
    primary.getTokens = () => Promise.reject(new Error('connection refused'));
    const onError = vi.fn();
    expect(await vocative(new LayeredNameStore(primary, base(), onError))).toBe('Dvořáku');
    expect(onError).toHaveBeenCalledOnce();
  });
});
