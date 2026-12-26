export type CaseNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type CaseOrGender = 0 | CaseNumber;

export type Gender = 'm' | 'f' | 'fm';
export type TokenKind = 'first' | 'last';
export type TokenSource = 'seed' | 'rules' | 'llm' | 'manual';
export type TokenStatus = 'auto' | 'review' | 'verified' | 'rejected';

export type PossessiveGender =
  | 'muzsky-z'
  | 'muzsky-n'
  | 'zensky'
  | 'stredni'
  | 'muzsky-mn-z'
  | 'muzsky-mn-n'
  | 'zensky-mn'
  | 'stredni-mn';

export interface Forms {
  '1': string;
  '2': string;
  '3': string;
  '4': string;
  '5': string;
  '6': string;
  '7': string;
}

export type PossessiveForms = Partial<Record<PossessiveGender, string>>;

export interface TokenKey {
  tokenNorm: string;
  kind: TokenKind;
  gender: Gender;
}

export interface NameToken {
  id: string;
  tokenNorm: string;
  kind: TokenKind;
  gender: Gender;
  forms: Forms;
  possessive?: PossessiveForms;
  source: TokenSource;
  confidence: number;
  status: TokenStatus;
  llmProvider?: string;
  llmModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NameTokenInput {
  id?: string;
  tokenNorm: string;
  kind: TokenKind;
  gender: Gender;
  forms: Forms;
  possessive?: PossessiveForms;
  source: TokenSource;
  confidence: number;
  status?: TokenStatus;
  llmProvider?: string;
  llmModel?: string;
}

export interface TitleEntry {
  abbr: string;
  kind: 'academic' | 'military' | 'other';
  beforeName: boolean;
  forms: {
    m?: Forms;
    f?: Forms;
  };
  /** Optional priority for selecting the highest title when multiple are present. */
  rank?: number;
}

export interface NameStore {
  /** Rejected tokens are left out unless `includeRejected` is set. */
  getTokens(keys: TokenKey[], opts?: { includeRejected?: boolean }): Promise<Map<string, NameToken>>;
  /** Human decisions win: a verified or rejected token is only replaced by a verified one. */
  putToken(token: NameTokenInput): Promise<void>;
  listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]>;
  setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void>;
  importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }>;
}

export interface LlmRequest {
  system: string;
  user: string;
  jsonSchema: object;
  timeoutMs: number;
}

export interface LlmResult {
  json: unknown;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface LlmProvider {
  readonly name: string;
  readonly model?: string;
  generate(req: LlmRequest): Promise<LlmResult>;
}

export interface Principal {
  id: string;
  tenantId?: string;
  keyPrefix?: string;
  isInternal?: boolean;
}

export interface Usage {
  endpoint: string;
  namesCount: number;
  creditsUsed: number;
  storeHits: number;
  rulesHits: number;
  llmCalls: number;
  neutralCount: number;
  latencyMs: number;
  status: number;
}

export interface Hooks {
  authenticate(req: Request): Promise<Principal | null>;
  beforeProcess?(p: Principal, namesCount: number): Promise<void>;
  afterProcess?(p: Principal, usage: Usage): Promise<void>;
}

export type UseGreetingOption = 'yes' | 'no' | 'with-title';
export type UseTitleOption = 'standalone' | 'yes' | 'no' | 'abbr';

export interface DeclineOptions {
  greetingMale?: string;
  greetingFemale?: string;
  greetingCompany?: string;
  /** When true (legacy osloveni-firmy=ano), skips company/invalid-name validation. */
  skipValidation?: boolean;
  /** true/false or an explicit first name override. */
  useFirst?: boolean | string;
  /** true/false or an explicit last name override. */
  useLast?: boolean | string;
  useGreeting?: UseGreetingOption;
  useTitle?: UseTitleOption;
  possessive?: PossessiveGender | null;
  neutral?: string;
  minConfidence?: number;
}

export interface DeclineInput {
  name: string;
  gender?: Gender | null;
}

export type ResultSource = 'store' | 'rules' | 'llm' | 'neutral';
export type EntityType = 'person' | 'company';

/** Legacy error codes matching TECH.md 4.1. */
export type LegacyErrorCode = 1 | 3 | 4 | 5 | 6 | 7 | 8;

export interface DeclineResult {
  input: string;
  output: string;
  gender: Gender;
  type: EntityType;
  confidence: number;
  source: ResultSource;
  needsReview: boolean;
  errorCode?: LegacyErrorCode;
}

export interface PipelineConfig {
  store?: NameStore;
  llm?: LlmProvider | null;
  llmTimeoutMs?: number;
  /** When false, the engine only reads from the store and never caches results (default true). */
  cacheResults?: boolean;
  titles?: TitleEntry[];
  /** Optional known first-name gender map (tokenNorm -> 'm' | 'f' | 'fm'). */
  knownFirstNames?: ReadonlyMap<string, Gender>;
}
