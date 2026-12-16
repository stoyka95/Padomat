import { describe, expect, it } from 'vitest';
import { createLlmFromEnv } from '@padomat/llm';

const SAMPLE_REQ = {
  system: 'test system',
  user: 'test user',
  jsonSchema: { type: 'object' },
  timeoutMs: 2000,
};

describe('@padomat/llm adapters', () => {
  it('returns null when provider is none', () => {
    const { provider } = createLlmFromEnv({ PADOMAT_LLM_PROVIDER: 'none' });
    expect(provider).toBeNull();
  });

  it('calls Gemini adapter and parses JSON + usage', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"confidence":0.95}' }] } }],
          usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 8 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );

    const { provider } = createLlmFromEnv(
      {
        PADOMAT_LLM_PROVIDER: 'gemini',
        PADOMAT_LLM_MODEL: 'gemini-2.0-flash',
        PADOMAT_LLM_API_KEY: 'test-key',
      },
      mockFetch,
    );
    const res = await provider!.generate(SAMPLE_REQ);
    expect(res.json).toEqual({ confidence: 0.95 });
    expect(res.usage).toEqual({ inputTokens: 12, outputTokens: 8 });
  });

  it('calls openai-compatible adapter without API key for local models', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"confidence":0.88}' } }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );

    const { provider } = createLlmFromEnv(
      {
        PADOMAT_LLM_PROVIDER: 'openai-compatible',
        PADOMAT_LLM_BASE_URL: 'http://127.0.0.1:11434/v1',
        PADOMAT_LLM_MODEL: 'qwen2.5:7b',
      },
      mockFetch,
    );
    const res = await provider!.generate(SAMPLE_REQ);
    expect(res.json).toEqual({ confidence: 0.88 });
  });

  it('calls OpenRouter adapter with default endpoint and X-Title header', async () => {
    let seenUrl = '';
    let seenTitle = '';
    const mockFetch: typeof fetch = async (input, init) => {
      seenUrl = String(input);
      const headers = init?.headers as Record<string, string> | undefined;
      seenTitle = headers?.['X-Title'] ?? '';
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"confidence":0.92}' } }],
          usage: { prompt_tokens: 15, completion_tokens: 9 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const { provider } = createLlmFromEnv(
      {
        PADOMAT_LLM_PROVIDER: 'openrouter',
        PADOMAT_LLM_MODEL: 'google/gemini-2.0-flash-001',
        PADOMAT_LLM_API_KEY: 'sk-or-test',
      },
      mockFetch,
    );
    expect(provider?.name).toBe('openrouter');
    const res = await provider!.generate(SAMPLE_REQ);
    expect(seenUrl).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(seenTitle).toBe('Padomat');
    expect(res.json).toEqual({ confidence: 0.92 });
    expect(res.usage).toEqual({ inputTokens: 15, outputTokens: 9 });
  });

  it('falls back to secondary provider on primary failure', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('error', { status: 503 });
      return new Response(
        JSON.stringify({
          content: [{ type: 'text', text: '{"ok":true}' }],
          usage: { input_tokens: 7, output_tokens: 4 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const { provider } = createLlmFromEnv(
      {
        PADOMAT_LLM_PROVIDER: 'openai',
        PADOMAT_LLM_MODEL: 'gpt-4o-mini',
        PADOMAT_LLM_API_KEY: 'k1',
        PADOMAT_LLM_FALLBACK_PROVIDER: 'anthropic',
        PADOMAT_LLM_FALLBACK_MODEL: 'claude-3-5-haiku',
        PADOMAT_LLM_FALLBACK_API_KEY: 'k2',
      },
      mockFetch,
    );

    const res = await provider!.generate(SAMPLE_REQ);
    expect(calls).toBe(2);
    expect(res.json).toEqual({ ok: true });
  });
});
