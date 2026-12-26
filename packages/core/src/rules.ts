import type { Forms, Gender, PossessiveForms, TokenKind } from './types.js';
import { matchCase } from './normalize.js';

export interface RuleResult {
  forms: Forms;
  possessive?: PossessiveForms;
  confidence: number;
}

const SOFT_CONSONANTS = new Set(['š', 'ž', 'č', 'ř', 'c', 'j', 'ď', 'ť', 'ň']);
const VELARS = new Set(['k', 'g', 'h']);
const VOWELS = new Set(['a', 'á', 'e', 'é', 'ě', 'i', 'í', 'o', 'ó', 'u', 'ú', 'ů', 'y', 'ý']);

function endsWithAny(s: string, suffixes: readonly string[]): boolean {
  return suffixes.some((sfx) => s.endsWith(sfx));
}

function makePossessiveMasculine(stem: string): PossessiveForms {
  return {
    'muzsky-z': `${stem}ův`,
    'muzsky-n': `${stem}ův`,
    'zensky': `${stem}ova`,
    'stredni': `${stem}ovo`,
    'muzsky-mn-z': `${stem}ovi`,
    'muzsky-mn-n': `${stem}ovy`,
    'zensky-mn': `${stem}ovy`,
    'stredni-mn': `${stem}ova`,
  };
}

function makePossessiveFeminine(stem: string): PossessiveForms {
  let pal = stem;
  if (pal.endsWith('ch')) {
    pal = `${pal.slice(0, -2)}š`;
  } else if (pal.endsWith('k')) {
    pal = `${pal.slice(0, -1)}č`;
  } else if (pal.endsWith('h') || pal.endsWith('g')) {
    pal = `${pal.slice(0, -1)}ž`;
  } else if (pal.endsWith('r')) {
    pal = `${pal.slice(0, -1)}ř`;
  } else if (pal.endsWith('c')) {
    pal = `${pal.slice(0, -1)}č`;
  }
  return {
    'muzsky-z': `${pal}in`,
    'muzsky-n': `${pal}in`,
    'zensky': `${pal}ina`,
    'stredni': `${pal}ino`,
    'muzsky-mn-z': `${pal}ini`,
    'muzsky-mn-n': `${pal}iny`,
    'zensky-mn': `${pal}iny`,
    'stredni-mn': `${pal}ina`,
  };
}

/**
 * Drop Czech mobile -e-/-ě- in masculine stems like Marek -> Mark-, Zdeněk -> Zdeňk-, Pavel -> Pavl-.
 */
function dropMobileE(low: string): { stem: string; dropped: boolean } {
  if (low.length >= 5 && low.endsWith('něk')) {
    return { stem: `${low.slice(0, -3)}ňk`, dropped: true };
  }
  if (low.length >= 5 && low.endsWith('děk')) {
    return { stem: `${low.slice(0, -3)}ďk`, dropped: true };
  }
  if (low.length >= 5 && low.endsWith('těk')) {
    return { stem: `${low.slice(0, -3)}ťk`, dropped: true };
  }
  if (low.length >= 4 && low.endsWith('ek')) {
    const before = low.charAt(low.length - 3);
    if (!VOWELS.has(before)) {
      return { stem: `${low.slice(0, -2)}k`, dropped: true };
    }
  }
  if (low.length >= 4 && (low.endsWith('vel') || low.endsWith('rel') || low.endsWith('zel'))) {
    return { stem: `${low.slice(0, -2)}l`, dropped: true };
  }
  return { stem: low, dropped: false };
}

function applyCaseToForms(template: string, forms: Forms): Forms {
  return {
    '1': matchCase(template, forms['1']),
    '2': matchCase(template, forms['2']),
    '3': matchCase(template, forms['3']),
    '4': matchCase(template, forms['4']),
    '5': matchCase(template, forms['5']),
    '6': matchCase(template, forms['6']),
    '7': matchCase(template, forms['7']),
  };
}

