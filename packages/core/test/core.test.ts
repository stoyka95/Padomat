import { describe, expect, it } from 'vitest';
import {
  MemoryNameStore,
  PadomatEngine,
  decline,
  declineTokenByRules,
  isCompany,
  parseName,
  validateForms,
  type LlmProvider,
} from '@padomat/core';
import { runNameStoreContractTests } from './store-contract.js';

runNameStoreContractTests('MemoryNameStore', async () => ({
  store: new MemoryNameStore(),
}));

describe('@padomat/core rules & vocative examples', () => {
  it.each([
    ['Petr', 'first', 'm', 'Petře'],
    ['Jan', 'first', 'm', 'Jane'],
    ['Pavel', 'first', 'm', 'Pavle'],
    ['Tomáš', 'first', 'm', 'Tomáši'],
    ['Dvořák', 'last', 'm', 'Dvořáku'],
    ['Beneš', 'last', 'm', 'Beneši'],
    ['Zdeněk', 'first', 'm', 'Zdeňku'],
    ['Marek', 'first', 'm', 'Marku'],
    ['Svoboda', 'last', 'm', 'Svobodo'],
    ['Jana', 'first', 'f', 'Jano'],
    ['Eva', 'first', 'f', 'Evo'],
    ['Nováková', 'last', 'f', 'Nováková'],
    ['Novotný', 'last', 'm', 'Novotný'],
  ] as const)('declines %s (%s, %s) -> 5th case %s', (tok, kind, gender, expected) => {
    const res = declineTokenByRules(tok, kind, gender);
    expect(res.forms['5']).toBe(expected);
    expect(validateForms(tok, kind, gender, res.forms).valid).toBe(true);
  });

  it('produces all 7 cases for Nováková and Dvořák', () => {
    const f = declineTokenByRules('Nováková', 'last', 'f').forms;
    expect(f).toEqual({
      '1': 'Nováková',
      '2': 'Novákové',
      '3': 'Novákové',
      '4': 'Novákovou',
      '5': 'Nováková',
      '6': 'Novákové',
      '7': 'Novákovou',
    });

    const m = declineTokenByRules('Dvořák', 'last', 'm').forms;
    expect(m).toEqual({
      '1': 'Dvořák',
      '2': 'Dvořáka',
      '3': 'Dvořákovi',
      '4': 'Dvořáka',
      '5': 'Dvořáku',
      '6': 'Dvořákovi',
      '7': 'Dvořákem',
    });
  });

  it('produces possessive forms', () => {
    const m = declineTokenByRules('Dvořák', 'last', 'm');
    expect(m.possessive?.['muzsky-n']).toBe('Dvořákův');
    expect(m.possessive?.['zensky-mn']).toBe('Dvořákovy');
  });
});

describe('@padomat/core parser & company detection', () => {
  it('detects reversed name order and titles', () => {
    const reversed = parseName('Dvořák Tomáš');
    expect(reversed.firstName).toBe('Tomáš');
    expect(reversed.lastName).toBe('Dvořák');
    expect(reversed.gender).toBe('m');

    const withTitles = parseName('Ing. Pavel Beneš, Ph.D.');
    expect(withTitles.titlesBefore.map((t) => t.abbr)).toEqual(['Ing.']);
    expect(withTitles.titlesAfter.map((t) => t.abbr)).toEqual(['Ph.D.']);
    expect(withTitles.firstName).toBe('Pavel');
    expect(withTitles.lastName).toBe('Beneš');
  });

  it('detects companies vs persons', () => {
    expect(isCompany('Beta Trade, s.r.o.')).toBe(true);
    expect(isCompany('Alfa Invest a. s.')).toBe(true);
    expect(isCompany('Tomáš Dvořák')).toBe(false);
  });
});

