import type { Gender, TitleEntry } from './types.js';
import { buildTitleMap, DEFAULT_TITLES, normalizeTitleAbbr } from './titles.js';
import { normalizeInput, normalizeToken } from './normalize.js';
import { lookupFirstNameGender } from './first-names.js';

export interface ParsedName {
  raw: string;
  normalized: string;
  titlesBefore: TitleEntry[];
  titlesAfter: TitleEntry[];
  firstName?: string;
  lastName?: string;
  middleNames: string[];
  gender: Gender;
  genderConfidence: number;
}

/** Heuristic check for Czech/Slavic feminine surname endings (-ová, -ská, -cká, -ná, -lá, -tá, -dá). */
export function isFeminineSurname(token: string): boolean {
  const norm = normalizeToken(token);
  return (
    norm.length >= 4 &&
    (norm.endsWith('ová') ||
      norm.endsWith('ova') ||
      norm.endsWith('ská') ||
      norm.endsWith('cká') ||
      norm.endsWith('ná') ||
      norm.endsWith('lá') ||
      norm.endsWith('tá') ||
      norm.endsWith('dá'))
  );
}

/** Heuristic check for Czech masculine adjectival surname endings (-ý). */
export function isMasculineAdjectivalSurname(token: string): boolean {
  const norm = normalizeToken(token);
  return norm.length >= 4 && norm.endsWith('ý');
}

const FEMININE_FIRST_NAME_SUFFIXES = [
  'anna', 'iana', 'yana', 'jana', 'ina', 'yna',
  'ella', 'ela', 'etta', 'eta', 'issa', 'isa',
  'slava', 'mila', 'mira', 'iya', 'ija', 'iia',
  'inka', 'enka', 'uška', 'uska',
] as const;

/** Unambiguously feminine first-name suffixes across Czech/Slavic/European languages (after dictionary lookup). */
function hasFeminineFirstNameSuffix(token: string): boolean {
  const norm = normalizeToken(token);
  if (norm.length < 5) return false;
  return FEMININE_FIRST_NAME_SUFFIXES.some((sfx) => norm.endsWith(sfx));
}

