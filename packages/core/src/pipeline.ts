import type {
  CaseNumber,
  CaseOrGender,
  DeclineInput,
  DeclineOptions,
  DeclineResult,
  Forms,
  Gender,
  LlmProvider,
  NameStore,
  NameToken,
  NameTokenInput,
  PipelineConfig,
  PossessiveForms,
  ResultSource,
  TitleEntry,
  TokenKind,
} from './types.js';
import {
  canonicalCase,
  isCompany,
  isInvalidNameString,
  matchCase,
  normalizeInput,
  normalizeToken,
  tokenKeyString,
} from './normalize.js';
import { parseName } from './parse.js';
import { declineTokenByRules } from './rules.js';
import { DEFAULT_TITLES } from './titles.js';
import { isPlausibleToken, sanitizePossessive, validateForms } from './validate.js';

const DEFAULT_OPTIONS: Required<
  Pick<
    DeclineOptions,
    | 'greetingMale'
    | 'greetingFemale'
    | 'greetingCompany'
    | 'skipValidation'
    | 'useFirst'
    | 'useLast'
    | 'useGreeting'
    | 'useTitle'
    | 'neutral'
    | 'minConfidence'
  >
> = {
  greetingMale: 'pane',
  greetingFemale: 'paní',
  greetingCompany: 'vážení',
  skipValidation: false,
  useFirst: false,
  useLast: true,
  useGreeting: 'yes',
  useTitle: 'standalone',
  neutral: 'Dobrý den',
  minConfidence: 0.8,
};

/** Fixed threshold for caching rule results as 'auto'. Independent of the caller's min_confidence. */
const AUTO_CACHE_MIN_CONFIDENCE = 0.8;
const BATCH_CONCURRENCY = 8;

const LLM_JSON_SCHEMA = {
  type: 'object',
  required: ['gender', 'forms', 'confidence'],
  properties: {
    gender: { type: 'string', enum: ['m', 'f', 'fm'] },
    forms: {
      type: 'object',
      required: ['1', '2', '3', '4', '5', '6', '7'],
      properties: {
        '1': { type: 'string' },
        '2': { type: 'string' },
        '3': { type: 'string' },
        '4': { type: 'string' },
        '5': { type: 'string' },
        '6': { type: 'string' },
        '7': { type: 'string' },
      },
    },
    possessive: { type: 'object' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    notes: { type: 'string' },
  },
};

const LLM_SYSTEM_PROMPT =
  'Jsi český jazykový expert na skloňování osobních jmen. ' +
  'Odpovídej výhradně platným JSON objektem podle schématu. ' +
  'Pády čísluj 1 až 7 (1 nominativ, 2 genitiv, 3 dativ, 4 akuzativ, 5 vokativ, 6 lokál, 7 instrumentál). ' +
  'Nikdy nevymýšlej nejisté tvary – při nejistotě nastav confidence pod 0.5.';

interface ResolvedToken {
  forms: Forms;
  possessive?: PossessiveForms;
  confidence: number;
  source: ResultSource;
  needsReview: boolean;
}

interface LlmParsedPayload {
  gender?: Gender;
  forms?: Partial<Forms>;
  possessive?: unknown;
  confidence?: number;
}

function selectHighestTitle(titles: readonly TitleEntry[]): TitleEntry | undefined {
  if (titles.length === 0) return undefined;
  return [...titles].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))[0];
}

