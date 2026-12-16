import type { Gender, TitleEntry } from './types.js';
import { buildTitleMap, DEFAULT_TITLES, normalizeTitleAbbr } from './titles.js';
import { normalizeInput, normalizeToken } from './normalize.js';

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

/** Built-in compact set of unambiguous common Czech & international first names for parsing & gender detection. */
const BUILTIN_FIRST_NAMES: ReadonlyMap<string, Gender> = new Map<string, Gender>([
  // Common Czech male first names
  ['adam', 'm'], ['aleš', 'm'], ['alexandr', 'm'], ['antonín', 'm'], ['bedřich', 'm'],
  ['bohumil', 'm'], ['bohuslav', 'm'], ['břetislav', 'm'], ['daniel', 'm'], ['david', 'm'],
  ['dominik', 'm'], ['dušan', 'm'], ['eduard', 'm'], ['emil', 'm'], ['filip', 'm'],
  ['františek', 'm'], ['honza', 'm'], ['hynek', 'm'], ['igor', 'm'], ['ivan', 'm'],
  ['ivo', 'm'], ['jakub', 'm'], ['jan', 'm'], ['jáchym', 'm'], ['jaromír', 'm'],
  ['jaroslav', 'm'], ['jindřich', 'm'], ['jirka', 'm'], ['jiří', 'm'], ['josef', 'm'],
  ['kamil', 'm'], ['karel', 'm'], ['kryštof', 'm'], ['ladislav', 'm'], ['leoš', 'm'],
  ['libor', 'm'], ['lubomír', 'm'], ['luboš', 'm'], ['luděk', 'm'], ['ludvík', 'm'],
  ['lukáš', 'm'], ['marek', 'm'], ['martin', 'm'], ['matěj', 'm'], ['matouš', 'm'],
  ['michal', 'm'], ['milan', 'm'], ['miloš', 'm'], ['miroslav', 'm'], ['oldřich', 'm'],
  ['oleg', 'm'], ['ondřej', 'm'], ['otakar', 'm'], ['oto', 'm'], ['patrik', 'm'],
  ['pavel', 'm'], ['petr', 'm'], ['přemysl', 'm'], ['radek', 'm'], ['radim', 'm'],
  ['radovan', 'm'], ['rené', 'fm'], ['richard', 'm'], ['robert', 'm'], ['roman', 'm'],
  ['rostislav', 'm'], ['rudolf', 'm'], ['samuel', 'm'], ['stanislav', 'm'], ['štěpán', 'm'],
  ['šimon', 'm'], ['tadeáš', 'm'], ['tomáš', 'm'], ['václav', 'm'], ['viktor', 'm'],
  ['vilém', 'm'], ['vít', 'm'], ['vítek', 'm'], ['vladimír', 'm'], ['vladislav', 'm'],
  ['vlastimil', 'm'], ['vojtěch', 'm'], ['vratislav', 'm'], ['zbyněk', 'm'], ['zdeněk', 'm'],
  // Common Czech female first names
  ['adéla', 'f'], ['alena', 'f'], ['alice', 'f'], ['amálie', 'f'], ['andrea', 'f'],
  ['aneta', 'f'], ['anežka', 'f'], ['anna', 'f'], ['barbora', 'f'], ['beáta', 'f'],
  ['blanka', 'f'], ['božena', 'f'], ['dagmar', 'f'], ['dana', 'f'], ['daniela', 'f'],
  ['denisa', 'f'], ['diana', 'f'], ['dominika', 'f'], ['eliška', 'f'], ['ema', 'f'],
  ['emílie', 'f'], ['ester', 'f'], ['eva', 'f'], ['gabriela', 'f'], ['hana', 'f'],
  ['helena', 'f'], ['ilona', 'f'], ['irena', 'f'], ['iva', 'f'], ['ivana', 'f'],
  ['iveta', 'f'], ['jana', 'f'], ['jarmila', 'f'], ['jaroslava', 'f'], ['jiřina', 'f'],
  ['jitka', 'f'], ['johana', 'f'], ['julie', 'f'], ['kamila', 'f'], ['karolína', 'f'],
  ['kateřina', 'f'], ['klára', 'f'], ['kristýna', 'f'], ['květa', 'f'], ['lada', 'f'],
  ['laura', 'f'], ['lenka', 'f'], ['leona', 'f'], ['libuše', 'f'], ['linda', 'f'],
  ['lucie', 'f'], ['ludmila', 'f'], ['magdaléna', 'f'], ['marcela', 'f'], ['marie', 'f'],
  ['markéta', 'f'], ['marta', 'f'], ['martina', 'f'], ['michaela', 'f'], ['milada', 'f'],
  ['milena', 'f'], ['miloslava', 'f'], ['miluše', 'f'], ['miroslava', 'f'], ['monika', 'f'],
  ['naděžda', 'f'], ['natálie', 'f'], ['nela', 'f'], ['nikola', 'fm'], ['olga', 'f'],
  ['pavlína', 'f'], ['petra', 'f'], ['radka', 'f'], ['renata', 'f'], ['romana', 'f'],
  ['růžena', 'f'], ['sabina', 'f'], ['sára', 'f'], ['simona', 'f'], ['soňa', 'f'],
  ['stanislava', 'f'], ['stela', 'f'], ['šárka', 'f'], ['štěpánka', 'f'], ['tereza', 'f'],
  ['václava', 'f'], ['vendula', 'f'], ['věra', 'f'], ['veronika', 'f'], ['viktorie', 'f'],
  ['vladimíra', 'f'], ['vlasta', 'f'], ['zdeňka', 'f'], ['zuzana', 'f'], ['žaneta', 'f'],
  // Ambiguous / unisex names
  ['alex', 'fm'], ['saša', 'fm'], ['michel', 'fm'], ['nicolle', 'f'], ['kim', 'fm'],
  ['robin', 'fm'], ['andrea', 'f'], ['dominik', 'm'],
]);

