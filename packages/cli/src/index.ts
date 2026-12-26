#!/usr/bin/env node
import { mkdirSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import {
  PadomatEngine,
  type CaseOrGender,
  type Gender,
  type NameTokenInput,
  type PossessiveGender,
  type TokenStatus,
  type UseGreetingOption,
  type UseTitleOption,
} from '@padomat/core';
import { createLlmFromEnv } from '@padomat/llm';
import { createApp, createDefaultHooks, startServer, type AuthMode } from '@padomat/server';
import { SqliteNameStore } from '@padomat/store-sqlite';

const CASE_NAMES: Record<number, string> = {
  1: 'nominativ',
  2: 'genitiv',
  3: 'dativ',
  4: 'akuzativ',
  5: 'vokativ',
  6: 'lokál',
  7: 'instrumentál',
};

function defaultDbPath(): string {
  return process.env.PADOMAT_DB_PATH ?? join(homedir(), '.padomat', 'padomat.sqlite');
}

function openStore(dbPath: string): SqliteNameStore {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  return new SqliteNameStore(dbPath);
}

function parseJsonlFile(filePath: string): NameTokenInput[] {
  const raw = readFileSync(filePath, 'utf8');
  const tokens: NameTokenInput[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    tokens.push(JSON.parse(trimmed) as NameTokenInput);
  }
  return tokens;
}

function printHelp(): void {
  console.log(`pádomat v0.1.0 – skloňování českých i cizích osobních jmen

Použití:
  padomat "<jméno>" [--pad 5] [--all] [--json]
  padomat serve [--host 127.0.0.1] [--port 8787]
  padomat review [--limit 20]
  padomat import <soubor.jsonl | složka>
  padomat export [--status verified]
  padomat warmup <soubor.txt>
  padomat clear-cache

Volby pro skloňování:
  --pad <0..7>          Číslo pádu (výchozí 5; 0 = rod)
  --all                 Vypíše všech 7 pádů
  --json                Výstup ve formátu JSON
  --krestni             Zahrnout křestní jméno
  --bez-prijmeni        Vynechat příjmení
  --osloveni <režim>    yes | no | with-title
  --titul <režim>       standalone | yes | no | abbr
  --pohlavi <m|f>       Upřesnění rodu
  --privlastnovaci <r>  Přivlastňovací tvar (např. muzsky-n, zensky-mn)
  --db <cesta>          Cesta k SQLite databázi`);
}

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<void> {
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    printHelp();
    return;
  }

  const subcommand = argv[0];

  if (subcommand === 'serve') {
    const { values } = parseArgs({
      args: argv.slice(1),
      options: {
        host: { type: 'string', default: process.env.PADOMAT_HOST ?? '127.0.0.1' },
        port: { type: 'string', default: process.env.PADOMAT_PORT ?? '8787' },
        db: { type: 'string', default: defaultDbPath() },
      },
    });
    const store = openStore(values.db);
    const { provider, timeoutMs } = createLlmFromEnv(process.env);
    const engine = new PadomatEngine({ store, llm: provider, llmTimeoutMs: timeoutMs });
    const authMode = (process.env.AUTH_MODE ?? 'none') as AuthMode;
    const hooks = createDefaultHooks({ authMode, staticKey: process.env.PADOMAT_API_KEY });
    const app = createApp({ engine, hooks, reviewStore: store });
    const port = Number(values.port) || 8787;

    startServer({ app, hostname: values.host, port, authMode });
    console.log(`pádomat server běží na http://${values.host}:${port} (auth=${authMode}, llm=${provider?.name ?? 'none'})`);
    return;
  }

  if (subcommand === 'import') {
    const { values, positionals } = parseArgs({
      args: argv.slice(1),
      allowPositionals: true,
      options: { db: { type: 'string', default: defaultDbPath() } },
    });
    const target = positionals[0];
    if (!target || !existsSync(target)) {
      console.error('Chyba: zadejte platnou cestu k JSONL souboru nebo adresáři.');
      process.exitCode = 1;
      return;
    }
    const store = openStore(values.db);
    try {
      const files = statSync(target).isDirectory()
        ? readdirSync(target)
            .filter((f) => f.endsWith('.jsonl'))
            .sort()
            .map((f) => join(target, f))
        : [target];
      let added = 0;
      let updated = 0;
      for (const file of files) {
        const tokens = parseJsonlFile(file);
        const res = await store.importTokens(tokens);
        added += res.added;
        updated += res.updated;
      }
      console.log(`Import dokončen (${files.length} souborů): přidáno ${added}, aktualizováno ${updated}.`);
    } finally {
      store.close();
    }
    return;
  }

  if (subcommand === 'export') {
    const { values } = parseArgs({
      args: argv.slice(1),
      options: {
        status: { type: 'string' },
        db: { type: 'string', default: defaultDbPath() },
      },
    });
    const store = openStore(values.db);
    try {
      const items = store.exportTokens(values.status as TokenStatus | undefined);
      for (const item of items) {
        console.log(JSON.stringify(item));
      }
    } finally {
      store.close();
    }
    return;
  }

  if (subcommand === 'review') {
    const { values } = parseArgs({
      args: argv.slice(1),
      options: {
        limit: { type: 'string', default: '20' },
        db: { type: 'string', default: defaultDbPath() },
      },
    });
    const store = openStore(values.db);
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const items = await store.listReview({ limit: Number(values.limit) || 20 });
      if (items.length === 0) {
        console.log('Fronta ke kontrole je prázdná.');
        return;
      }
      console.log(`${items.length} záznamů čeká na kontrolu. [a] schválit, [r] zamítnout, [s] přeskočit, [q] konec\n`);
      for (const item of items) {
        console.log(`${item.tokenNorm} (${item.kind}, ${item.gender}, zdroj=${item.source}, jistota=${item.confidence})`);
        console.log(`  1: ${item.forms['1']} | 5: ${item.forms['5']}`);
        const answer = (await rl.question('Akce [a/r/s/q]: ')).trim().toLowerCase();
        if (answer === 'q') break;
        if (answer === 'a') {
          await store.setStatus(item.id, 'verified');
          console.log('  ✓ schváleno');
        } else if (answer === 'r') {
          await store.setStatus(item.id, 'rejected');
          console.log('  × zamítnuto');
        }
      }
    } finally {
      rl.close();
      store.close();
    }
    return;
  }

  if (subcommand === 'warmup') {
    const { values, positionals } = parseArgs({
      args: argv.slice(1),
      allowPositionals: true,
      options: { db: { type: 'string', default: defaultDbPath() } },
    });
    const file = positionals[0];
    if (!file || !existsSync(file)) {
      console.error('Chyba: zadejte cestu k textovému souboru se jmény (jedno jméno na řádek).');
      process.exitCode = 1;
      return;
    }
    const store = openStore(values.db);
    const { provider, timeoutMs } = createLlmFromEnv(process.env);
    const engine = new PadomatEngine({ store, llm: provider, llmTimeoutMs: timeoutMs });
    try {
      const lines = readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const results = await engine.declineBatch(
        lines.map((name) => ({ name })),
        5,
      );
      const neutral = results.filter((r) => r.source === 'neutral').length;
      console.log(`Předehřáto ${results.length} jmen (neutrálních: ${neutral}).`);
    } finally {
      store.close();
    }
    return;
  }

  if (subcommand === 'clear-cache') {
    const { values } = parseArgs({
      args: argv.slice(1),
      options: { db: { type: 'string', default: defaultDbPath() } },
    });
    const store = openStore(values.db);
    try {
      const removed = store.clearAutoRulesCache();
      console.log(`Smazáno ${removed} automaticky nacachovaných záznamů z pravidel (ověřené a seed záznamy zůstaly zachovány).`);
    } finally {
      store.close();
    }
    return;
  }

  // Default: decline a name
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      pad: { type: 'string', default: '5' },
      all: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      krestni: { type: 'boolean', default: false },
      'bez-prijmeni': { type: 'boolean', default: false },
      osloveni: { type: 'string', default: 'yes' },
      titul: { type: 'string', default: 'standalone' },
      pohlavi: { type: 'string' },
      privlastnovaci: { type: 'string' },
      db: { type: 'string', default: defaultDbPath() },
    },
  });

  const name = positionals.join(' ').trim();
  if (!name) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const store = openStore(values.db);
  const { provider, timeoutMs } = createLlmFromEnv(process.env);
  const engine = new PadomatEngine({ store, llm: provider, llmTimeoutMs: timeoutMs });

  const declOpts = {
    useFirst: values.krestni,
    useLast: !values['bez-prijmeni'],
    useGreeting: values.osloveni as UseGreetingOption,
    useTitle: values.titul as UseTitleOption,
    possessive: (values.privlastnovaci as PossessiveGender | undefined) ?? null,
  };
  const gender = (values.pohlavi as Gender | undefined) ?? null;

  try {
    if (values.all) {
      const all = await engine.declineAllCases({ name, gender }, { ...declOpts, useFirst: true, useGreeting: 'no' });
      if (values.json) {
        console.log(JSON.stringify(all, null, 2));
      } else {
        for (const c of [1, 2, 3, 4, 5, 6, 7] as const) {
          const marker = c === 5 ? '>' : ' ';
          console.log(`${marker} ${c}  ${CASE_NAMES[c]!.padEnd(13)} ${all.cases[c].output}`);
        }
      }
      return;
    }

    const padNum = Number(values.pad);
    if (!Number.isInteger(padNum) || padNum < 0 || padNum > 7) {
      console.error('Chyba: parametr --pad musí být celé číslo 0 až 7.');
      process.exitCode = 1;
      return;
    }

    const res = await engine.declineOne({ name, gender }, padNum as CaseOrGender, declOpts);
    if (values.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(res.output);
    }
  } finally {
    store.close();
  }
}

// Run when invoked directly as CLI binary
const isMain = process.argv[1] && (process.argv[1].endsWith('index.js') || process.argv[1].endsWith('padomat'));
if (isMain) {
  runCli().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
