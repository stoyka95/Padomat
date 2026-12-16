import type { Forms, TitleEntry } from './types.js';

function makeForms(
  f1: string,
  f2: string,
  f3: string,
  f4: string,
  f5: string,
  f6: string,
  f7: string,
): Forms {
  return { '1': f1, '2': f2, '3': f3, '4': f4, '5': f5, '6': f6, '7': f7 };
}

const DOCTOR_M = makeForms('doktor', 'doktora', 'doktorovi', 'doktora', 'doktore', 'doktorovi', 'doktorem');
const DOCTOR_F = makeForms('doktorka', 'doktorky', 'doktorce', 'doktorku', 'doktorko', 'doktorce', 'doktorkou');

export const DEFAULT_TITLES: readonly TitleEntry[] = [
  {
    abbr: 'prof.',
    kind: 'academic',
    beforeName: true,
    rank: 100,
    forms: {
      m: makeForms('profesor', 'profesora', 'profesorovi', 'profesora', 'profesore', 'profesorovi', 'profesorem'),
      f: makeForms('profesorka', 'profesorky', 'profesorce', 'profesorku', 'profesorko', 'profesorce', 'profesorkou'),
    },
  },
  {
    abbr: 'doc.',
    kind: 'academic',
    beforeName: true,
    rank: 90,
    forms: {
      m: makeForms('docent', 'docenta', 'docentovi', 'docenta', 'docente', 'docentovi', 'docentem'),
      f: makeForms('docentka', 'docentky', 'docentce', 'docentku', 'docentko', 'docentce', 'docentkou'),
    },
  },
  {
    abbr: 'MUDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'MDDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'MVDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'JUDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'PhDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'RNDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'PharmDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'ThDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'PaedDr.',
    kind: 'academic',
    beforeName: true,
    rank: 80,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'Dr.',
    kind: 'academic',
    beforeName: true,
    rank: 75,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'Ing. arch.',
    kind: 'academic',
    beforeName: true,
    rank: 72,
    forms: {
      m: makeForms('architekt', 'architekta', 'architektovi', 'architekta', 'architekte', 'architektovi', 'architektem'),
      f: makeForms('architektka', 'architektky', 'architektce', 'architektku', 'architektko', 'architektce', 'architektkou'),
    },
  },
  {
    abbr: 'Ing.',
    kind: 'academic',
    beforeName: true,
    rank: 70,
    forms: {
      m: makeForms('inženýr', 'inženýra', 'inženýrovi', 'inženýra', 'inženýre', 'inženýrovi', 'inženýrem'),
      f: makeForms('inženýrka', 'inženýrky', 'inženýrce', 'inženýrku', 'inženýrko', 'inženýrce', 'inženýrkou'),
    },
  },
  {
    abbr: 'Mgr.',
    kind: 'academic',
    beforeName: true,
    rank: 65,
    forms: {
      m: makeForms('magistr', 'magistra', 'magistrovi', 'magistra', 'magistře', 'magistrovi', 'magistrem'),
      f: makeForms('magistra', 'magistry', 'magistře', 'magistru', 'magistro', 'magistře', 'magistrou'),
    },
  },
  {
    abbr: 'MgA.',
    kind: 'academic',
    beforeName: true,
    rank: 65,
    forms: {
      m: makeForms('magistr', 'magistra', 'magistrovi', 'magistra', 'magistře', 'magistrovi', 'magistrem'),
      f: makeForms('magistra', 'magistry', 'magistře', 'magistru', 'magistro', 'magistře', 'magistrou'),
    },
  },
  {
    abbr: 'Bc.',
    kind: 'academic',
    beforeName: true,
    rank: 50,
    forms: {
      m: makeForms('bakalář', 'bakaláře', 'bakaláři', 'bakaláře', 'bakaláři', 'bakaláři', 'bakalářem'),
      f: makeForms('bakalářka', 'bakalářky', 'bakalářce', 'bakalářku', 'bakalářko', 'bakalářce', 'bakalářkou'),
    },
  },
  {
    abbr: 'BcA.',
    kind: 'academic',
    beforeName: true,
    rank: 50,
    forms: {
      m: makeForms('bakalář', 'bakaláře', 'bakaláři', 'bakaláře', 'bakaláři', 'bakaláři', 'bakalářem'),
      f: makeForms('bakalářka', 'bakalářky', 'bakalářce', 'bakalářku', 'bakalářko', 'bakalářce', 'bakalářkou'),
    },
  },
  {
    abbr: 'Ph.D.',
    kind: 'academic',
    beforeName: false,
    rank: 82,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'Th.D.',
    kind: 'academic',
    beforeName: false,
    rank: 82,
    forms: { m: DOCTOR_M, f: DOCTOR_F },
  },
  {
    abbr: 'CSc.',
    kind: 'academic',
    beforeName: false,
    rank: 40,
    forms: {},
  },
  {
    abbr: 'DrSc.',
    kind: 'academic',
    beforeName: false,
    rank: 45,
    forms: {},
  },
  {
    abbr: 'MBA',
    kind: 'academic',
    beforeName: false,
    rank: 35,
    forms: {},
  },
  {
    abbr: 'MPA',
    kind: 'academic',
    beforeName: false,
    rank: 35,
    forms: {},
  },
  {
    abbr: 'LL.M.',
    kind: 'academic',
    beforeName: false,
    rank: 35,
    forms: {},
  },
  {
    abbr: 'DiS.',
    kind: 'academic',
    beforeName: false,
    rank: 30,
    forms: {},
  },
  {
    abbr: 'gen.',
    kind: 'military',
    beforeName: true,
    rank: 95,
    forms: {
      m: makeForms('generál', 'generála', 'generálovi', 'generála', 'generále', 'generálovi', 'generálem'),
      f: makeForms('generálka', 'generálky', 'generálce', 'generálku', 'generálko', 'generálce', 'generálkou'),
    },
  },
  {
    abbr: 'plk.',
    kind: 'military',
    beforeName: true,
    rank: 85,
    forms: {
      m: makeForms('plukovník', 'plukovníka', 'plukovníkovi', 'plukovníka', 'plukovníku', 'plukovníkovi', 'plukovníkem'),
      f: makeForms('plukovnice', 'plukovnice', 'plukovnici', 'plukovnici', 'plukovnice', 'plukovnici', 'plukovnicí'),
    },
  },
  {
    abbr: 'mjr.',
    kind: 'military',
    beforeName: true,
    rank: 78,
    forms: {
      m: makeForms('major', 'majora', 'majorovi', 'majora', 'majore', 'majorovi', 'majorem'),
      f: makeForms('majorka', 'majorky', 'majorce', 'majorku', 'majorko', 'majorce', 'majorkou'),
    },
  },
  {
    abbr: 'kpt.',
    kind: 'military',
    beforeName: true,
    rank: 74,
    forms: {
      m: makeForms('kapitán', 'kapitána', 'kapitánovi', 'kapitána', 'kapitáne', 'kapitánovi', 'kapitánem'),
      f: makeForms('kapitánka', 'kapitánky', 'kapitánce', 'kapitánku', 'kapitánko', 'kapitánce', 'kapitánkou'),
    },
  },
];

export function normalizeTitleAbbr(raw: string): string {
  return raw.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildTitleMap(titles: readonly TitleEntry[] = DEFAULT_TITLES): Map<string, TitleEntry> {
  const map = new Map<string, TitleEntry>();
  for (const t of titles) {
    const norm = normalizeTitleAbbr(t.abbr);
    map.set(norm, t);
    // Also accept version without trailing dot (e.g. "Ing" -> "Ing.")
    if (norm.endsWith('.')) {
      map.set(norm.slice(0, -1), t);
    }
  }
  return map;
}
