import type { Forms, NameStore, NameToken, NameTokenInput, TokenKey, TokenStatus } from './types.js';
import { normalizeToken, tokenKeyString } from './normalize.js';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * In-memory NameStore with JSON and JSONL serialization helpers.
 * Uses only web standards so it runs in Node, Deno, Bun, and Edge Functions.
 */
export class MemoryNameStore implements NameStore {
  private readonly byKey = new Map<string, NameToken>();
  private readonly byId = new Map<string, NameToken>();

  constructor(initialTokens?: readonly NameTokenInput[]) {
    if (initialTokens) {
      for (const tok of initialTokens) {
        this.upsertSync(tok);
      }
    }
  }

  private upsertSync(input: NameTokenInput): { added: boolean } {
    const norm = normalizeToken(input.tokenNorm);
    const keyStr = tokenKeyString({ tokenNorm: norm, kind: input.kind, gender: input.gender });
    const existing = this.byKey.get(keyStr);
    const now = new Date().toISOString();

    if (existing) {
      // Human decisions (verified, rejected) are only replaced by a verified entry
      if ((existing.status === 'verified' || existing.status === 'rejected') && input.status !== 'verified') {
        return { added: false };
      }
      const updated: NameToken = {
        ...existing,
        forms: { ...input.forms },
        possessive: input.possessive ? { ...input.possessive } : existing.possessive,
        source: input.source,
        confidence: input.confidence,
        status: input.status ?? existing.status,
        llmProvider: input.llmProvider ?? existing.llmProvider,
        llmModel: input.llmModel ?? existing.llmModel,
        updatedAt: now,
      };
      this.byKey.set(keyStr, updated);
      this.byId.set(updated.id, updated);
      return { added: false };
    }

    const token: NameToken = {
      id: input.id ?? createId(),
      tokenNorm: norm,
      kind: input.kind,
      gender: input.gender,
      forms: { ...input.forms },
      possessive: input.possessive ? { ...input.possessive } : undefined,
      source: input.source,
      confidence: input.confidence,
      status: input.status ?? 'auto',
      llmProvider: input.llmProvider,
      llmModel: input.llmModel,
      createdAt: now,
      updatedAt: now,
    };
    this.byKey.set(keyStr, token);
    this.byId.set(token.id, token);
    return { added: true };
  }

  async getTokens(
    keys: TokenKey[],
    opts?: { includeRejected?: boolean },
  ): Promise<Map<string, NameToken>> {
    const result = new Map<string, NameToken>();
    for (const k of keys) {
      const keyStr = tokenKeyString({
        tokenNorm: normalizeToken(k.tokenNorm),
        kind: k.kind,
        gender: k.gender,
      });
      const found = this.byKey.get(keyStr);
      if (found && (opts?.includeRejected || found.status !== 'rejected')) {
        result.set(keyStr, { ...found, forms: { ...found.forms } });
      }
    }
    return result;
  }

  async putToken(token: NameTokenInput): Promise<void> {
    this.upsertSync(token);
  }

  async listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]> {
    const limit = opts?.limit ?? 50;
    const all = Array.from(this.byId.values())
      .filter((t) => t.status === 'review')
      .sort((a, b) => a.id.localeCompare(b.id));

    const startIdx = opts?.after ? all.findIndex((t) => t.id === opts.after) + 1 : 0;
    return all.slice(startIdx, startIdx + limit).map((t) => ({ ...t, forms: { ...t.forms } }));
  }

  async setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void> {
    const existing = this.byId.get(id);
    if (!existing) {
      throw new Error(`Token not found: ${id}`);
    }
    const updated: NameToken = {
      ...existing,
      status,
      forms: forms ? { ...forms } : existing.forms,
      updatedAt: new Date().toISOString(),
    };
    const keyStr = tokenKeyString({
      tokenNorm: updated.tokenNorm,
      kind: updated.kind,
      gender: updated.gender,
    });
    this.byId.set(id, updated);
    this.byKey.set(keyStr, updated);
  }

  async importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;
    for (const tok of tokens) {
      const res = this.upsertSync(tok);
      if (res.added) added += 1;
      else updated += 1;
    }
    return { added, updated };
  }

  /** Export all tokens (optionally filtered by status) as JSONL string. */
  exportJsonl(status?: TokenStatus): string {
    const items = Array.from(this.byId.values()).filter((t) => !status || t.status === status);
    return items.map((t) => JSON.stringify(t)).join('\n');
  }

  /** Parse JSONL text and import tokens into this store. */
  async loadJsonl(jsonl: string): Promise<{ added: number; updated: number }> {
    const tokens: NameTokenInput[] = [];
    for (const line of jsonl.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      tokens.push(JSON.parse(trimmed) as NameTokenInput);
    }
    return this.importTokens(tokens);
  }
}
