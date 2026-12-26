# ▪ pádomat

**Otevřený motor, CLI a HTTP API pro automatické skloňování českých i cizích osobních jmen.**  
*Open-source Czech name declension engine, vocative generator (5th case salutation), CLI, and REST API — local-first, MIT licensed.*

[![CI](https://github.com/stoyka95/Padomat/actions/workflows/ci.yml/badge.svg)](https://github.com/stoyka95/Padomat/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/licence-MIT-0F0F10.svg?style=flat-square)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%E2%89%A522.5-0F0F10.svg?style=flat-square)](#instalace)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-FF5A1F.svg?style=flat-square)](tsconfig.base.json)
[![Local-first](https://img.shields.io/badge/provoz-lok%C3%A1ln%C4%9B%20%C2%B7%20bez%20%C3%BA%C4%8Dtu-1F9D55.svg?style=flat-square)](#rychlý-start)

[Dokumentace API](docs/API.md) · [Nasazení & cachování](docs/DEPLOYMENT.md) · [Architektura (`TECH.md`)](TECH.md) · [Design (`DESIGN.md`)](DESIGN.md) · [Přispívání](CONTRIBUTING.md)

![Ukázka terminálu Pádomat](docs/terminal-demo.svg)

```bash
$ padomat "Tomáš Dvořák" --pad 5
pane Dvořáku
```

---

## Co Pádomat umí

| Funkce | Ukázka |
|---|---|
| **5. pád (vokativ) pro oslovení** | `Tomáš Dvořák` → `pane Dvořáku` · `Jana Nováková` → `paní Nováková` |
| **Všech 7 českých pádů** | nominativ, genitiv, dativ, akuzativ, vokativ, lokál, instrumentál |
| **Česká i zahraniční jména** | pravidlový motor bez limitu jmen + vestavěný slovník 1 400+ českých, ukrajinských, slovenských, polských, maďarských, vietnamských, balkánských, rumunských, severských, německých, anglických aj. křestních jmen; nepřechýlená ženská příjmení (`paní Garcia`, `paní Svoboda`) |
| **Akademické a vojenské tituly** | `Ing. Pavel Beneš` → `pane inženýre` / `pane inženýre Beneši` / `pane Ing. Beneši` |
| **Rozpoznání firem místo osob** | `Beta Trade, s.r.o.` → `Vážení` (mimo 5. pád chybový kód `8`) |
| **Přivlastňovací tvary** | `Tomáš Dvořák` → `Dvořákův`, `Dvořákova`, `Dvořákovy` |
| **Přesnost před pokrytím** | při nejistém rodu nebo tvaru vrací bezpečné neutrální oslovení („Dobrý den“), nikdy vymyšlený tvar |
| **Kompatibilní Legacy API + API v1** | `GET /api` (kompatibilní rozhraní pro přepnutí stávajících integrací) i moderní `POST /v1/decline` |
| **Webové Hřiště** | na `http://127.0.0.1:8787`: jméno ve všech pádech, celý seznam najednou, hotové ukázky pro Google Tabulky, Make a Zapier |
| **CSV z Excelu a CRM** | nahrajete tabulku, stáhnete ji s doplněným oslovením a sloupcem `ke kontrole` |
| **Kontrola nejistých jmen** | na `/kontrola` potvrdíte, opravíte nebo zamítnete tvary, které navrhl LLM |

---

## Rychlý start

### 1. Spuštění ze zdrojového kódu (Node.js ≥ 22.5)

```bash
git clone https://github.com/stoyka95/Padomat.git
cd Padomat
npm install
npm run build

# Naimportujte ověřený seed slovník (volitelné, doporučené)
node packages/cli/dist/index.js import data/names/seed-cs.jsonl

# Spusťte lokální server + webové Hřiště na http://127.0.0.1:8787
node packages/cli/dist/index.js serve
```

### 2. Docker

```bash
docker build -t padomat .
docker run --rm -p 8787:8787 \
  -e AUTH_MODE=static-key \
  -e PADOMAT_API_KEY=zmente-za-silny-klic \
  padomat
```

### 3. Knihovna v TypeScriptu / JavaScriptu

Jádro `@padomat/core` nemá žádné runtime závislosti ani `node:*` importy — běží v Node.js, Deno, Bunu, Cloudflare Workers i Supabase Edge Functions.

```ts
import { decline } from '@padomat/core';

const res = await decline('Ing. Pavel Beneš', { case: 5 });
console.log(res.output);     // "pane inženýre"
console.log(res.confidence); // 0.96
```

---

## Použití

### CLI

```bash
# 5. pád (výchozí)
node packages/cli/dist/index.js "Tomáš Dvořák" --pad 5
# pane Dvořáku

# Všech 7 pádů
node packages/cli/dist/index.js "Jana Nováková" --all

# Explicitní určení rodu u obourodých / cizích jmen
node packages/cli/dist/index.js "Alex Novák" --pohlavi m
# pane Nováku

# Správa lokálního slovníku a cache
node packages/cli/dist/index.js import data/names/seed-cs.jsonl
node packages/cli/dist/index.js review
node packages/cli/dist/index.js clear-cache
```

### HTTP API

Kompletní specifikace všech parametrů, chybových kódů a ukázek (curl, PowerShell, JS, Python, Make.com, Google Apps Script) je v **[docs/API.md](docs/API.md)**.

```bash
# Nové API v1 (doporučeno)
curl -X POST "http://127.0.0.1:8787/v1/decline" \
  -H "content-type: application/json" \
  -d '{"names":[{"name":"Ing. Pavel Beneš"},{"name":"Mykola Kovalenko","gender":"m"}],"case":5}'

# Legacy kompatibilní endpoint GET /api
curl -G "http://127.0.0.1:8787/api" \
  --data-urlencode "pad=5" \
  --data-urlencode "format=json" \
  --data-urlencode "jmeno=Tomáš Dvořák|Jana Nováková"
```

---

## Architektura (monorepo)

```text
packages/
  core/             čistý TypeScript motor (parse, rules, validate, pipeline, MemoryNameStore)
  llm/              fetch-only adaptéry (Gemini, Anthropic, OpenAI, OpenAI-compatible / Ollama)
  store-sqlite/     výchozí lokální úložiště nad vestavěným node:sqlite
  store-postgres/   úložiště pro PostgreSQL / Supabase
  server/           Hono HTTP server (/, /api, /v1/decline, /healthz)
  cli/              padomat (skloňování, serve, review, import, export, warmup, clear-cache)
  edge-supabase/    obal pro Supabase Edge Functions
data/               ověřený seed slovník (JSONL)
docs/               dokumentace API a ukázky
tests/compat/       testy kompatibility legacy i v1 rozhraní
```

---

## Kvalita a limity (upřímně)

- **Bez LLM** pracuje Pádomat výhradně nad lokálním slovníkem a českými pravidly. Žádná jména neopouštějí váš počítač.
- **Běžná česká i zahraniční jména** mají vysokou přesnost. U vzácných, zkomolených nebo obourodých jmen bez kontextu (např. samotné *Alex*) vrátí Pádomat nízkou jistotu a bezpečné neutrální oslovení („Dobrý den“), dokud rod neupřesníte parametrem `pohlavi` / `gender`.
- **Jak kvalitu zvýšit:** doplňte vlastní ověřené tvary přes `padomat import` / `padomat review`, nebo zapněte volitelný LLM fallback.

---

## Volitelný LLM fallback

Ve výchozím nastavení je LLM vypnutý (`PADOMAT_LLM_PROVIDER=none`). Podporovaní poskytovatelé: `gemini`, `anthropic`, `openai`, `openrouter` a `openai-compatible` (např. lokální **Ollama**, LM Studio nebo vLLM).

```bash
# OpenRouter (jeden klíč pro stovky modelů)
export PADOMAT_LLM_PROVIDER=openrouter
export PADOMAT_LLM_MODEL=google/gemini-2.0-flash-001
export PADOMAT_LLM_API_KEY=sk-or-v1-...

# Nebo lokální Ollama (100 % offline)
export PADOMAT_LLM_PROVIDER=openai-compatible
export PADOMAT_LLM_BASE_URL=http://127.0.0.1:11434/v1
export PADOMAT_LLM_MODEL=qwen2.5:7b
```

Každý výstup z LLM prochází automatickou validací tvarů a ukládá se ve stavu `review`, dokud ho ručně neschválíte.

---

## Vývoj a testy

```bash
npm run lint        # ESLint vč. kontroly čistoty @padomat/core
npm run typecheck   # TypeScript strict
npm run data:check  # Validace seed slovníku (data/names/*.jsonl)
npm test            # Jednotkové, integrační a kontraktní testy úložišť
npm run test:compat # Testy kompatibility GET /api a POST /v1/decline
npm run build       # Sestavení všech 7 balíčků
```

## Licence

MIT — viz [LICENSE](LICENSE).
