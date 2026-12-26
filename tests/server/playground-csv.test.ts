import { describe, expect, it } from 'vitest';
import { CSV_JS } from '../../packages/server/src/playground-csv.js';

interface CsvHelpers {
  decodeCsv(buffer: ArrayBuffer): string;
  parseCsv(text: string): { rows: string[][]; delimiter: string };
  toCsv(rows: string[][], delimiter: string): string;
  guessColumns(rows: string[][]): { header: boolean; first: number; last: number };
}

// The helpers ship to the browser as text, so evaluate exactly what is shipped
const csv = new Function(`${CSV_JS}; return { decodeCsv, parseCsv, toCsv, guessColumns };`)() as CsvHelpers;

describe('playground CSV helpers', () => {
  it('reads both UTF-8 and the windows-1250 files Czech Excel saves', () => {
    const utf8 = new TextEncoder().encode('Dvořák');
    const cp1250 = new Uint8Array([0x44, 0x76, 0x6f, 0xf8, 0xe1, 0x6b]);
    expect(csv.decodeCsv(utf8.buffer as ArrayBuffer)).toBe('Dvořák');
    expect(csv.decodeCsv(cp1250.buffer as ArrayBuffer)).toBe('Dvořák');
  });

  it('parses quotes, delimiters and line breaks inside cells', () => {
    const { rows, delimiter } = csv.parseCsv('\uFEFFJméno;Poznámka\r\n"Novák; Jan";"řekl ""ahoj""\nznovu"\r\n\r\n;\r\n');
    expect(delimiter).toBe(';');
    expect(rows).toEqual([
      ['Jméno', 'Poznámka'],
      ['Novák; Jan', 'řekl "ahoj"\nznovu'],
    ]);
    expect(csv.parseCsv('a,b\n1,2').delimiter).toBe(',');
    expect(csv.parseCsv('a\tb\n1\t2').delimiter).toBe('\t');
  });

  it('round-trips through toCsv', () => {
    const rows = [['a;b', 'c"d'], ['e\nf', 'ž']];
    expect(csv.parseCsv(csv.toCsv(rows, ';')).rows).toEqual(rows);
  });

  it('finds name columns by header, with or without diacritics', () => {
    expect(csv.guessColumns([['ID', 'Jméno', 'Příjmení']])).toEqual({ header: true, first: 1, last: 2 });
    expect(csv.guessColumns([['email', 'first_name', 'last_name']])).toEqual({ header: true, first: 1, last: 2 });
    expect(csv.guessColumns([['Jméno a příjmení', 'Město']])).toEqual({ header: true, first: 0, last: -1 });
    expect(csv.guessColumns([['Tomáš Dvořák']])).toEqual({ header: false, first: 0, last: -1 });
  });
});