describe('@padomat/core validation & pipeline', () => {
  it('rejects invalid female -ová vocative', () => {
    const res = validateForms('Nováková', 'last', 'f', {
      '1': 'Nováková',
      '2': 'Novákové',
      '3': 'Novákové',
      '4': 'Novákovou',
      '5': 'Novákovo',
      '6': 'Novákové',
      '7': 'Novákovou',
    });
    expect(res.valid).toBe(false);
  });

  it('returns neutral greeting on ambiguous unisex name without gender hint', async () => {
    const res = await decline('Alex', { case: 5 });
    expect(res.source).toBe('neutral');
    expect(res.output).toBe('Dobrý den');
    expect(res.gender).toBe('fm');
  });

  it('recognizes international male names ending in -a (Ukrainian, Hungarian, English, Italian)', async () => {
    const samples: Array<[string, string]> = [
      ['Mykola Kovalenko', 'pane Kovalenko'],
      ['Mykola Svoboda', 'pane Svobodo'],
      ['Nikita Novák', 'pane Nováku'],
      ['Attila Horváth', 'pane Horváthe'],
      ['Joshua Miller', 'pane Millere'],
      ['Luca Rossi', 'pane Rossi'],
    ];
    for (const [name, expected] of samples) {
      const res = await decline(name, { case: 5, options: { minConfidence: 0.65 } });
      expect(res.gender).toBe('m');
      expect(res.output).toBe(expected);
    }

    const withFirst = await decline('Mykola Svoboda', { case: 5, options: { useFirst: true } });
    expect(withFirst.gender).toBe('m');
    expect(withFirst.output).toBe('pane Mykolo Svobodo');
  });

  it('recognizes Ukrainian & international female names and diacritic-less Czech names', async () => {
    expect((await decline('Olena Kovalenko', { case: 5 })).gender).toBe('f');
    expect((await decline('Tetyana Melnyk', { case: 5 })).gender).toBe('f');
    expect((await decline('Tomas Dvorak', { case: 5 })).gender).toBe('m');
    expect((await decline('Katerina Novakova', { case: 5 })).gender).toBe('f');
  });

  it('does not misgender unknown foreign -a names as female without gender hint', async () => {
    const unknown = await decline('Xalora Kovalenko', { case: 5 });
    expect(unknown.source).toBe('neutral');
    expect(unknown.output).toBe('Dobrý den');

    const withHint = await decline('Xalora Kovalenko', { case: 5, gender: 'm' });
    expect(withHint.gender).toBe('m');
    expect(withHint.output).toBe('pane Kovalenko');
  });

  it('declines foreign male surnames (-e, -nn/-ll/-tt, -i/-y, -cs/-sh/-sch/-x) with default minConfidence', async () => {
    const samples: Array<[string, string]> = [
      ['John Moore', 'pane Moore'],
      ['John Stone', 'pane Stone'],
      ['Martin Lange', 'pane Lange'],
      ['Karl Hoffmann', 'pane Hoffmanne'],
      ['Hans Neumann', 'pane Neumanne'],
      ['David Scott', 'pane Scotte'],
      ['Robert Campbell', 'pane Campbelle'],
      ['Marco Rossi', 'pane Rossi'],
      ['Patrick Murphy', 'pane Murphy'],
      ['Piotr Kowalski', 'pane Kowalski'],
      ['László Kovács', 'pane Kovácsi'],
      ['George Bush', 'pane Bushi'],
      ['Karl Marx', 'pane Marxi'],
    ];
    for (const [name, expected] of samples) {
      const res = await decline(name, { case: 5 });
      expect(res.source).not.toBe('neutral');
      expect(res.gender).toBe('m');
      expect(res.output).toBe(expected);
    }
  });

  it('keeps non-přechýlená and foreign female surnames uninflected (incl. -a endings)', async () => {
    const samples: Array<[string, string]> = [
      ['Nataliya Svoboda', 'paní Svoboda'],
      ['Elena Garcia', 'paní Garcia'],
      ['Olena Kovalenko', 'paní Kovalenko'],
      ['Sarah Moore', 'paní Moore'],
      ['Markéta Novák', 'paní Novák'],
    ];
    for (const [name, expected] of samples) {
      const res = await decline(name, { case: 5 });
      expect(res.gender).toBe('f');
      expect(res.output).toBe(expected);
    }
  });

  it('recognizes double-letter spelling variants and unambiguous feminine suffixes without misgendering male names', async () => {
    const femaleVariants: Array<[string, string]> = [
      ['Marianna Svoboda', 'paní Marianno Svoboda'],
      ['Lilianna Novák', 'paní Lilianno Novák'],
      ['Svetoslava Kovalenko', 'paní Svetoslavo Kovalenko'],
      ['Antonella Rossi', 'paní Antonello Rossi'],
      ['Vasilina Melnyk', 'paní Vasilino Melnyk'],
    ];
    for (const [name, expected] of femaleVariants) {
      const res = await decline(name, { case: 5, options: { useFirst: true } });
      expect(res.gender).toBe('f');
      expect(res.output).toBe(expected);
    }

    // Male -ija name in dictionary still resolves to male
    const maleIlija = await decline('Ilija Novák', { case: 5 });
    expect(maleIlija.gender).toBe('m');
    expect(maleIlija.output).toBe('pane Nováku');
  });

  it('applies ÚJČ rules for -ých/-ů, -ovie, Slavic -ski, -ě, -aw, -zel, and soft foreign -s/-z', async () => {
    const cases: Array<[string, string]> = [
      ['Petr Malých', 'pane Malých'],
      ['Jana Malých', 'paní Malých'],
      ['Jan Janů', 'pane Janů'],
      ['Peter Matejovie', 'pane Matejovie'],
      ['Jan Purkyně', 'pane Purkyně'],
      ['George Shaw', 'pane Shaw'],
      ['Jan Kozel', 'pane Kozle'],
      ['David Williams', 'pane Williamsi'],
      ['Tom Jones', 'pane Jonesi'],
      ['John Davis', 'pane Davisi'],
      ['Jan Kraus', 'pane Krausi'],
      ['Pierre Boulez', 'pane Boulezi'],
      ['Hans Schultz', 'pane Schultzi'],
    ];
    for (const [name, expected] of cases) {
      const res = await decline(name, { case: 5 });
      expect(res.output).toBe(expected);
    }

    // Polish/Slavic -ski uses hard adjectival declension (Kowalského / Kowalski / Kowalským)
    const kowalski = declineTokenByRules('Kowalski', 'last', 'm');
    expect(kowalski.forms['2']).toBe('Kowalského');
    expect(kowalski.forms['5']).toBe('Kowalski');
    expect(kowalski.forms['7']).toBe('Kowalským');
    expect(kowalski.possessive).toBeUndefined();
  });

  it('uses LLM fallback for low-confidence foreign surname and saves as review', async () => {
    const store = new MemoryNameStore();
    const mockLlm: LlmProvider = {
      name: 'mock',
      model: 'mock-1',
      async generate() {
        return {
          json: {
            gender: 'm',
            forms: {
              '1': 'Huxley',
              '2': 'Huxleyho',
              '3': 'Huxleymu',
              '4': 'Huxleyho',
              '5': 'Huxley',
              '6': 'Huxleym',
              '7': 'Huxleym',
            },
            confidence: 0.9,
          },
          usage: { inputTokens: 20, outputTokens: 30 },
        };
      },
    };

    const engine = new PadomatEngine({ store, llm: mockLlm });
    const res = await engine.declineOne({ name: 'Tomáš Huxley', gender: 'm' }, 5);
    expect(res.output).toBe('pane Huxley');
    expect(res.source).toBe('llm');
    expect(res.needsReview).toBe(true);

    const queue = await store.listReview();
    expect(queue).toHaveLength(1);
    expect(queue[0]?.tokenNorm).toBe('huxley');
    expect(queue[0]?.status).toBe('review');
  });
});