async function resolveWithLlm(
  token: string,
  kind: TokenKind,
  gender: Gender,
  llm: LlmProvider,
  timeoutMs: number,
): Promise<{ forms: Forms; possessive?: PossessiveForms; confidence: number } | null> {
  const userPrompt = JSON.stringify({
    token,
    kind: kind === 'first' ? 'křestní jméno' : 'příjmení',
    gender,
    cases: [1, 2, 3, 4, 5, 6, 7],
  });

  // One retry on invalid output per TECH.md section 8
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await llm.generate({
        system: LLM_SYSTEM_PROMPT,
        user: userPrompt,
        jsonSchema: LLM_JSON_SCHEMA,
        timeoutMs,
      });
      const payload = res.json as LlmParsedPayload | null;
      if (!payload || typeof payload !== 'object' || !payload.forms) continue;
      // Forms for another gender must never be stored or returned under the requested one
      if ((payload.gender === 'm' || payload.gender === 'f') && payload.gender !== gender) continue;
      const check = validateForms(token, kind, gender, payload.forms);
      if (!check.valid) continue;
      const confidence =
        typeof payload.confidence === 'number' && payload.confidence >= 0 && payload.confidence <= 1
          ? payload.confidence
          : 0.5;
      return {
        forms: payload.forms as Forms,
        possessive: sanitizePossessive(token, payload.possessive),
        confidence,
      };
    } catch (err) {
      // Retry only malformed JSON. Repeating a timeout or HTTP error would just double the latency.
      if (!(err instanceof SyntaxError)) return null;
    }
  }
  return null;
}

type LlmForms = Awaited<ReturnType<typeof resolveWithLlm>>;

function formsLike(rawToken: string, forms: Forms): Forms {
  return {
    '1': matchCase(rawToken, forms['1']),
    '2': matchCase(rawToken, forms['2']),
    '3': matchCase(rawToken, forms['3']),
    '4': matchCase(rawToken, forms['4']),
    '5': matchCase(rawToken, forms['5']),
    '6': matchCase(rawToken, forms['6']),
    '7': matchCase(rawToken, forms['7']),
  };
}

function possessiveLike(rawToken: string, possessive?: PossessiveForms): PossessiveForms | undefined {
  if (!possessive) return undefined;
  const out: PossessiveForms = {};
  for (const [key, value] of Object.entries(possessive)) {
    if (value) out[key as keyof PossessiveForms] = matchCase(rawToken, value);
  }
  return out;
}

export class PadomatEngine {
  private readonly store?: NameStore;
  private readonly llm?: LlmProvider | null;
  private readonly llmTimeoutMs: number;
  private readonly cacheResults: boolean;
  private readonly pendingLlm = new Map<string, Promise<LlmForms>>();
  private readonly titles: readonly TitleEntry[];
  private readonly knownFirstNames?: ReadonlyMap<string, Gender>;

  constructor(config: PipelineConfig = {}) {
    this.store = config.store;
    this.llm = config.llm ?? null;
    this.llmTimeoutMs = config.llmTimeoutMs ?? 8000;
    this.cacheResults = config.cacheResults ?? true;
    this.titles = config.titles ?? DEFAULT_TITLES;
    this.knownFirstNames = config.knownFirstNames;
  }

  /** Caching is best effort: a failed write must not fail the request. */
  private async cacheToken(token: NameTokenInput): Promise<void> {
    if (!this.store || !this.cacheResults) return;
    try {
      await this.store.putToken(token);
    } catch {
      // The result is still valid, it just will not be cached
    }
  }

  /** Concurrent requests for the same token share one LLM call. */
  private askLlm(llm: LlmProvider, keyStr: string, token: string, kind: TokenKind, gender: Gender): Promise<LlmForms> {
    const pending = this.pendingLlm.get(keyStr);
    if (pending) return pending;
    const call = resolveWithLlm(token, kind, gender, llm, this.llmTimeoutMs).finally(() => {
      this.pendingLlm.delete(keyStr);
    });
    this.pendingLlm.set(keyStr, call);
    return call;
  }

