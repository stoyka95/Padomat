import type { Forms, Gender, TokenKind } from './types.js';

export interface ValidationResult {
  valid: boolean;
  reasons: string[];
}

const ALLOWED_CHARS_RE = /^[\p{L}\-']+$/u;
const CASE_KEYS: readonly (keyof Forms)[] = ['1', '2', '3', '4', '5', '6', '7'];

/**
 * Validates declined forms according to TECH.md Section 9:
 * - Only allowed characters (letters incl. Czech diacritics, hyphen, apostrophe)
 * - Length within reasonable ratio to base (±4 chars)
 * - Male vocative endings (-e, -u, -i, -o, unchanged), female vocative endings (-o, -e, unchanged)
 * - Female surnames on -ová, -á must have vocative equal to nominative
 * - Capitalization matches input
 * - All 7 cases present and non-empty
 */
export function validateForms(
  baseToken: string,
  kind: TokenKind,
  gender: Gender,
  forms: Partial<Forms>,
): ValidationResult {
  const reasons: string[] = [];
  const baseNorm = baseToken.normalize('NFC').trim();
  const baseLow = baseNorm.toLowerCase();
  const baseStartsUpper =
    baseNorm.length > 0 &&
    baseNorm.charAt(0) === baseNorm.charAt(0).toUpperCase() &&
    baseNorm.charAt(0) !== baseNorm.charAt(0).toLowerCase();

  for (const k of CASE_KEYS) {
    const val = forms[k];
    if (typeof val !== 'string' || val.trim().length === 0) {
      reasons.push(`Missing case ${k}`);
      continue;
    }
    const clean = val.normalize('NFC').trim();
    if (!ALLOWED_CHARS_RE.test(clean)) {
      reasons.push(`Case ${k} contains disallowed characters: "${clean}"`);
    }
    if (Math.abs(clean.length - baseNorm.length) > 4) {
      reasons.push(`Case ${k} length (${clean.length}) deviates by >4 from base (${baseNorm.length})`);
    }
    if (baseStartsUpper) {
      const first = clean.charAt(0);
      if (first !== first.toUpperCase()) {
        reasons.push(`Case ${k} capitalization does not match input`);
      }
    }
  }

  if (reasons.length > 0) {
    return { valid: false, reasons };
  }

  const vocLow = forms['5']!.normalize('NFC').trim().toLowerCase();
  const nomLow = forms['1']!.normalize('NFC').trim().toLowerCase();

  // Female surnames on -ová, -á must have vocative === nominative
  if (gender === 'f' && kind === 'last' && (baseLow.endsWith('ová') || baseLow.endsWith('á'))) {
    if (vocLow !== nomLow) {
      reasons.push(`Female surname "${baseNorm}" must have vocative equal to nominative`);
    }
  }

  // Vocative ending check
  if (vocLow !== nomLow) {
    if (gender === 'm') {
      if (!/[euio]$/.test(vocLow)) {
        reasons.push(`Male vocative "${forms['5']}" does not end in -e/-u/-i/-o or remain unchanged`);
      }
    } else if (gender === 'f') {
      if (!/[oe]$/.test(vocLow)) {
        reasons.push(`Female vocative "${forms['5']}" does not end in -o/-e or remain unchanged`);
      }
    }
  }

  return { valid: reasons.length === 0, reasons };
}
