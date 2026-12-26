import { describe, expect, it } from 'vitest';
import { tokenKeyString, type Forms, type NameStore, type NameTokenInput } from '@padomat/core';

const DVORAK_FORMS: Forms = {
  '1': 'Dvořák',
  '2': 'Dvořáka',
  '3': 'Dvořákovi',
  '4': 'Dvořáka',
  '5': 'Dvořáku',
  '6': 'Dvořákovi',
  '7': 'Dvořákem',
};

const BENES_FORMS: Forms = {
  '1': 'Beneš',
  '2': 'Beneše',
  '3': 'Benešovi',
  '4': 'Beneše',
  '5': 'Beneši',
  '6': 'Benešovi',
  '7': 'Benešem',
};

/**
 * Shared NameStore contract test suite (TECH.md 2.2 & AGENTS.md rule #3).
 * Every NameStore implementation must pass all tests in this suite.
 */
export function runNameStoreContractTests(
  name: string,
  createStore: () => Promise<{ store: NameStore; cleanup?: () => Promise<void> | void }>,
): void {
  describe(`NameStore contract: ${name}`, () => {
    it('stores and retrieves tokens by normalized key', async () => {
      const { store, cleanup } = await createStore();
      try {
        await store.putToken({
          tokenNorm: 'Dvořák',
          kind: 'last',
          gender: 'm',
          forms: DVORAK_FORMS,
          source: 'seed',
          confidence: 1,
          status: 'verified',
        });

        const key = { tokenNorm: 'dvořák', kind: 'last' as const, gender: 'm' as const };
        const found = await store.getTokens([key]);
        const tok = found.get(tokenKeyString(key));
        expect(tok).toBeDefined();
        expect(tok?.forms['5']).toBe('Dvořáku');
        expect(tok?.status).toBe('verified');
      } finally {
        await cleanup?.();
      }
    });

    it('never overwrites verified tokens with auto/review entries', async () => {
      const { store, cleanup } = await createStore();
      try {
        await store.putToken({
          tokenNorm: 'dvořák',
          kind: 'last',
          gender: 'm',
          forms: DVORAK_FORMS,
          source: 'seed',
          confidence: 1,
          status: 'verified',
        });

        await store.putToken({
          tokenNorm: 'dvořák',
          kind: 'last',
          gender: 'm',
          forms: { ...DVORAK_FORMS, '5': 'Dvořáke' },
          source: 'rules',
          confidence: 0.7,
          status: 'auto',
        });

        const key = { tokenNorm: 'dvořák', kind: 'last' as const, gender: 'm' as const };
        const tok = (await store.getTokens([key])).get(tokenKeyString(key));
        expect(tok?.forms['5']).toBe('Dvořáku');
        expect(tok?.status).toBe('verified');
      } finally {
        await cleanup?.();
      }
    });

    it('never revives rejected tokens with auto/review entries, only with verified ones', async () => {
      const { store, cleanup } = await createStore();
      try {
        const token: NameTokenInput = {
          id: 'rej-1',
          tokenNorm: 'dvořák',
          kind: 'last',
          gender: 'm',
          forms: DVORAK_FORMS,
          source: 'rules',
          confidence: 0.9,
          status: 'review',
        };
        const key = { tokenNorm: 'dvořák', kind: 'last' as const, gender: 'm' as const };
        await store.putToken(token);
        await store.setStatus('rej-1', 'rejected');

        await store.putToken({ ...token, id: undefined, status: 'auto' });
        await store.putToken({ ...token, id: undefined, status: 'review' });
        expect((await store.getTokens([key])).size).toBe(0);
        const rejected = await store.getTokens([key], { includeRejected: true });
        expect(rejected.get(tokenKeyString(key))?.status).toBe('rejected');

        await store.putToken({ ...token, id: undefined, source: 'manual', status: 'verified' });
        expect((await store.getTokens([key])).get(tokenKeyString(key))?.status).toBe('verified');
      } finally {
        await cleanup?.();
      }
    });

    it('survives concurrent writes of the same token', async () => {
      const { store, cleanup } = await createStore();
      try {
        const token: NameTokenInput = {
          tokenNorm: 'beneš',
          kind: 'last',
          gender: 'm',
          forms: BENES_FORMS,
          source: 'rules',
          confidence: 0.9,
          status: 'auto',
        };
        await Promise.all(Array.from({ length: 5 }, () => store.putToken(token)));
        const key = { tokenNorm: 'beneš', kind: 'last' as const, gender: 'm' as const };
        expect((await store.getTokens([key])).size).toBe(1);
      } finally {
        await cleanup?.();
      }
    });

    it('lists review items with pagination and updates status/forms', async () => {
      const { store, cleanup } = await createStore();
      try {
        await store.putToken({
          id: 'rev-1',
          tokenNorm: 'dvořák',
          kind: 'last',
          gender: 'm',
          forms: DVORAK_FORMS,
          source: 'llm',
          confidence: 0.65,
          status: 'review',
        });
        await store.putToken({
          id: 'rev-2',
          tokenNorm: 'beneš',
          kind: 'last',
          gender: 'm',
          forms: BENES_FORMS,
          source: 'llm',
          confidence: 0.6,
          status: 'review',
        });

        const page1 = await store.listReview({ limit: 1 });
        expect(page1).toHaveLength(1);
        expect(page1[0]?.id).toBe('rev-1');

        const page2 = await store.listReview({ limit: 1, after: page1[0]!.id });
        expect(page2).toHaveLength(1);
        expect(page2[0]?.id).toBe('rev-2');

        await store.setStatus('rev-1', 'verified', DVORAK_FORMS);
        await store.setStatus('rev-2', 'rejected');

        const remaining = await store.listReview();
        expect(remaining).toHaveLength(0);

        // Rejected tokens must not be returned by getTokens
        const benesKey = { tokenNorm: 'beneš', kind: 'last' as const, gender: 'm' as const };
        const benesRes = await store.getTokens([benesKey]);
        expect(benesRes.size).toBe(0);
      } finally {
        await cleanup?.();
      }
    });

    it('imports tokens in batch reporting added and updated counts', async () => {
      const { store, cleanup } = await createStore();
      try {
        const batch: NameTokenInput[] = [
          {
            tokenNorm: 'dvořák',
            kind: 'last',
            gender: 'm',
            forms: DVORAK_FORMS,
            source: 'seed',
            confidence: 1,
            status: 'verified',
          },
          {
            tokenNorm: 'beneš',
            kind: 'last',
            gender: 'm',
            forms: BENES_FORMS,
            source: 'seed',
            confidence: 1,
            status: 'verified',
          },
        ];

        const first = await store.importTokens(batch);
        expect(first).toEqual({ added: 2, updated: 0 });

        const second = await store.importTokens(batch);
        expect(second).toEqual({ added: 0, updated: 2 });
      } finally {
        await cleanup?.();
      }
    });
  });
}