  /** Resolves one token: store, then rules, then LLM. Forms are stored in canonical case and returned like the input. */
  private async resolveToken(
    rawToken: string,
    kind: TokenKind,
    gender: Gender,
    minConfidence: number,
  ): Promise<ResolvedToken> {
    const token = canonicalCase(rawToken);
    const key = { tokenNorm: normalizeToken(token), kind, gender };
    const keyStr = tokenKeyString(key);
    const result = (
      r: { forms: Forms; possessive?: PossessiveForms; confidence: number },
      source: ResultSource,
      needsReview: boolean,
    ): ResolvedToken => ({
      forms: formsLike(rawToken, r.forms),
      possessive: possessiveLike(rawToken, r.possessive),
      confidence: r.confidence,
      source,
      needsReview,
    });

    // 1. Store (verified > auto)
    const found: NameToken | undefined = this.store
      ? (await this.store.getTokens([key], { includeRejected: true })).get(keyStr)
      : undefined;
    if (found?.status === 'verified') {
      return result({ ...found, confidence: Math.max(found.confidence, 0.98) }, 'store', false);
    }
    if (found?.status === 'auto' && found.confidence >= minConfidence) {
      return result(found, 'store', false);
    }
    if (found?.status === 'rejected') {
      // A human said the forms are wrong. Stay neutral until someone supplies verified ones.
      return result({ forms: found.forms, confidence: 0 }, 'store', true);
    }

    // 2. Rules
    const rules = declineTokenByRules(token, kind, gender);
    const rulesValid = validateForms(token, kind, gender, rules.forms).valid;
    const cacheable = rulesValid && rules.confidence >= AUTO_CACHE_MIN_CONFIDENCE;
    if (rulesValid && (cacheable ? found?.status !== 'auto' : !found)) {
      await this.cacheToken({
        ...key,
        forms: rules.forms,
        possessive: rules.possessive,
        source: 'rules',
        confidence: rules.confidence,
        status: cacheable ? 'auto' : 'review',
      });
    }
    if (rulesValid && rules.confidence >= minConfidence) {
      return result(rules, 'rules', !cacheable);
    }

    // 3. Optional LLM fallback. An unconfirmed LLM answer is reused instead of paying for it again.
    if (this.llm && found?.status === 'review' && found.source === 'llm') {
      return result(found, 'store', true);
    }
    if (this.llm && isPlausibleToken(token)) {
      const answer = await this.askLlm(this.llm, keyStr, token, kind, gender);
      if (answer) {
        // AGENTS.md rule 6: LLM output stays in 'review' until a human confirms it
        await this.cacheToken({
          ...key,
          forms: answer.forms,
          possessive: answer.possessive,
          source: 'llm',
          confidence: answer.confidence,
          status: 'review',
          llmProvider: this.llm.name,
          llmModel: this.llm.model,
        });
        return result(answer, 'llm', true);
      }
    }

    return result({ ...rules, confidence: rulesValid ? rules.confidence : 0 }, 'rules', true);
  }

