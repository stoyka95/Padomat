import type { TokenKey } from './types.js';
import { lookupFirstNameGender } from './first-names.js';

/** Normalize raw input string: Unicode NFC, strip parenthetical noise, unify apostrophes, collapse whitespace. */
export function normalizeInput(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\[[^[\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalize a single name token for lookup keys. */
export function normalizeToken(token: string): string {
  return token.normalize('NFC').trim().toLowerCase();
}

/** Canonical map key for NameStore lookups. */
export function tokenKeyString(key: TokenKey): string {
  return `${key.tokenNorm}|${key.kind}|${key.gender}`;
}

/** Matches strings that are clearly not personal names (digits, @, URLs, etc. -> legacy error 7). */
export function isInvalidNameString(input: string): boolean {
  if (!input || input.trim().length === 0) return true;
  if (/[0-9@]/.test(input)) return true;
  if (/https?:\/\//i.test(input) || /www\./i.test(input)) return true;
  // Must contain at least one letter (Latin or Czech diacritics)
  if (!/\p{L}/u.test(input)) return true;
  // Reject strings with suspicious punctuation like ! ? $ % ^ * = + { } < >
  if (/[!?$%^*=+{}<>\\/#~`]/.test(input)) return true;
  return false;
}

const COMPANY_SUFFIX_RE =
  /(?:^|[\s,])(?:s\.\s*r\.\s*o\.?|a\.\s*s\.?|spol\.\s*s\.\s*r\.\s*o\.?|spol\.?|v\.\s*o\.\s*s\.?|k\.\s*s\.?|o\.\s*p\.\s*s\.?|z\.\s*s\.?|z\.\s*ú\.?|o\.\s*s\.?|s\.\s*p\.?|gmbh|ltd\.?|inc\.?|llc|corp\.?|co\.|s\.a\.|b\.v\.|sp\.\s*z\s*o\.o\.?)(?:$|[\s,])/iu;

const COMPANY_KEYWORD_RE =
  /(?<!\p{L})(?:družstvo|nadace|nadační|ústav|ministerstvo|město|obec|fakulta|univerzita|škola|nemocnice|poliklinika|banka|pojišťovna|holding|group|trade|trading|solutions|services|systems|studio|agentura|centrum|sdružení|svaz|asociace|komora|kancelář|společnost|firma|podnik)(?!\p{L})/iu;

/** Company keywords that are also real Czech surnames ("Jan Škola"). */
const KEYWORD_SURNAMES = new Set(['škola', 'banka', 'město', 'obec', 'komora', 'svaz']);

function isPersonWithKeywordSurname(norm: string): boolean {
  const tokens = norm.split(' ');
  return (
    tokens.length === 2 &&
    KEYWORD_SURNAMES.has(normalizeToken(tokens[1]!)) &&
    lookupFirstNameGender(tokens[0]!) !== undefined
  );
}

/** Detects legal entities / organizations (companies, institutions). */
export function isCompany(input: string): boolean {
  const norm = normalizeInput(input);
  if (!norm) return false;
  if (COMPANY_SUFFIX_RE.test(norm)) return true;
  if (COMPANY_KEYWORD_RE.test(norm) && !isPersonWithKeywordSurname(norm)) return true;
  // Legal entity indicator "SE" at end (uppercase only, to avoid matching initials)
  if (/(?:^|[\s,])SE$/.test(norm)) return true;
  return false;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isAllCaps(s: string): boolean {
  return s.length > 1 && s === s.toUpperCase() && s !== s.toLowerCase();
}

/**
 * Canonical capitalization used for stored forms: "DVOŘÁK" and "dvořák" -> "Dvořák".
 * Mixed case ("McDonald", "O'Brien") is kept as written.
 */
export function canonicalCase(token: string): string {
  if (!isAllCaps(token) && token !== token.toLowerCase()) return token;
  return token.toLowerCase().split('-').map(capitalize).join('-');
}

function matchPartCase(template: string, target: string): string {
  const low = target.toLowerCase();
  const templateLow = template.toLowerCase();
  let i = 0;
  while (i < template.length && i < low.length && templateLow[i] === low[i]) i += 1;
  if (i === 0) return template.charAt(0) === templateLow.charAt(0) ? low : capitalize(low);
  return template.slice(0, i) + low.slice(i);
}

/**
 * Match capitalization of template onto target, whatever case target is in:
 * "DVOŘÁK" -> "DVOŘÁKU", "McDonald" -> "McDonalde", "Novák-Dvořák" -> "Nováku-Dvořáku".
 */
export function matchCase(template: string, target: string): string {
  if (!template || !target) return target;
  if (isAllCaps(template)) return target.toUpperCase();
  if (template === template.toLowerCase()) return target.toLowerCase();
  const templateParts = template.split('-');
  const targetParts = target.split('-');
  if (templateParts.length !== targetParts.length) return matchPartCase(template, target);
  return targetParts.map((part, i) => matchPartCase(templateParts[i]!, part)).join('-');
}