function applyCaseToPossessive(template: string, poss?: PossessiveForms): PossessiveForms | undefined {
  if (!poss) return undefined;
  const out: PossessiveForms = {};
  for (const [k, v] of Object.entries(poss)) {
    if (v) out[k as keyof PossessiveForms] = matchCase(template, v);
  }
  return out;
}

function makeUnchangedForms(low: string): Forms {
  return { '1': low, '2': low, '3': low, '4': low, '5': low, '6': low, '7': low };
}

function declineFemale(raw: string, kind: TokenKind): RuleResult {
  const low = raw.normalize('NFC').toLowerCase();

  // 1. Czech feminine adjectival surnames on -ová, -á (Nováková, Novotná, Pokorná)
  if (low.endsWith('ová') || (kind === 'last' && low.endsWith('á'))) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': `${stem}é`,
      '3': `${stem}é`,
      '4': `${stem}ou`,
      '5': low,
      '6': `${stem}é`,
      '7': `${stem}ou`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.97,
    };
  }

  // 2. Non-přechýlená / foreign female surnames (Svoboda, Garcia, Kovalenko, Linhart, White, Smith)
  // In Czech grammar, female surnames not ending in -ová / -á remain uninflected in all 7 cases.
  if (kind === 'last') {
    return {
      forms: applyCaseToForms(raw, makeUnchangedForms(low)),
      confidence: 0.92,
    };
  }

  // 3. Female first names ending in -a (Jana, Eva, Petra, Kateřina, Tereza, Nataliya, Olena)
  if (low.endsWith('a')) {
    const stem = low.slice(0, -1);
    const lastChar = stem.charAt(stem.length - 1);
    const isSoftStem = SOFT_CONSONANTS.has(lastChar);

    let datLoc: string;
    let gen: string;
    if (isSoftStem) {
      gen = `${stem}i`;
      datLoc = `${stem}i`;
    } else if (stem.endsWith('ch')) {
      gen = `${stem}y`;
      datLoc = `${stem.slice(0, -2)}še`;
    } else if (lastChar === 'k') {
      gen = `${stem}y`;
      datLoc = `${stem.slice(0, -1)}ce`;
    } else if (lastChar === 'h') {
      gen = `${stem}y`;
      datLoc = `${stem.slice(0, -1)}ze`;
    } else if (lastChar === 'r') {
      gen = `${stem}y`;
      datLoc = `${stem.slice(0, -1)}ře`;
    } else if (['d', 't', 'n', 'b', 'p', 'v', 'm', 'f'].includes(lastChar)) {
      gen = `${stem}y`;
      datLoc = `${stem}ě`;
    } else {
      gen = `${stem}y`;
      datLoc = `${stem}e`;
    }

    const voc = isSoftStem && (stem.endsWith('c') || stem.endsWith('j')) ? `${stem}e` : `${stem}o`;
    const forms: Forms = {
      '1': low,
      '2': gen,
      '3': datLoc,
      '4': `${stem}u`,
      '5': voc,
      '6': datLoc,
      '7': `${stem}ou`,
    };

    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveFeminine(stem)),
      confidence: 0.93,
    };
  }

  // 4. Female first names ending in -ie (Marie, Lucie, Natálie, Julie, Amálie)
  if (low.endsWith('ie')) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': low,
      '3': `${stem}i`,
      '4': `${stem}i`,
      '5': low,
      '6': `${stem}i`,
      '7': `${stem}í`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveFeminine(stem)),
      confidence: 0.94,
    };
  }

  // 5. Female first names ending in -e (Alice, Libuše, Claire, Sophie, Nicole)
  if (low.endsWith('e')) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': low,
      '3': `${stem}i`,
      '4': `${stem}i`,
      '5': low,
      '6': `${stem}i`,
      '7': `${stem}í`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.88,
    };
  }

  // 6. Uninflected female first names (Dagmar, Ester, Ingrid, Nikol, Sarah, Rachel, Elizabeth)
  return {
    forms: applyCaseToForms(raw, makeUnchangedForms(low)),
    confidence: 0.88,
  };
}