  async declineOne(
    input: DeclineInput,
    targetCase: CaseOrGender = 5,
    rawOptions: DeclineOptions = {},
  ): Promise<DeclineResult> {
    const opts = { ...DEFAULT_OPTIONS, ...rawOptions };
    const normalized = normalizeInput(input.name);

    // 1. Empty check
    if (!normalized) {
      return {
        input: input.name,
        output: opts.neutral,
        gender: 'fm',
        type: 'person',
        confidence: 0,
        source: 'neutral',
        needsReview: false,
        errorCode: 5,
      };
    }

    // 2. Invalid string check (digits, @, etc. -> error 7)
    if (!opts.skipValidation && isInvalidNameString(normalized)) {
      return {
        input: input.name,
        output: opts.neutral,
        gender: 'fm',
        type: 'person',
        confidence: 0,
        source: 'neutral',
        needsReview: false,
        errorCode: 7,
      };
    }

    // 3. Company check
    if (!opts.skipValidation && isCompany(normalized)) {
      if (targetCase === 5) {
        return {
          input: input.name,
          output: opts.greetingCompany,
          gender: 'fm',
          type: 'company',
          confidence: 0.95,
          source: 'rules',
          needsReview: false,
        };
      }
      return {
        input: input.name,
        output: opts.neutral,
        gender: 'fm',
        type: 'company',
        confidence: 0.95,
        source: 'neutral',
        needsReview: false,
        errorCode: 8,
      };
    }

    // 4. Parse titles, first/last name, gender
    const parsed = parseName(normalized, input.gender, this.titles, this.knownFirstNames);

    // 5. Case 0 = gender detection only
    if (targetCase === 0) {
      return {
        input: input.name,
        output: parsed.gender,
        gender: parsed.gender,
        type: 'person',
        confidence: parsed.genderConfidence,
        source: 'rules',
        needsReview: parsed.gender === 'fm',
      };
    }

    const caseKey = String(targetCase) as keyof Forms;

    // 6. Determine which tokens we actually need to decline
    const firstOverride = typeof opts.useFirst === 'string' ? opts.useFirst : undefined;
    const lastOverride = typeof opts.useLast === 'string' ? opts.useLast : undefined;
    const effectiveFirst = firstOverride ?? parsed.firstName;
    const effectiveLast = lastOverride ?? parsed.lastName;

    const allTitles = [...parsed.titlesBefore, ...parsed.titlesAfter];
    const highestTitle = selectHighestTitle(allTitles);
    const titleDeclined =
      highestTitle && parsed.gender !== 'fm'
        ? highestTitle.forms[parsed.gender]?.[caseKey]
        : undefined;

    // Possessive mode (ignores greetings per TECH.md 4.1)
    if (opts.possessive) {
      const targetToken = effectiveLast ?? effectiveFirst;
      const targetKind: TokenKind = effectiveLast ? 'last' : 'first';
      if (!targetToken || parsed.gender === 'fm') {
        return {
          input: input.name,
          output: opts.neutral,
          gender: parsed.gender,
          type: 'person',
          confidence: Math.min(parsed.genderConfidence, 0.4),
          source: 'neutral',
          needsReview: true,
        };
      }
      const resolved = await this.resolveToken(targetToken, targetKind, parsed.gender, opts.minConfidence);
      const possForm = resolved.possessive?.[opts.possessive];
      const confidence = Math.min(parsed.genderConfidence, resolved.confidence);
      if (!possForm || confidence < opts.minConfidence) {
        return {
          input: input.name,
          output: opts.neutral,
          gender: parsed.gender,
          type: 'person',
          confidence,
          source: 'neutral',
          needsReview: true,
        };
      }
      return {
        input: input.name,
        output: possForm,
        gender: parsed.gender,
        type: 'person',
        confidence,
        source: resolved.source,
        needsReview: resolved.needsReview,
      };
    }

    // If gender is uncertain and we need greeting or gendered declension, return neutral
    if (parsed.gender === 'fm') {
      return {
        input: input.name,
        output: opts.neutral,
        gender: 'fm',
        type: 'person',
        confidence: parsed.genderConfidence,
        source: 'neutral',
        needsReview: true,
      };
    }

    // Decide whether standalone title mode applies (e.g. "Ing. Pavel Beneš" -> "pane inženýre").
    // In standalone ('bez-jmena') mode, a speakable title replaces both first and last name.
    const useStandaloneTitle =
      opts.useTitle === 'standalone' && Boolean(titleDeclined);

    const wantFirst = !useStandaloneTitle && (opts.useFirst === true || typeof opts.useFirst === 'string' || (!effectiveLast && Boolean(effectiveFirst)));
    const wantLast = !useStandaloneTitle && (opts.useLast === true || typeof opts.useLast === 'string') && Boolean(effectiveLast);

    const confidences: number[] = [parsed.genderConfidence];
    let primarySource: ResultSource = 'rules';
    let needsReview = false;

    let declinedFirst: string | undefined;
    let declinedLast: string | undefined;

    if (wantFirst && effectiveFirst) {
      const r = await this.resolveToken(effectiveFirst, 'first', parsed.gender, opts.minConfidence);
      declinedFirst = r.forms[caseKey];
      confidences.push(r.confidence);
      primarySource = r.source;
      needsReview = needsReview || r.needsReview;
    }

    if (wantLast && effectiveLast) {
      const r = await this.resolveToken(effectiveLast, 'last', parsed.gender, opts.minConfidence);
      declinedLast = r.forms[caseKey];
      confidences.push(r.confidence);
      if (r.source === 'llm' || (r.source === 'store' && primarySource !== 'llm')) {
        primarySource = r.source;
      }
      needsReview = needsReview || r.needsReview;
    }

    const totalConfidence = Math.min(...confidences);
    if (totalConfidence < opts.minConfidence) {
      return {
        input: input.name,
        output: opts.neutral,
        gender: parsed.gender,
        type: 'person',
        confidence: totalConfidence,
        source: 'neutral',
        needsReview: true,
      };
    }

    // Compose output string
    const parts: string[] = [];
    const hasTitleInOutput = Boolean(highestTitle) && opts.useTitle !== 'no';
    const shouldGreet =
      targetCase === 5 &&
      (opts.useGreeting === 'yes' || (opts.useGreeting === 'with-title' && hasTitleInOutput));

    if (shouldGreet) {
      parts.push(parsed.gender === 'f' ? opts.greetingFemale : opts.greetingMale);
    }

    let output: string;
    if (useStandaloneTitle && titleDeclined) {
      parts.push(titleDeclined);
      output = parts.join(' ').trim();
    } else {
      if (opts.useTitle === 'yes' && titleDeclined) {
        parts.push(titleDeclined);
      } else if (opts.useTitle === 'abbr' && highestTitle && highestTitle.beforeName) {
        parts.push(highestTitle.abbr);
      }
      if (declinedFirst) parts.push(declinedFirst);
      if (declinedLast) parts.push(declinedLast);
      output = parts.join(' ').trim();
      if (opts.useTitle === 'abbr' && highestTitle && !highestTitle.beforeName && output) {
        output = `${output}, ${highestTitle.abbr}`;
      }
    }
    if (!output) {
      return {
        input: input.name,
        output: opts.neutral,
        gender: parsed.gender,
        type: 'person',
        confidence: 0,
        source: 'neutral',
        needsReview: true,
      };
    }

    return {
      input: input.name,
      output,
      gender: parsed.gender,
      type: 'person',
      confidence: totalConfidence,
      source: primarySource,
      needsReview,
    };
  }

