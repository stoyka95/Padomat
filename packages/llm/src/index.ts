import type { LlmProvider, LlmRequest, LlmResult } from '@padomat/core';

export type ProviderKind = 'none' | 'gemini' | 'anthropic' | 'openai' | 'openrouter' | 'openai-compatible';

export interface ProviderOptions {
  apiKey?: string;
  model: string;
  baseUrl?: string;
  extraHeaders?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

class CircuitBreaker {
  private failures = 0;
  private openUntil = 0;
  private readonly threshold: number;
  private readonly cooldownMs: number;

  constructor(threshold = 5, cooldownMs = 30_000) {
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
  }

  canAttempt(): boolean {
    if (this.failures < this.threshold) return true;
    if (Date.now() >= this.openUntil) {
      this.failures = 0;
      return true;
    }
    return false;
  }

  recordSuccess(): void {
    this.failures = 0;
  }

  recordFailure(): void {
    this.failures += 1;
    if (this.failures >= this.threshold) {
      this.openUntil = Date.now() + this.cooldownMs;
    }
  }
}

function extractJsonText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  return JSON.parse(candidate);
}

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker();

  constructor(opts: ProviderOptions) {
    if (!opts.apiKey) throw new Error('Gemini provider requires PADOMAT_LLM_API_KEY');
    this.apiKey = opts.apiKey;
    this.model = opts.model;
    this.baseUrl = (opts.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async generate(req: LlmRequest): Promise<LlmResult> {
    if (!this.breaker.canAttempt()) {
      throw new Error('Gemini circuit breaker open');
    }
    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
    try {
      const res = await this.fetchImpl(url, {
        method: 'POST',
        // The key goes in a header: URLs end up in proxy and error logs
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        signal: AbortSignal.timeout(req.timeoutMs),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: 'user', parts: [{ text: req.user }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const json = extractJsonText(text);
      this.breaker.recordSuccess();
      return {
        json,
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
        },
      };
    } catch (err) {
      this.breaker.recordFailure();
      throw err;
    }
  }
}

export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic';
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker();

  constructor(opts: ProviderOptions) {
    if (!opts.apiKey) throw new Error('Anthropic provider requires PADOMAT_LLM_API_KEY');
    this.apiKey = opts.apiKey;
    this.model = opts.model;
    this.baseUrl = (opts.baseUrl ?? 'https://api.anthropic.com/v1').replace(/\/$/, '');
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async generate(req: LlmRequest): Promise<LlmResult> {
    if (!this.breaker.canAttempt()) {
      throw new Error('Anthropic circuit breaker open');
    }
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: AbortSignal.timeout(req.timeoutMs),
        body: JSON.stringify({
          model: this.model,
          max_tokens: 512,
          temperature: 0,
          system: req.system,
          messages: [{ role: 'user', content: req.user }],
        }),
      });
      if (!res.ok) {
        throw new Error(`Anthropic HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const text = data.content?.find((c) => c.type === 'text')?.text ?? '';
      const json = extractJsonText(text);
      this.breaker.recordSuccess();
      return {
        json,
        usage: {
          inputTokens: data.usage?.input_tokens ?? 0,
          outputTokens: data.usage?.output_tokens ?? 0,
        },
      };
    } catch (err) {
      this.breaker.recordFailure();
      throw err;
    }
  }
}

export class OpenAiProvider implements LlmProvider {
  readonly name: string;
  readonly model: string;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly extraHeaders?: Record<string, string>;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker();

  constructor(opts: ProviderOptions & { providerName?: 'openai' | 'openrouter' | 'openai-compatible' }) {
    this.name = opts.providerName ?? 'openai';
    this.model = opts.model;
    this.apiKey = opts.apiKey;
    this.baseUrl = (opts.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    this.extraHeaders = opts.extraHeaders;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async generate(req: LlmRequest): Promise<LlmResult> {
    if (!this.breaker.canAttempt()) {
      throw new Error(`${this.name} circuit breaker open`);
    }
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      ...this.extraHeaders,
    };
    if (this.apiKey) {
      headers['authorization'] = `Bearer ${this.apiKey}`;
    }
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(req.timeoutMs),
        body: JSON.stringify({
          model: this.model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: req.system },
            { role: 'user', content: req.user },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`${this.name} HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content ?? '';
      const json = extractJsonText(text);
      this.breaker.recordSuccess();
      return {
        json,
        usage: {
          inputTokens: data.usage?.prompt_tokens ?? 0,
          outputTokens: data.usage?.completion_tokens ?? 0,
        },
      };
    } catch (err) {
      this.breaker.recordFailure();
      throw err;
    }
  }
}

export class OpenRouterProvider extends OpenAiProvider {
  constructor(opts: ProviderOptions) {
    if (!opts.apiKey) throw new Error('OpenRouter provider requires PADOMAT_LLM_API_KEY');
    super({
      ...opts,
      providerName: 'openrouter',
      baseUrl: opts.baseUrl ?? 'https://openrouter.ai/api/v1',
      extraHeaders: {
        'X-Title': 'Padomat',
        ...opts.extraHeaders,
      },
    });
  }
}

export class FallbackLlmProvider implements LlmProvider {
  readonly name: string;
  readonly model?: string;

  constructor(
    private readonly primary: LlmProvider,
    private readonly fallback: LlmProvider,
  ) {
    this.name = primary.name;
    this.model = primary.model;
  }

  async generate(req: LlmRequest): Promise<LlmResult> {
    try {
      return await this.primary.generate(req);
    } catch {
      return await this.fallback.generate(req);
    }
  }
}

export function createLlmProvider(
  kind: ProviderKind,
  opts: ProviderOptions,
): LlmProvider | null {
  switch (kind) {
    case 'none':
      return null;
    case 'gemini':
      return new GeminiProvider(opts);
    case 'anthropic':
      return new AnthropicProvider(opts);
    case 'openai':
      return new OpenAiProvider({ ...opts, providerName: 'openai' });
    case 'openrouter':
      return new OpenRouterProvider(opts);
    case 'openai-compatible':
      return new OpenAiProvider({ ...opts, providerName: 'openai-compatible' });
  }
}

function openRouterHeaders(env: Record<string, string | undefined>): Record<string, string> | undefined {
  const headers: Record<string, string> = {};
  if (env.PADOMAT_OPENROUTER_SITE_URL) headers['HTTP-Referer'] = env.PADOMAT_OPENROUTER_SITE_URL;
  if (env.PADOMAT_OPENROUTER_APP_NAME) headers['X-Title'] = env.PADOMAT_OPENROUTER_APP_NAME;
  return Object.keys(headers).length > 0 ? headers : undefined;
}

export function createLlmFromEnv(
  env: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): { provider: LlmProvider | null; timeoutMs: number } {
  const timeoutMs = Number(env.PADOMAT_LLM_TIMEOUT_MS ?? 8000) || 8000;
  const kind = (env.PADOMAT_LLM_PROVIDER ?? 'none').toLowerCase() as ProviderKind;
  if (kind === 'none' || !kind) {
    return { provider: null, timeoutMs };
  }
  const extraHeaders = kind === 'openrouter' ? openRouterHeaders(env) : undefined;
  const primary = createLlmProvider(kind, {
    apiKey: env.PADOMAT_LLM_API_KEY,
    model: env.PADOMAT_LLM_MODEL ?? '',
    baseUrl: env.PADOMAT_LLM_BASE_URL,
    extraHeaders,
    fetchImpl,
  });
  if (!primary) return { provider: null, timeoutMs };

  const fbKind = (env.PADOMAT_LLM_FALLBACK_PROVIDER ?? 'none').toLowerCase() as ProviderKind;
  if (fbKind && fbKind !== 'none' && env.PADOMAT_LLM_FALLBACK_MODEL) {
    const fallback = createLlmProvider(fbKind, {
      apiKey: env.PADOMAT_LLM_FALLBACK_API_KEY ?? env.PADOMAT_LLM_API_KEY,
      model: env.PADOMAT_LLM_FALLBACK_MODEL,
      baseUrl: env.PADOMAT_LLM_FALLBACK_BASE_URL ?? env.PADOMAT_LLM_BASE_URL,
      extraHeaders: fbKind === 'openrouter' ? openRouterHeaders(env) : undefined,
      fetchImpl,
    });
    if (fallback) {
      return { provider: new FallbackLlmProvider(primary, fallback), timeoutMs };
    }
  }
  return { provider: primary, timeoutMs };
}
