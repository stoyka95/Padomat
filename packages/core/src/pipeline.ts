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
import { isCompany, isInvalidNameString, matchCase, normalizeInput, normalizeToken, tokenKeyString } from './normalize.js';
import { parseName } from './parse.js';
import { declineTokenByRules } from './rules.js';
import { DEFAULT_TITLES } from './titles.js';
import { validateForms } from './validate.js';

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
  possessive?: PossessiveForms;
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
      const effGender = payload.gender ?? gender;
      const check = validateForms(token, kind, effGender, payload.forms);
      if (!check.valid) continue;
      const confidence =
        typeof payload.confidence === 'number' && payload.confidence >= 0 && payload.confidence <= 1
          ? payload.confidence
          : 0.5;
      return {
        forms: payload.forms as Forms,
        possessive: payload.possessive,
        confidence,
      };
    } catch {
      // Fall through to retry or return null
    }
  }
  return null;
}

async function resolveToken(
  rawToken: string,
  kind: TokenKind,
  gender: Gender,
  store: NameStore | undefined,
  llm: LlmProvider | null | undefined,
  llmTimeoutMs: number,
  minConfidence: number,
): Promise<ResolvedToken> {
  const norm = normalizeToken(rawToken);
  const key = { tokenNorm: norm, kind, gender };
  const keyStr = tokenKeyString(key);

  // 1. Store lookup (verified > auto)
  if (store) {
    const foundMap = await store.getTokens([key]);
    const found: NameToken | undefined = foundMap.get(keyStr);
    if (found && (found.status === 'verified' || found.status === 'auto')) {
      return {
        forms: {
          '1': matchCase(rawToken, found.forms['1']),
          '2': matchCase(rawToken, found.forms['2']),
          '3': matchCase(rawToken, found.forms['3']),
          '4': matchCase(rawToken, found.forms['4']),
          '5': matchCase(rawToken, found.forms['5']),
          '6': matchCase(rawToken, found.forms['6']),
          '7': matchCase(rawToken, found.forms['7']),
        },
        possessive: found.possessive,
        confidence: found.status === 'verified' ? Math.max(found.confidence, 0.98) : found.confidence,
        source: 'store',
        needsReview: false,
      };
    }
  }

  // 2. Rules
  const ruleRes = declineTokenByRules(rawToken, kind, gender);
  const ruleValid = validateForms(rawToken, kind, gender, ruleRes.forms);

  if (ruleValid.valid && ruleRes.confidence >= minConfidence) {
    if (store) {
      const toSave: NameTokenInput = {
        tokenNorm: norm,
        kind,
        gender,
        forms: ruleRes.forms,
        possessive: ruleRes.possessive,
        source: 'rules',
        confidence: ruleRes.confidence,
        status: 'auto',
      };
      await store.putToken(toSave);
    }
    return {
      forms: ruleRes.forms,
      possessive: ruleRes.possessive,
      confidence: ruleRes.confidence,
      source: 'rules',
      needsReview: false,
    };
  }

  // 3. Optional LLM fallback
  if (llm) {
    const llmRes = await resolveWithLlm(rawToken, kind, gender, llm, llmTimeoutMs);
    if (llmRes) {
      const needsReview = true; // TECH.md / AGENTS.md rule 6: LLM outputs are saved as 'review'
      if (store) {
        await store.putToken({
          tokenNorm: norm,
          kind,
          gender,
          forms: llmRes.forms,
          possessive: llmRes.possessive,
          source: 'llm',
          confidence: llmRes.confidence,
          status: 'review',
          llmProvider: llm.name,
          llmModel: llm.model,
        });
      }
      return {
        forms: llmRes.forms,
        possessive: llmRes.possessive,
        confidence: llmRes.confidence,
        source: 'llm',
        needsReview,
      };
    }
  }

  // Fallback: record for review if invalid or low confidence
  if (store && ruleValid.valid) {
    await store.putToken({
      tokenNorm: norm,
      kind,
      gender,
      forms: ruleRes.forms,
      possessive: ruleRes.possessive,
      source: 'rules',
      confidence: ruleRes.confidence,
      status: 'review',
    });
  }

  return {
    forms: ruleRes.forms,
    possessive: ruleRes.possessive,
    confidence: ruleValid.valid ? ruleRes.confidence : 0,
    source: 'rules',
    needsReview: true,
  };
}

export class PadomatEngine {
  private readonly store?: NameStore;
  private readonly llm?: LlmProvider | null;
  private readonly llmTimeoutMs: number;
  private readonly titles: readonly TitleEntry[];
  private readonly knownFirstNames?: ReadonlyMap<string, Gender>;

  constructor(config: PipelineConfig = {}) {
    this.store = config.store;
    this.llm = config.llm ?? null;
    this.llmTimeoutMs = config.llmTimeoutMs ?? 8000;
    this.titles = config.titles ?? DEFAULT_TITLES;
    this.knownFirstNames = config.knownFirstNames;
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
      const resolved = await resolveToken(
        targetToken,
        targetKind,
        parsed.gender,
        this.store,
        this.llm,
        this.llmTimeoutMs,
        opts.minConfidence,
      );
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
      const r = await resolveToken(
        effectiveFirst,
        'first',
        parsed.gender,
        this.store,
        this.llm,
        this.llmTimeoutMs,
        opts.minConfidence,
      );
      declinedFirst = r.forms[caseKey];
      confidences.push(r.confidence);
      primarySource = r.source;
      needsReview = needsReview || r.needsReview;
    }

    if (wantLast && effectiveLast) {
      const r = await resolveToken(
        effectiveLast,
        'last',
        parsed.gender,
        this.store,
        this.llm,
        this.llmTimeoutMs,
        opts.minConfidence,
      );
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
    const results: DeclineResult[] = [];
    for (const item of inputs) {
      results.push(await this.declineOne(item, targetCase, options));
    }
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
