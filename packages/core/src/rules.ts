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
  // -něk -> -ňk, -děk -> -ďk, -těk -> -ťk (e.g. Zdeněk -> Zdeňk, Luděk -> Luďk)
  if (low.length >= 5 && low.endsWith('něk')) {
    return { stem: `${low.slice(0, -3)}ňk`, dropped: true };
  }
  if (low.length >= 5 && low.endsWith('děk')) {
    return { stem: `${low.slice(0, -3)}ďk`, dropped: true };
  }
  if (low.length >= 5 && low.endsWith('těk')) {
    return { stem: `${low.slice(0, -3)}ťk`, dropped: true };
  }
  // -ek (Marek, Hynek, Radek, František, Vítek, Nováček, Hájek)
  if (low.length >= 4 && low.endsWith('ek')) {
    const before = low.charAt(low.length - 3);
    if (!VOWELS.has(before)) {
      return { stem: `${low.slice(0, -2)}k`, dropped: true };
    }
  }
  // -el (Pavel, Karel, Marcel -> Marcel doesn't drop, Pavel/Karel do; general rule for -vel/-rel)
  if (low.length >= 4 && (low.endsWith('vel') || low.endsWith('rel'))) {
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

function declineFemale(raw: string, kind: TokenKind): RuleResult {
  const low = raw.normalize('NFC').toLowerCase();

  // 1. Adjectival female surnames on -ová, -á (Nováková, Novotná, Pokorná)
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

  // 2. Female nouns ending in -a (Jana, Eva, Petra, Kateřina, Tereza, Lenka, Soňa)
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

  // 3. Female nouns ending in -ie (Marie, Lucie, Natálie, Julie, Amálie)
  if (low.endsWith('ie')) {
    const stem = low.slice(0, -1); // Mari-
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

  // 4. Female nouns ending in -e (Alice, Libuše, Růže)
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

  // 5. Uninflected female surnames (foreign or non-přechýlené like Novák, Smith, Dagmar, Ester)
  const unchanged: Forms = {
    '1': low,
    '2': low,
    '3': low,
    '4': low,
    '5': low,
    '6': low,
    '7': low,
  };
  return {
    forms: applyCaseToForms(raw, unchanged),
    confidence: kind === 'last' ? 0.86 : 0.72,
  };
}

function declineMale(raw: string, kind: TokenKind): RuleResult {
  const low = raw.normalize('NFC').toLowerCase();

  // 1. Masculine adjectival (-ý: Novotný, Veselý, Pokorný)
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

  // 2. Masculine soft adjectival (-í: Jiří, Kočí, Krejčí)
  if (low.endsWith('í')) {
    const stem = low;
    const forms: Forms = {
      '1': low,
      '2': `${stem}ho`,
      '3': `${stem}mu`,
      '4': `${stem}ho`,
      '5': low,
      '6': `${stem}m`,
      '7': `${stem}m`,
    };
    return {
      forms: applyCaseToForms(raw, forms),
      confidence: 0.94,
    };
  }

  // 3. Masculine -a (vzor předseda: Svoboda, Kučera, Procházka, Honza, Jirka)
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

  // 4. Masculine -o (Oto, Ivo, Bruno, Marco)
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
      confidence: 0.84,
    };
  }

  // 5. Masculine -e / -é (René, Dante)
  if (low.endsWith('e') || low.endsWith('é')) {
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
      confidence: 0.72,
    };
  }

  // 6. Foreign vowel endings (-i, -u, -y) -> lower confidence so LLM can assist if enabled
  if (endsWithAny(low, ['i', 'u', 'y', 'ó', 'ú'])) {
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
      confidence: 0.65,
    };
  }

  // 7. Masculine consonant-ending (pán / muž)
  const { stem } = dropMobileE(low);
  const lastChar = stem.charAt(stem.length - 1);
  const isCh = stem.endsWith('ch');
  const isNonVelarH = stem.endsWith('th') || stem.endsWith('ph') || stem.endsWith('sh');
  const isVelar = isCh || (VELARS.has(lastChar) && !isNonVelarH);
  const isSoft = SOFT_CONSONANTS.has(lastChar);

  // Soft stem (vzor muž: Tomáš, Beneš, Ondřej, Matěj, Aleš, Lukáš, Kříž, Němec -> Němc-)
  if (isSoft) {
    // Handle mobile -e- in -ec (Němec -> Němc-, Kadlec -> Kadlc-)
    const softStem =
      low.length >= 5 && low.endsWith('ec') && !VOWELS.has(low.charAt(low.length - 3))
        ? `${low.slice(0, -2)}c`
        : stem;
    // -ec vocative is -če (Němec -> Němče), other soft stems take -i (Tomáši, Beneši)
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
      confidence: 0.93,
    };
  }

  // Velars (k, g, h, ch: Dvořák, Novák, Marek, Zdeněk, Vojtěch) -> vocative -u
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

  // Hard consonant ending in -r: Petr -> Petře, Alexandr -> Alexandře, but Vladimír -> Vladimíre, Viktor -> Viktore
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

  // Standard hard consonant (Jan, Pavel, Jakub, Martin, Filip, Adam, David, Michal, Král -> note Král is in seed!)
  // Check if looks foreign (e.g. ends in x, w, q, or double consonant like tt, ll)
  const looksForeign = /[xwq]$/.test(low) || /(?:tt|ll|ss|nn|mm)$/.test(low);
  const voc = lastChar === 'x' ? `${stem}i` : `${stem}e`;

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
    confidence: looksForeign ? 0.68 : kind === 'first' || kind === 'last' ? 0.91 : 0.85,
  };
}

/** Rule-based declension of a single Czech/foreign name token. */
export function declineTokenByRules(token: string, kind: TokenKind, gender: Gender): RuleResult {
  if (gender === 'f') {
    return declineFemale(token, kind);
  }
  if (gender === 'm') {
    return declineMale(token, kind);
  }
  // Uncertain gender ('fm'): do not invent a gendered form, return unchanged with low confidence
  const unchanged: Forms = {
    '1': token,
    '2': token,
    '3': token,
    '4': token,
    '5': token,
    '6': token,
    '7': token,
  };
  return {
    forms: unchanged,
    confidence: 0.4,
  };
}
