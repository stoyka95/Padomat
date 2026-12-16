import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { PadomatEngine, type CaseOrGender, type Gender } from '@padomat/core';
import { createLlmFromEnv } from '@padomat/llm';

interface EvalCase {
  input: string;
  case?: CaseOrGender;
  gender?: Gender | null;
  expected: string;
}

const { values } = parseArgs({
  options: {
    set: { type: 'string', default: 'tuning' },
    provider: { type: 'string' },
    model: { type: 'string' },
  },
});

const datasetPath = resolve('private-eval', `${values.set}.jsonl`);
if (!existsSync(datasetPath)) {
  console.log(`Soukromá sada "${values.set}" není v tomto prostředí k dispozici (${datasetPath}).`);
  process.exit(0);
}

const env: Record<string, string | undefined> = { ...process.env };
if (values.provider) env.PADOMAT_LLM_PROVIDER = values.provider;
if (values.model) env.PADOMAT_LLM_MODEL = values.model;

const { provider, timeoutMs } = createLlmFromEnv(env);
const engine = new PadomatEngine({ llm: provider, llmTimeoutMs: timeoutMs });

const lines = readFileSync(datasetPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));

let exact = 0;
let neutral = 0;
let wrong = 0;
const failures: Array<{ input: string; expected: string; actual: string }> = [];

for (const line of lines) {
  const item = JSON.parse(line) as EvalCase;
  const res = await engine.declineOne({ name: item.input, gender: item.gender ?? null }, item.case ?? 5);
  if (res.output === item.expected) {
    exact += 1;
  } else if (res.source === 'neutral') {
    neutral += 1;
  } else {
    wrong += 1;
    if (values.set !== 'holdout') {
      failures.push({ input: item.input, expected: item.expected, actual: res.output });
    }
  }
}

const total = lines.length || 1;
console.log(`Sada: ${values.set} (${lines.length} případů)`);
console.log(`  Přesné shody: ${exact} (${((exact / total) * 100).toFixed(2)} %)`);
console.log(`  Neutrální:    ${neutral} (${((neutral / total) * 100).toFixed(2)} %)`);
console.log(`  Chybné tvary: ${wrong} (${((wrong / total) * 100).toFixed(2)} %)`);

// Holdout never prints individual cases (AGENTS.md rule #5)
if (values.set !== 'holdout' && failures.length > 0) {
  console.log('\nUkázka selhání (max 20):');
  for (const f of failures.slice(0, 20)) {
    console.log(`  ${f.input} => "${f.actual}" (očekáváno "${f.expected}")`);
  }
}
