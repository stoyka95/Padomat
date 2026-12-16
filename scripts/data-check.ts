import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { normalizeToken, validateForms, type NameTokenInput } from '@padomat/core';

const dataDir = resolve('data/names');
const files = readdirSync(dataDir).filter((f) => f.endsWith('.jsonl')).sort();

let total = 0;
let errors = 0;
const seen = new Set<string>();

for (const file of files) {
  const fullPath = join(dataDir, file);
  const lines = readFileSync(fullPath, 'utf8').split(/\r?\n/);

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    total += 1;

    let entry: NameTokenInput;
    try {
      entry = JSON.parse(trimmed) as NameTokenInput;
    } catch (err) {
      console.error(`${file}:${idx + 1} – neplatný JSON: ${(err as Error).message}`);
      errors += 1;
      return;
    }

    if (!entry.tokenNorm || !['first', 'last'].includes(entry.kind) || !['m', 'f', 'fm'].includes(entry.gender)) {
      console.error(`${file}:${idx + 1} – chybí nebo je neplatný tokenNorm/kind/gender`);
      errors += 1;
      return;
    }

    const norm = normalizeToken(entry.tokenNorm);
    if (norm !== entry.tokenNorm) {
      console.error(`${file}:${idx + 1} – tokenNorm "${entry.tokenNorm}" není normalizovaný ("${norm}")`);
      errors += 1;
    }

    const key = `${norm}|${entry.kind}|${entry.gender}`;
    if (seen.has(key)) {
      console.error(`${file}:${idx + 1} – duplicitní klíč ${key}`);
      errors += 1;
    }
    seen.add(key);

    const check = validateForms(entry.forms['1'] ?? entry.tokenNorm, entry.kind, entry.gender, entry.forms);
    if (!check.valid) {
      console.error(`${file}:${idx + 1} (${key}) – neplatné tvary: ${check.reasons.join('; ')}`);
      errors += 1;
    }
  });
}

if (errors > 0) {
  console.error(`\nValidace selhala: ${errors} chyb v ${total} záznamech.`);
  process.exit(1);
}

console.log(`OK: ověřeno ${total} záznamů v ${files.length} souborech.`);
