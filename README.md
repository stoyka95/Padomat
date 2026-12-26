# pádomat

**Skloňuje česká i cizí jména do všech sedmi pádů. Hlavně do pátého, abyste mohli napsat „Dobrý den, pane Dvořáku“.**

Web, HTTP API, příkazová řádka a knihovna pro TypeScript. Běží u vás, bez účtu a bez poplatků.

*Open-source Czech name declension: vocative salutations and all 7 cases. Web app, REST API, CLI and TypeScript library. Local-first, MIT licensed.*

[![CI](https://github.com/stoyka95/Padomat/actions/workflows/ci.yml/badge.svg)](https://github.com/stoyka95/Padomat/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-1B0F3B.svg?style=flat-square)](LICENSE)
[![Node.js 22.13 nebo novější](https://img.shields.io/badge/node-%E2%89%A522.13-1B0F3B.svg?style=flat-square)](#rychlý-start)

### [Vyzkoušet na padomat.vercel.app](https://padomat.vercel.app)

[![Úvodní obrazovka Pádomatu: obří nápis Tomáši Dvořáku, pod ním pole pro jméno a sedm barevných tlačítek pro sedm pádů](docs/images/web.png)](https://padomat.vercel.app)

**Obsah:** [Co umí](#co-pádomat-umí), [Rychlý start](#rychlý-start), [Použití](#použití), [Nasazení](#nasazení), [Kvalita a limity](#kvalita-a-limity), [Jazykový model](#volitelný-jazykový-model), [Vývoj](#vývoj-a-testy)

## Co Pádomat umí

| Funkce | Ukázka |
|---|---|
| **Oslovení v 5. pádu** | `Tomáš Dvořák` → `pane Dvořáku`<br>`Jana Nováková` → `paní Nováková` |
| **Všech 7 pádů** | `Tomáš Dvořák`, `Tomáše Dvořáka`, `Tomášovi Dvořákovi`, … |
| **Česká i cizí jména** | `Mykola Kovalenko` → `pane Kovalenko`<br>`Elena Garcia` → `paní Garcia` |
| **Tituly** | `Ing. Pavel Beneš` → `pane inženýre`, `pane inženýre Beneši` nebo `pane Ing. Beneši` |
| **Firmy místo osob** | `Beta Trade, s.r.o.` → `Vážení` |
| **Přivlastňovací tvary** | `Tomáš Dvořák` → `Dvořákův`, `Dvořákova`, `Dvořákovy` |
| **Radši nic než chyba** | `Alex` → `Dobrý den`, protože není jasné, zda jde o muže, nebo ženu |

Rod pozná podle více než 2 500 křestních jmen (českých, slovenských, ukrajinských, polských, vietnamských a dalších) a podle tvaru příjmení. Když rod znáte, pošlete ho a výsledek bude jistější.

### Celý seznam najednou

Na webu vložíte jména pod sebe, nebo nahrajete CSV z Excelu či CRM (UTF-8 i windows-1250). Soubor stáhnete zpět s doplněným oslovením, rodem a sloupcem `ke kontrole`. Soubor zůstává v prohlížeči, na server jdou jen jména.

![Seznam pěti jmen, vedle něj hotová oslovení a pod nimi jméno Tomáš Dvořák ve všech sedmi pádech](docs/images/seznam.png)

## Rychlý start

### 1. Na vlastním počítači

Potřebujete [Node.js](https://nodejs.org) 22.13 nebo novější.

```bash
git clone https://github.com/stoyka95/Padomat.git
cd Padomat
npm install
npm run build
npm link -w @padomat/cli       # zpřístupní příkaz padomat

padomat import data/names      # načte slovník (doporučeno)
padomat serve                  # web a API na http://127.0.0.1:8787
```

Nechcete-li nic instalovat globálně, vynechte `npm link` a místo `padomat` pište `node packages/cli/dist/index.js`.

### 2. V Dockeru

```bash
docker build -t padomat .
docker run -d --name padomat -p 127.0.0.1:8787:8787 \
  -v padomat_data:/data \
  -e PADOMAT_API_KEY=zmente-za-silny-klic \
  padomat

docker exec padomat node packages/cli/dist/index.js import data/names
```

V Dockeru je klíč povinný. Zadejte ho na webu do pole **Klíč k API**, v API ho posílejte v hlavičce `Authorization: Bearer <klíč>`.

### 3. Jako knihovna

Balíčky zatím nejsou na npm. Do svého projektu je přidáte ze staženého a sestaveného repozitáře:

```bash
npm install ../Padomat/packages/core
```

```ts
import { decline } from '@padomat/core';

const res = await decline('Ing. Pavel Beneš', { case: 5 });
console.log(res.output);     // "pane inženýre"
console.log(res.confidence); // 0.96
```

`@padomat/core` nemá žádné závislosti a používá jen webové standardy, takže není vázaný na Node.js.

## Použití

### Příkazová řádka

```console
$ padomat "Tomáš Dvořák"
pane Dvořáku

$ padomat "Alex Novák" --pohlavi m
pane Nováku

$ padomat "Ing. Pavel Beneš" --titul yes
pane inženýre Beneši

$ padomat "Jana Nováková" --all
  1  nominativ     Jana Nováková
  2  genitiv       Jany Novákové
  3  dativ         Janě Novákové
  4  akuzativ      Janu Novákovou
> 5  vokativ       Jano Nováková
  6  lokál         Janě Novákové
  7  instrumentál  Janou Novákovou
```

Node.js 22 vypíše navíc upozornění `ExperimentalWarning: SQLite`. Je neškodné.

Další příkazy (`review`, `import`, `export`, `warmup`, `clear-cache`) popisuje [přehled CLI](docs/API.md#přehled-příkazů-cli), všechny volby vypíše `padomat --help`.

### HTTP API

```bash
curl -X POST "http://127.0.0.1:8787/v1/decline" \
  -H "content-type: application/json" \
  -d '{"names":[{"name":"Tomáš Dvořák"},{"name":"Mykola Kovalenko","gender":"m"}],"case":5}'
```

Ke každému jménu dostanete oslovení (`output`), rod, jistotu od 0 do 1 a příznak `needs_review`. Najednou pošlete až 500 jmen.

Přecházíte ze služby sklonovani-jmen.cz? Starší `GET /api` má stejné parametry, stačí změnit adresu a klíč:

```bash
curl -G "http://127.0.0.1:8787/api" \
  --data-urlencode "pad=5" \
  --data-urlencode "jmeno=Tomáš Dvořák|Jana Nováková"
# pane Dvořáku|paní Nováková
```

### Google Tabulky, Make, Zapier a další

Hotové ukázky ke zkopírování jsou na webu v části **Napojte ho, kam potřebujete** a v dokumentaci:
[Google Tabulky](docs/API.md#google-tabulky-apps-script), [Make](docs/API.md#makecom), [Zapier](docs/API.md#zapier), [JavaScript](docs/API.md#typescript--javascript-fetch), [Python](docs/API.md#python-requests), [PowerShell](docs/API.md#windows-powershell).

### Kontrola nejistých jmen

Na adrese `/kontrola` potvrdíte, opravíte nebo zamítnete tvary, kterými si Pádomat není jistý. Potvrzený tvar má od té chvíle přednost před pravidly i modelem. Stránka funguje u `padomat serve` a na Vercelu s připojenou databází. V terminálu stejnou frontu projde `padomat review`.

![Stránka Kontrola nejistých jmen: jméno Dang se sedmi upravitelnými tvary a tlačítky Potvrdit tvary a Zamítnout](docs/images/kontrola.png)

## Nasazení

| Kam | Návod |
|---|---|
| Vercel | [Proměnné, veřejné hřiště bez klíče a trvalá databáze](docs/DEPLOYMENT.md#vercel) |
| Vlastní server s doménou a HTTPS | [Docker a Caddy](docs/DEPLOYMENT.md#1-vps--vlastní-doména--automatické-https-docker--caddy) |
| Vlastní server bez Dockeru | [Node.js, systemd a Nginx](docs/DEPLOYMENT.md#2-vps-bez-dockeru-nodejs-22--systemd--nginx) |
| Supabase | [Edge Function a Postgres](docs/DEPLOYMENT.md#3-supabase-edge-function--postgresql) |

Server vystavený do sítě musí mít `AUTH_MODE=static-key` a vlastní `PADOMAT_API_KEY`. Bez klíče se spustí jen na `127.0.0.1`. Všechna nastavení jsou v [.env.example](.env.example).

## Kvalita a limity

Jméno prochází čtyřmi kroky a zastaví se tam, kde je odpověď jistá:

1. **Slovník.** Přes 300 ověřených záznamů se všemi sedmi tvary a vaše vlastní potvrzené tvary.
2. **Pravidla.** Jméno, které ve slovníku není, skloní podle pravidel češtiny.
3. **Jazykový model.** Jen pokud ho zapnete.
4. **Dobrý den.** Když jistota nestačí, vrátí neutrální oslovení místo vymyšleného tvaru.

Na co si dát pozor:

- U obourodých jmen (*Alex*, *Nikola*, *Saša*) pošlete rod, jinak dostanete neutrální oslovení.
- Vzácná a cizí příjmení mohou mít špatný tvar i s vysokou jistotou. Důležité rozesílky si projděte.
- Míru přesnosti v procentech zatím neuvádíme, protože nemáme veřejnou testovací sadu, na které by si ji každý mohl ověřit.

Našli jste špatný tvar? [Založte issue](https://github.com/stoyka95/Padomat/issues) nebo ho doplňte do slovníku podle [CONTRIBUTING.md](CONTRIBUTING.md). Neposílejte jména skutečných zákazníků.

### Soukromí

Bez zapnutého modelu nejde žádné jméno mimo váš server. Do databáze se ukládají jen jednotlivá křestní jména a příjmení, nikdy celé jméno ani kontakt.

## Volitelný jazykový model

Ve výchozím stavu je vypnutý. Zeptá se jen na jména, na která nestačí slovník ani pravidla.

```bash
# OpenRouter
export PADOMAT_LLM_PROVIDER=openrouter
export PADOMAT_LLM_MODEL=google/gemini-3.6-flash
export PADOMAT_LLM_API_KEY=sk-or-v1-...

# nebo model na vlastním počítači přes Ollamu
export PADOMAT_LLM_PROVIDER=openai-compatible
export PADOMAT_LLM_BASE_URL=http://127.0.0.1:11434/v1
export PADOMAT_LLM_MODEL=qwen2.5:7b
```

Podporované hodnoty: `gemini`, `anthropic`, `openai`, `openrouter` a `openai-compatible` (Ollama, LM Studio, vLLM). Modely časem končí, aktuální názvy najdete u svého poskytovatele.

`PADOMAT_LLM_API_KEY` je klíč k modelu. `PADOMAT_API_KEY` je klíč k vašemu Pádomatu. Nezaměňte je.

Každá odpověď modelu projde kontrolou tvarů a čeká na vaše potvrzení na `/kontrola`.

## Jak je projekt složený

```text
packages/
  core/             parsování, pravidla, slovník jmen, pipeline (bez závislostí)
  llm/              napojení na jazykové modely
  store-sqlite/     lokální databáze (výchozí pro CLI a server)
  store-postgres/   Postgres, Neon, Supabase
  server/           web, API a stránka /kontrola
  cli/              příkaz padomat
  edge-supabase/    obal pro serverless, používá ho i Vercel
api/                vstupní bod pro Vercel
data/names/         slovník (JSONL)
docs/               dokumentace a obrázky
tests/              kompatibilita a integrační testy
```

[Dokumentace API](docs/API.md), [Nasazení a cachování](docs/DEPLOYMENT.md), [Architektura](TECH.md), [Vzhled](DESIGN.md), [Jak přispět](CONTRIBUTING.md)

## Vývoj a testy

```bash
npm run lint         # ESLint a kontrola čistoty @padomat/core
npm run typecheck    # TypeScript strict
npm run data:check   # kontrola slovníku
npm test             # všechny testy včetně úložišť
npm run test:compat  # jen kompatibilita GET /api a POST /v1/decline
npm run build        # sestavení všech balíčků
```

## Licence

MIT, viz [LICENSE](LICENSE). Písma Titan One a DM Sans na webu mají licenci [OFL 1.1](https://openfontlicense.org).