function declineMale(raw: string, kind: TokenKind): RuleResult {
  const low = raw.normalize('NFC').toLowerCase();

  // 0. Uninflected Czech/Slovak frozen surnames (ÚJČ ?id=700, ?id=703, ?id=322):
  //    -ých (Malých, Černých), -ů (Janů, Petrů), Slovak -ovie (Matejovie)
  if (
    kind === 'last' &&
    ((low.length >= 4 && low.endsWith('ých')) ||
      (low.length >= 3 && low.endsWith('ů')) ||
      (low.length >= 6 && low.endsWith('ovie')))
  ) {
    return {
      forms: applyCaseToForms(raw, makeUnchangedForms(low)),
      confidence: 0.95,
    };
  }

  // 1. Masculine Czech hard adjectival (-ý: Novotný, Veselý, Pokorný)
  if (low.endsWith('ý')) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': `${stem}ého`,
      '3': `${stem}ému`,
      '4': `${stem}ého`,
      '5': low,
      '6': `${stem}ém`,
      '7': `${stem}ým`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.96,
    };
  }

  // 1b. Polish / Slavic adjectival surnames (-ski, -cki, -dzki: Kowalski, Wiśniewski, Zielinski, Rakovski)
  //     Per ÚJČ ?id=703, declined via hard adjectival pattern (mladý); no -ův possessive.
  if (kind === 'last' && low.length >= 5 && (low.endsWith('ski') || low.endsWith('cki'))) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': `${stem}ého`,
      '3': `${stem}ému`,
      '4': `${stem}ého`,
      '5': low,
      '6': `${stem}ém`,
      '7': `${stem}ým`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.93,
    };
  }

  // 2. Masculine Czech soft adjectival (-í: Jiří, Kočí, Krejčí)
  if (low.endsWith('í')) {
    const forms: Forms = {
      '1': low,
      '2': `${low}ho`,
      '3': `${low}mu`,
      '4': `${low}ho`,
      '5': low,
      '6': `${low}m`,
      '7': `${low}m`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.94,
    };
  }

  // 3. Masculine -a (vzor předseda: Svoboda, Kučera, Procházka, Mykola, Nikita, Attila, Honza)
  if (low.endsWith('a')) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': `${stem}y`,
      '3': `${stem}ovi`,
      '4': `${stem}u`,
      '5': `${stem}o`,
      '6': `${stem}ovi`,
      '7': `${stem}ou`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
      confidence: 0.94,
    };
  }

  // 4. Masculine -o (Oto, Ivo, Dmytro, Petro, Pavlo, Marco, Kovalenko, Ševčenko)
  if (low.endsWith('o')) {
    const stem = low.slice(0, -1);
    const forms: Forms = {
      '1': low,
      '2': `${stem}a`,
      '3': `${stem}ovi`,
      '4': `${stem}a`,
      '5': low,
      '6': `${stem}ovi`,
      '7': `${stem}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
      confidence: 0.88,
    };
  }

  // 5. Masculine -e / -é / -ě (English silent -e like White, Moore, Stone;
  //    German/Italian/French -e/-é like Goethe, Lange, Dante, René;
  //    Czech -e/-ě like Nevole, Purkyně, Šebrle, Osolsobě).
  //    Per ÚJČ ?id=322, 5th case (vocative) is always equal to nominative.
  if (low.endsWith('e') || low.endsWith('é') || low.endsWith('ě')) {
    const forms: Forms = {
      '1': low,
      '2': `${low}ho`,
      '3': `${low}mu`,
      '4': `${low}ho`,
      '5': low,
      '6': `${low}m`,
      '7': `${low}m`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: kind === 'last' ? 0.88 : 0.84,
    };
  }

  // 6. Foreign vowel endings (-i, -y, -ó, -ú, -u)
  //    Consonant + -i/-y/-ó/-ú (Rossi, Murphy, Kennedy, Nagy, Szabó) follow Czech adjectival declension.
  //    Vowel + -y (Huxley, Murray, Gray) and -u are ambiguous -> lower confidence so LLM fallback can assist.
  if (endsWithAny(low, ['i', 'u', 'y', 'ó', 'ú'])) {
    const prev = low.length >= 2 ? low.charAt(low.length - 2) : '';
    const isDiphthongY = low.endsWith('y') && VOWELS.has(prev);
    const isFinalU = low.endsWith('u');
    const forms: Forms = {
      '1': low,
      '2': `${low}ho`,
      '3': `${low}mu`,
      '4': `${low}ho`,
      '5': low,
      '6': `${low}m`,
      '7': `${low}m`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: isDiphthongY || isFinalU ? 0.68 : 0.88,
    };
  }

  // 6b. English -aw (Shaw, Law, Bradshaw -> ÚJČ ?id=324: Shawa, Shawovi, vocative = Shaw)
  if (low.length >= 3 && low.endsWith('aw')) {
    const forms: Forms = {
      '1': low,
      '2': `${low}a`,
      '3': `${low}ovi`,
      '4': `${low}a`,
      '5': low,
      '6': `${low}ovi`,
      '7': `${low}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.88,
    };
  }

  // 7. Masculine consonant-ending (pán / muž)
  const { stem } = dropMobileE(low);
  const lastChar = stem.charAt(stem.length - 1);

  // Foreign soft digraphs pronounced š/č/ž (German -sch, English -sh, Hungarian -cs/-zs, Polish -cz/-sz/-rz)
  // plus multi-syllable foreign/international -s/-z patterns (-is, -es, -as, -us, -os, -ms, -ns, -rs, -ls, -aus, -tz, -ez)
  const isSoftDigraph = endsWithAny(stem, ['sch', 'sh', 'cs', 'zs', 'cz', 'sz', 'rz', 'tz']);
  const isSoftForeignSOrZ =
    low.length >= 4 &&
    /(?:is|es|as|us|os|ms|ns|rs|ls|aus|ez)$/.test(low) &&
    !low.endsWith('ss');
  const isCh = stem.endsWith('ch') && !stem.endsWith('sch');
  const isNonVelarH = stem.endsWith('th') || stem.endsWith('ph') || stem.endsWith('sh');
  const isVelar = isCh || (VELARS.has(lastChar) && !isNonVelarH);
  const isSoft = SOFT_CONSONANTS.has(lastChar) || isSoftDigraph || isSoftForeignSOrZ;

  // Soft stem (vzor muž: Tomáš, Beneš, Ondřej, Matěj, Aleš, Lukáš, Kříž, Němec, Kovács, Bush, Williams, Davis, Kraus)
  if (isSoft) {
    const softStem =
      low.length >= 5 && low.endsWith('ec') && !VOWELS.has(low.charAt(low.length - 3))
        ? `${low.slice(0, -2)}c`
        : stem;
    const voc = low.endsWith('ec') ? `${softStem.slice(0, -1)}če` : `${softStem}i`;
    const forms: Forms = {
      '1': low,
      '2': `${softStem}e`,
      '3': `${softStem}ovi`,
      '4': `${softStem}e`,
      '5': voc,
      '6': `${softStem}ovi`,
      '7': `${softStem}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(softStem)),
      confidence: isSoftDigraph || isSoftForeignSOrZ ? 0.9 : 0.93,
    };
  }

  // Ending in -x (Marx, Fox, Felix, Hendrix) -> vocative -i, gen/acc -e
  if (lastChar === 'x') {
    const forms: Forms = {
      '1': low,
      '2': `${stem}e`,
      '3': `${stem}ovi`,
      '4': `${stem}e`,
      '5': `${stem}i`,
      '6': `${stem}ovi`,
      '7': `${stem}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
      confidence: 0.88,
    };
  }

  // Velars (k, g, h, ch: Dvořák, Novák, Marek, Zdeněk, Vojtěch, Beck, Bach) -> vocative -u
  if (isVelar) {
    const forms: Forms = {
      '1': low,
      '2': `${stem}a`,
      '3': `${stem}ovi`,
      '4': `${stem}a`,
      '5': `${stem}u`,
      '6': `${stem}ovi`,
      '7': `${stem}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
      confidence: 0.94,
    };
  }

  // Hard consonant ending in -r: Petr -> Petře, Alexandr -> Alexandře, Vladimír -> Vladimíre, Miller -> Millere
  if (lastChar === 'r') {
    const prev = stem.charAt(stem.length - 2);
    const voc = !VOWELS.has(prev) ? `${stem.slice(0, -1)}ře` : `${stem}e`;
    const forms: Forms = {
      '1': low,
      '2': `${stem}a`,
      '3': `${stem}ovi`,
      '4': `${stem}a`,
      '5': voc,
      '6': `${stem}ovi`,
      '7': `${stem}em`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
      confidence: 0.92,
    };
  }

  // Standard hard consonant (Jan, Pavel, Jakub, Hoffmann, Neumann, Scott, Campbell, Grimm, Smith, Horváth)
  // Only truly irregular foreign endings (-w, -q) get reduced confidence.
  const ambiguousForeign = /[wq]$/.test(low);
  const forms: Forms = {
    '1': low,
    '2': `${stem}a`,
    '3': `${stem}ovi`,
    '4': `${stem}a`,
    '5': `${stem}e`,
    '6': `${stem}ovi`,
    '7': `${stem}em`,
  };
  return {
    forms: applyCaseToForms(raw, forms),
    possessive: applyCaseToPossessive(raw, makePossessiveMasculine(stem)),
    confidence: ambiguousForeign ? 0.68 : kind === 'first' || kind === 'last' ? 0.91 : 0.85,
  };
}

/** Unstressed particles that never decline on their own (al-Masri, Ben-Ari). */
const HYPHEN_PARTICLES = new Set(['al', 'el', 'ben', 'bin', 'ibn', 'abu', 'de', 'di', 'da', 'la', 'le', 'van', 'von', 'saint', 'st']);

/**
 * Hyphenated tokens. Both parts of a double surname decline (Novák-Dvořák -> Nováku-Dvořáku).
 * Hyphenated first names differ by origin (Anna-Marie vs. Jean-Pierre), so their confidence stays below the threshold.
 */
function declineHyphenated(token: string, kind: TokenKind, gender: Gender): RuleResult {
  const parts = token.split('-');
  const results = parts.map((part, i) =>
    i < parts.length - 1 && (kind === 'first' || HYPHEN_PARTICLES.has(part.toLowerCase()))
      ? { forms: makeUnchangedForms(part), confidence: 1 }
      : declineTokenByRules(part, kind, gender),
  );
  const join = (c: keyof Forms): string => results.map((r) => r.forms[c]).join('-');
  const confidence = Math.min(...results.map((r) => r.confidence));
  return {
    forms: { '1': join('1'), '2': join('2'), '3': join('3'), '4': join('4'), '5': join('5'), '6': join('6'), '7': join('7') },
    confidence: kind === 'first' ? Math.min(confidence, 0.7) : confidence,
  };
}

/** Rule-based declension of a single Czech/foreign name token. */
export function declineTokenByRules(token: string, kind: TokenKind, gender: Gender): RuleResult {
  if (gender !== 'fm' && /^[^-]+(?:-[^-]+)+$/.test(token)) {
    return declineHyphenated(token, kind, gender);
  }
  if (gender === 'f') {
    return declineFemale(token, kind);
  }
  if (gender === 'm') {
    return declineMale(token, kind);
  }
  const unchanged: Forms = makeUnchangedForms(token);
  return {
    forms: unchanged,
    confidence: 0.4,
  };
}
