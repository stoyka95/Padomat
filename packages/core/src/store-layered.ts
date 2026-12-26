import { tokenKeyString } from './normalize.js';
import type { Forms, NameStore, NameToken, NameTokenInput, TokenKey, TokenStatus } from './types.js';

/**
 * Read-only base dictionary (e.g. the bundled seed) under a writable store (e.g. Postgres).
 *
 * All writes go to `primary`. Reads prefer `primary`, except that a verified base token is not hidden by
 * an unconfirmed one. When `primary` cannot be read, the base still answers and the failure is reported.
 */
export class LayeredNameStore implements NameStore {
  constructor(
    private readonly primary: NameStore,
    private readonly base: NameStore,
    private readonly onReadError: (err: unknown) => void = () => {},
  ) {}

  async getTokens(keys: TokenKey[], opts?: { includeRejected?: boolean }): Promise<Map<string, NameToken>> {
    const result = await this.base.getTokens(keys, opts);
    let own: Map<string, NameToken>;
    try {
      // Always ask for rejected tokens: a rejection must also hide the base token
      own = await this.primary.getTokens(keys, { includeRejected: true });
    } catch (err) {
      this.onReadError(err);
      return result;
    }
    for (const token of own.values()) {
      const key = tokenKeyString(token);
      const decided = token.status === 'verified' || token.status === 'rejected';
      if (!decided && result.get(key)?.status === 'verified') continue;
      if (token.status === 'rejected' && !opts?.includeRejected) result.delete(key);
      else result.set(key, token);
    }
    return result;
  }

  putToken(token: NameTokenInput): Promise<void> {
    return this.primary.putToken(token);
  }

  listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]> {
    return this.primary.listReview(opts);
  }

  setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void> {
    return this.primary.setStatus(id, status, forms);
  }

  importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }> {
    return this.primary.importTokens(tokens);
  }
}