  async declineBatch(
    inputs: readonly DeclineInput[],
    targetCase: CaseOrGender = 5,
    options: DeclineOptions = {},
  ): Promise<DeclineResult[]> {
    const results = new Array<DeclineResult>(inputs.length);
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < inputs.length) {
        const i = next++;
        results[i] = await this.declineOne(inputs[i]!, targetCase, options);
      }
    };
    await Promise.all(Array.from({ length: Math.min(BATCH_CONCURRENCY, inputs.length) }, worker));
    return results;
  }

  /** Convenience helper returning all 7 cases for a name (useful for CLI & playground). */
  async declineAllCases(
    input: DeclineInput,
    options: DeclineOptions = {},
  ): Promise<{ gender: Gender; type: 'person' | 'company'; cases: Record<CaseNumber, DeclineResult> }> {
    const cases = {} as Record<CaseNumber, DeclineResult>;
    const caseNums: CaseNumber[] = [1, 2, 3, 4, 5, 6, 7];
    let gender: Gender = 'fm';
    let type: 'person' | 'company' = 'person';
    for (const c of caseNums) {
      const r = await this.declineOne(input, c, options);
      cases[c] = r;
      if (c === 5) {
        gender = r.gender;
        type = r.type;
      }
    }
    return { gender, type, cases };
  }
}

/** Top-level library convenience function matching TECH.md section 3. */
export async function decline(
  name: string,
  opts?: {
    case?: CaseOrGender;
    gender?: Gender | null;
    options?: DeclineOptions;
    config?: PipelineConfig;
  },
): Promise<DeclineResult> {
  const engine = new PadomatEngine(opts?.config);
  return engine.declineOne({ name, gender: opts?.gender }, opts?.case ?? 5, opts?.options);
}