export function parseName(
  raw: string,
  explicitGender?: Gender | null,
  titles: readonly TitleEntry[] = DEFAULT_TITLES,
  knownFirstNames?: ReadonlyMap<string, Gender>,
): ParsedName {
  const normalized = normalizeInput(raw);
  const titleMap = buildTitleMap(titles);
  const titlesBefore: TitleEntry[] = [];
  const titlesAfter: TitleEntry[] = [];

  const rawTokens = normalized.split(' ').filter(Boolean);
  const nameTokens: string[] = [];

  let i = 0;
  // 1. Extract leading titles (including multi-word like "Ing. arch.")
  while (i < rawTokens.length) {
    const twoWord =
      i + 1 < rawTokens.length
        ? normalizeTitleAbbr(`${rawTokens[i]} ${rawTokens[i + 1]}`).replace(/,$/, '')
        : '';
    if (twoWord && titleMap.has(twoWord)) {
      const entry = titleMap.get(twoWord)!;
      if (entry.beforeName) {
        titlesBefore.push(entry);
        i += 2;
        continue;
      }
    }
    const clean = normalizeTitleAbbr(rawTokens[i]!).replace(/,$/, '');
    const entry = titleMap.get(clean);
    if (entry && entry.beforeName) {
      titlesBefore.push(entry);
      i += 1;
      continue;
    }
    break;
  }

  // 2. Remaining tokens: separate trailing titles
  const remaining = rawTokens.slice(i);
  let end = remaining.length;
  while (end > 0) {
    const clean = normalizeTitleAbbr(remaining[end - 1]!).replace(/^,|,$/g, '');
    const entry = titleMap.get(clean);
    if (entry && !entry.beforeName) {
      titlesAfter.unshift(entry);
      end -= 1;
      continue;
    }
    break;
  }

  for (let k = 0; k < end; k++) {
    const cleaned = remaining[k]!.replace(/^,|,$/g, '').trim();
    if (cleaned) nameTokens.push(cleaned);
  }

  const lookupFirst = (tok: string): Gender | undefined =>
    lookupFirstNameGender(tok, knownFirstNames);

  let firstName: string | undefined;
  let lastName: string | undefined;
  const middleNames: string[] = [];

  if (nameTokens.length === 1) {
    const single = nameTokens[0]!;
    if (lookupFirst(single) && !isFeminineSurname(single)) {
      firstName = single;
    } else {
      lastName = single;
    }
  } else if (nameTokens.length === 2) {
    const [t0, t1] = [nameTokens[0]!, nameTokens[1]!];
    const g0 = lookupFirst(t0);
    const g1 = lookupFirst(t1);
    // Detect reversed order "Dvořák Tomáš" or "Nováková Jana"
    if ((!g0 && g1) || (isFeminineSurname(t0) && !isFeminineSurname(t1))) {
      firstName = t1;
      lastName = t0;
    } else {
      firstName = t0;
      lastName = t1;
    }
  } else if (nameTokens.length >= 3) {
    firstName = nameTokens[0];
    lastName = nameTokens[nameTokens.length - 1];
    middleNames.push(...nameTokens.slice(1, -1));
  }

  // Determine gender (priority: explicit param > known first name > surname > conservative fallback)
  let gender: Gender = 'fm';
  let genderConfidence = 0.4;

  if (explicitGender === 'm' || explicitGender === 'f') {
    gender = explicitGender;
    genderConfidence = 1.0;
  } else {
    const firstG = firstName ? lookupFirst(firstName) : undefined;
    const femSurname = lastName ? isFeminineSurname(lastName) : false;
    const mascAdjSurname = lastName ? isMasculineAdjectivalSurname(lastName) : false;

    if (firstG === 'm' || firstG === 'f') {
      gender = firstG;
      genderConfidence = 0.96;
      if (firstG === 'm' && femSurname) {
        gender = 'fm';
        genderConfidence = 0.5;
      } else if (firstG === 'f' && femSurname) {
        genderConfidence = 0.99;
      } else if (firstG === 'm' && mascAdjSurname) {
        genderConfidence = 0.99;
      }
    } else if (femSurname) {
      gender = 'f';
      genderConfidence = 0.97;
    } else if (mascAdjSurname) {
      gender = 'm';
      genderConfidence = 0.93;
    } else if (firstG === 'fm') {
      gender = 'fm';
      genderConfidence = 0.45;
    } else if (firstName) {
      // Unknown first name: accuracy over coverage!
      // Recognize unambiguously feminine European/Slavic suffixes (-anna, -iana, -ina, -ella, -slava, -mila, -iya...),
      // while keeping generic unknown -a names low-confidence (< 0.8) so foreign male -a names are never misgendered.
      const fn = normalizeToken(firstName);
      if (hasFeminineFirstNameSuffix(fn)) {
        gender = 'f';
        genderConfidence = 0.88;
      } else if (fn.endsWith('a')) {
        gender = 'fm';
        genderConfidence = 0.55;
      } else if (fn.endsWith('ie') || fn.endsWith('e') || fn.endsWith('y') || fn.endsWith('i')) {
        gender = 'fm';
        genderConfidence = 0.5;
      } else {
        // Unknown consonant-ending first name: slightly more likely male, but still below 0.8 threshold
        gender = 'm';
        genderConfidence = 0.72;
      }
    } else if (lastName) {
      const ln = normalizeToken(lastName);
      if (ln.endsWith('a') && !ln.endsWith('ová')) {
        gender = 'fm';
        genderConfidence = 0.5;
      } else {
        gender = 'm';
        genderConfidence = 0.72;
      }
    }
  }

  return {
    raw,
    normalized,
    titlesBefore,
    titlesAfter,
    firstName,
    lastName,
    middleNames,
    gender,
    genderConfidence,
  };
}