/** Heuristic check for Czech feminine surname endings (-ová, -á, -ská, -cká). */
export function isFeminineSurname(token: string): boolean {
  const norm = normalizeToken(token);
  return norm.length >= 4 && (norm.endsWith('ová') || norm.endsWith('ská') || norm.endsWith('cká') || norm.endsWith('ná') || norm.endsWith('lá') || norm.endsWith('tá') || norm.endsWith('dá'));
}

/** Heuristic check for Czech masculine adjectival surname endings (-ý). */
export function isMasculineAdjectivalSurname(token: string): boolean {
  const norm = normalizeToken(token);
  return norm.length >= 4 && norm.endsWith('ý');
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

  // Split by whitespace while keeping commas attached to detect post-name titles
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

  const lookupFirst = (tok: string): Gender | undefined => {
    const norm = normalizeToken(tok);
    return knownFirstNames?.get(norm) ?? BUILTIN_FIRST_NAMES.get(norm);
  };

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

  // Determine gender (priority: explicit param > first name > surname > fallback)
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
      // Cross-check with surname for extra confidence or conflict
      if (firstG === 'm' && femSurname) {
        gender = 'fm';
        genderConfidence = 0.5;
      } else if (firstG === 'f' && femSurname) {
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
      const fn = normalizeToken(firstName);
      if (fn.endsWith('a') && !['honza', 'jirka', 'míra', 'péťa', 'tomas', 'luca', 'nikola', 'saša'].includes(fn)) {
        gender = 'f';
        genderConfidence = 0.82;
      } else if (fn.endsWith('ie') || fn.endsWith('e')) {
        gender = 'fm';
        genderConfidence = 0.55;
      } else {
        gender = 'm';
        genderConfidence = 0.78;
      }
    } else if (lastName) {
      const ln = normalizeToken(lastName);
      if (ln.endsWith('a') && !ln.endsWith('ová')) {
        // Could be male surname like Svoboda or female first/last name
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
