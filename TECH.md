# TECH.md – Pádomat

Technické údaje, architektura, API a datový model. Pokyny pro AI nástroje jsou v `AGENTS.md`, vzhled v `DESIGN.md`.

Stav: návrh před implementací. Hodnoty označené jako **cíl** jsou navržené, ne změřené. Názvy balíčků a domény jsou pracovní.

## 1. Cíle a rozsah

Pádomat skloňuje české i cizí osobní jména, hlavně do 5. pádu pro oslovení („pane Dvořáku“). Umí všech 7 pádů, určení rodu, tituly, rozpoznání firmy místo osoby a přivlastňovací tvary.

**Principy**
1. **Local-first.** Kdokoli si stáhne repozitář nebo balíček a spustí ho lokálně zdarma, bez účtu a bez cloudu.
2. **Open core.** Jádro, CLI, HTTP server a úložiště jsou veřejné pod licencí MIT. Hostovaná vrstva (tenanti, klíče, kredity, admin) je samostatná a soukromá.
3. **Supabase je volitelný.** Je to jedna z implementací úložiště a jedno z míst nasazení, ne závislost jádra.
4. **LLM je volitelný.** Bez něj běží slovník a pravidla. S vlastním klíčem nebo lokálním modelem se kvalita u vzácných jmen zvýší.
5. **Přesnost před pokrytím.** Při nejistotě se vrací neutrální oslovení, ne vymyšlený tvar.

**V1 obsahuje**
- Jádro (parser, rod, pády 1–7, tituly, firmy, přivlastňovací tvary, validace, jistota)
- Úložiště: paměť/JSON, SQLite, Postgres/Supabase
- LLM adaptér (Gemini, Anthropic, OpenAI, OpenAI-kompatibilní včetně lokálních modelů)
- CLI a HTTP server (legacy `GET /api` a `POST /v1/decline`)
- Dockerfile a obal pro Supabase Edge Function
- Hostovanou vrstvu: tenanti, API klíče, rate limit, evidence kreditu, admin ve Lovable

**V1 neobsahuje:** registraci zákazníků, platby a fakturaci, ukrajinskou cyrilici, skloňování měst a obecných podstatných jmen.

## 2. Architektura

```
        ┌──────────── obaly (tenké) ────────────┐
        │ CLI │ HTTP server │ Docker │ Edge Fn  │
        └───────────────┬───────────────────────┘
                        │
              ┌─────────▼─────────┐
              │   @padomat/core   │  čistý TypeScript, žádné I/O,
              │  parse · rules ·  │  jen webové standardy
              │ validate · compose│
              └───┬───────────┬───┘
                  │           │
        ┌─────────▼───┐   ┌───▼───────────┐   ┌───────────┐
        │  NameStore  │   │  LlmProvider  │   │   Hooks   │
        │ (rozhraní)  │   │  (rozhraní)   │   │ auth·meter│
        └──┬───┬───┬──┘   └───┬───────────┘   └───────────┘
        mem  sqlite pg/supabase  gemini · anthropic · openai · openai-compatible
```

**Pravidlo pro jádro:** používá jen webové standardy (`fetch`, `crypto.subtle`, `URL`, `TextEncoder`). Žádné importy `node:*`, `Deno.*` ani `Bun.*`. Díky tomu stejný kód běží v Node, Deno, Bunu, Cloudflare Workers i v Supabase Edge Functions.

### 2.1 Balíčky (monorepo)

| Balíček | Obsah | Veřejný |
|---|---|---|
| `packages/core` | Pipeline, pravidla, validace, rozhraní, úložiště paměť/JSON | ano |
| `packages/llm` | Adaptéry poskytovatelů (jen `fetch`) | ano |
| `packages/store-sqlite` | Úložiště na SQLite (výchozí lokální režim) | ano |
| `packages/store-postgres` | Úložiště na Postgres (funguje i se Supabase) | ano |
| `packages/server` | HTTP server (Hono), legacy a v1 endpointy, hooky | ano |
| `packages/cli` | Příkazy `padomat`, `padomat serve`, `padomat review`, `padomat import` | ano |
| `packages/edge-supabase` | Obal pro Supabase Edge Function | ano |
| `data/` | Seed slovník ověřených tvarů, tituly | ano |
| `docs/` | Dokumentace a ukázky | ano |
| **hosted** (samostatný soukromý repozitář) | Tenanti, klíče, kredity, rate limit, admin UI, migrace Supabase, produkční konfigurace | **ne** |
| **private-eval** (soukromý repozitář nebo úložiště mimo git) | Testovací sady z reálných dat (`tuning`, `holdout`) | **ne** |

### 2.2 Rozhraní

```ts
// Úložiště jmen. Klíč: (tokenNorm, kind, gender)
interface NameStore {
  getTokens(keys: TokenKey[], opts?: { includeRejected?: boolean }): Promise<Map<string, NameToken>>;
  putToken(token: NameTokenInput): Promise<void>;
  listReview(opts?: { limit?: number; after?: string }): Promise<NameToken[]>;
  setStatus(id: string, status: TokenStatus, forms?: Forms): Promise<void>;
  importTokens(tokens: NameTokenInput[]): Promise<{ added: number; updated: number }>;
}

// LLM poskytovatel
interface LlmProvider {
  readonly name: string;
  generate(req: LlmRequest): Promise<LlmResult>;
}

// Hooky pro vrstvy nad jádrem (autentizace, měření, limity)
interface Hooks {
  authenticate(req: Request): Promise<Principal | null>;   // lokálně: bez autentizace nebo jeden statický klíč
  beforeProcess?(p: Principal, namesCount: number): Promise<void>;   // kontrola kreditu a limitu
  afterProcess?(p: Principal, usage: Usage): Promise<void>;          // zápis spotřeby
}
```

Všechny implementace `NameStore` musí projít stejnou sadou **kontraktních testů** (`packages/core/test/store-contract`). Přidání nového úložiště znamená jen spustit ji.

`LayeredNameStore` skládá zapisovatelné úložiště nad slovník jen pro čtení (např. Postgres nad seedem z balíčku). Čte se přednostně z horní vrstvy, ale nepotvrzený tvar nepřekryje ověřený a zamítnutí skryje i záznam ze slovníku. Když horní vrstva neodpovídá, odpovídá slovník.

Výchozí `Hooks` v lokálním režimu: `AUTH_MODE=none` (jen `localhost`) nebo `AUTH_MODE=static-key` (jeden klíč z prostředí). Multi-tenant a kredity dodává pouze hostovaná vrstva.

## 3. Režimy provozu

| Režim | Příkaz / nasazení | Úložiště | Auth | LLM |
|---|---|---|---|---|
| Knihovna | `import { decline } from '@padomat/core'` | paměť nebo vlastní | – | volitelný |
| CLI | `padomat "Tomáš Dvořák" --pad 5` | SQLite v domovském adresáři | – | volitelný |
| Lokální server | `padomat serve` nebo Docker | SQLite | žádná / statický klíč | volitelný |
| Server na VPS | Docker | SQLite nebo Postgres | statický klíč | volitelný |
| Hostovaná služba | Supabase Edge Function | Postgres (Supabase) | klíče, tenanti, kredity (hosted) | konfigurovatelný |
| Vercel | `api/index.ts` + `vercel.json` (serverless funkce) | paměť se seed slovníkem (nebo Postgres) | statický klíč, volitelné veřejné hřiště | volitelný |
| Cloudflare Workers | později | zvolit (např. D1) | dle potřeby | konfigurovatelný |

Lokálně se žádná jména nikam neodesílají, pokud není nakonfigurován LLM. S lokálním modelem (např. Ollama přes `openai-compatible`) neopouštějí počítač ani pak.

## 4. API

### 4.1 Legacy endpoint (kompatibilní rozhraní)

`GET /api?klic=…&pad=…&jmeno=…`

Rozhraní je záměrně shodné s veřejně dokumentovaným rozhraním služby sklonovani-jmen.cz, aby šlo stávající integrace přepnout změnou URL a klíče. Implementace je vlastní.

**Povinné parametry**

| Parametr | Význam |
|---|---|
| `klic` | API klíč (v lokálním režimu bez autentizace libovolný nebo vynechaný) |
| `pad` | 1–7 = číslo pádu. `0` = značka rodu: `f`, `m`, nebo `fm` (nelze určit) |
| `jmeno` | Celé jméno v 1. pádu. Více jmen oddělených `\|`. Max. 8000 znaků |

**Nepovinné parametry**

| Parametr | Hodnoty a výchozí | Význam |
|---|---|---|
| `format` | `json`, jinak text | Formát výstupu |
| `osloveni-zeny` | výchozí `paní` | Oslovení před ženským jménem |
| `osloveni-muze` | výchozí `pane` | Oslovení před mužským jménem |
| `osloveni-firmy` | výchozí `vážení`; `ano` vypne ověření, zda jde o jméno | Jen v 5. pádu, jinak chyba 8 |
| `pohlavi` | `0` neznámé (výchozí), `1` žena, `2` muž | Zpřesnění u obourodých jmen |
| `pouzit-krestni` | `ne` (výchozí), `ano`, nebo konkrétní křestní jméno | Zda ve výstupu zůstane křestní jméno |
| `pouzit-prijmeni` | `ano` (výchozí), `ne`, nebo konkrétní příjmení | Zda zůstane příjmení |
| `pouzit-osloveni` | `ano` (výchozí), `ne`, `s-titulem` | Zda použít „pane/paní“ |
| `pouzit-titul` | `bez-jmena` (výchozí), `ano`, `ne`, `zkratka` | Zacházení s tituly a hodnostmi |
| `privlastnovaci-rod` | `muzsky-z`, `muzsky-n`, `zensky`, `stredni`, `muzsky-mn-z`, `muzsky-mn-n`, `zensky-mn`, `stredni-mn` | Přivlastňovací přídavné jméno. Ignoruje parametry oslovení |
| `informace` | `1` zbývající dny, `2` kredit, `4` denní kredit | Stav účtu (jen hostovaná vrstva) |

**Výstup:** text se jmény oddělenými `|`, nebo JSON `[{"dotaz":"…","odpoved":"…"}]`.

**Chyby** (legacy režim vrací jen číslo)

| Kód | Význam |
|---|---|
| 1 | Chybný nebo neuvedený klíč |
| 2 | Nepoužívá se |
| 3 | Vyčerpaný kredit (jen hostovaná vrstva) |
| 4 | `pad` má neplatnou hodnotu |
| 5 | `jmeno` je prázdné |
| 6 | Chybí povinný parametr |
| 7 | Řetězec pravděpodobně není jménem (číslice, zavináč apod.) |
| 8 | Jméno je jménem právnické osoby (mimo 5. pád) |

**Rozšíření** (předpona `x-`)

| Parametr | Výchozí | Význam |
|---|---|---|
| `x-neutralni` | `Dobrý den` | Text vrácený místo oslovení při nízké jistotě |
| `x-min-jistota` | `0.8` | Práh jistoty (0 až 1) |

### 4.2 Nové API v1

Autentizace: `Authorization: Bearer <klíč>` (lokálně dle `AUTH_MODE`).

`POST /v1/decline`

```json
{
  "names": [
    { "name": "Ing. Pavel Beneš", "gender": null },
    { "name": "Jana Nováková", "gender": "f" }
  ],
  "case": 5,
  "options": {
    "greeting_male": "pane",
    "greeting_female": "paní",
    "greeting_company": "Vážení",
    "use_first": false,
    "use_last": true,
    "use_greeting": "yes",
    "use_title": "standalone",
    "possessive": null,
    "neutral": "Dobrý den",
    "min_confidence": 0.8
  }
}
```

Odpověď:

```json
{
  "results": [
    {
      "input": "Ing. Pavel Beneš",
      "output": "pane inženýre",
      "gender": "m",
      "type": "person",
      "confidence": 0.98,
      "source": "store",
      "needs_review": false
    }
  ]
}
```

Volitelné `"all_cases": true` přidá ke každému výsledku pole `cases` se všemi sedmi tvary (`{"1": "…", …, "7": "…"}`) podle stejných `options`.

`source` je `store`, `rules`, `llm` nebo `neutral`. `type` je `person` nebo `company`. V hostované vrstvě odpověď navíc obsahuje `credits_used`.

Další koncové body: `GET /healthz`, v hostované vrstvě `GET /v1/account`.

**HTTP stavy v1:** 400 neplatný vstup, 401 klíč, 402 kredit (hosted), 413 příliš dlouhý vstup, 429 rate limit (hosted), 502 chyba LLM (jen když nelze vrátit ani neutrální výsledek).

### 4.3 Příklady chování pro testy kompatibility

Vlastní příklady v `tests/compat/`. Správnost tvarů musí potvrdit rodilý mluvčí.

| Vstup | Očekávaný výstup |
|---|---|
| `pad=5&jmeno=Petr Svoboda` | `pane Svobodo` |
| `pad=5&jmeno=Jana Nováková` | `paní Nováková` |
| `pad=5&jmeno=Tomáš Dvořák` | `pane Dvořáku` |
| `pad=0&jmeno=Jana Nováková` | `f` |
| `pad=5&jmeno=Tomáš Dvořák&osloveni-muze=Milý` | `Milý Dvořáku` |
| `pad=5&jmeno=Jana Nováková&osloveni-zeny=Vážená paní` | `Vážená paní Nováková` |
| `pad=5&jmeno=Tomáš Dvořák&pouzit-krestni=ano` | `pane Tomáši Dvořáku` |
| `pad=5&jmeno=Tomáš Dvořák&pouzit-krestni=ano&pouzit-prijmeni=ne` | `pane Tomáši` |
| `pad=5&jmeno=Tomáš Dvořák&pouzit-osloveni=s-titulem` | `Dvořáku` |
| `pad=5&jmeno=Ing. Pavel Beneš&pouzit-osloveni=s-titulem` | `pane inženýre` |
| `pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=ano` | `pane inženýre Beneši` |
| `pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=ne` | `pane Beneši` |
| `pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=zkratka` | `pane Ing. Beneši` |
| `pad=5&jmeno=Tomáš Dvořák&privlastnovaci-rod=muzsky-n` | `Dvořákův` |
| `pad=5&jmeno=Tomáš Dvořák&privlastnovaci-rod=zensky-mn` | `Dvořákovy` |
| `pad=5&jmeno=Beta Trade, s.r.o.` | `vážení` |
| `pad=5&jmeno=Beta Trade, s.r.o.&osloveni-firmy=Vážení partneři` | `Vážení partneři` |
| `pad=5&jmeno=Jana Nováková\|Tomáš Dvořák` | `paní Nováková\|pane Dvořáku` |

Případy s parametrem `pohlavi` u obourodých křestních jmen doplnit až s ověřenými příklady.

### 4.4 Veřejné hřiště (`POST /playground/decline`)

Volitelný endpoint pro webové hřiště, který nevyžaduje klíč. Je **ve výchozím stavu vypnutý** a zapíná se jen v obalu `createSupabaseHandler` proměnnou `PADOMAT_PUBLIC_PLAYGROUND=true` (nebo předáním `playground` do `createApp`).

- Tělo a odpověď jsou stejné jako u `POST /v1/decline`.
- Používá **vlastní engine bez LLM** (jen slovník a pravidla), takže anonymní provoz nikdy nespotřebovává kredit LLM. Má vlastní úložiště, do kterého nic nezapisuje.
- Limity: nejvýše 20 jmen na požadavek, nejvýše 100 znaků na jméno, tělo do 16 kB. Překročení vrací `413`.
- Omezení počtu požadavků na klienta (podle `x-real-ip` / `x-forwarded-for`), výchozí 120 za minutu, nastavitelné `PADOMAT_PLAYGROUND_RATE_LIMIT`. Při překročení `429` s hlavičkou `Retry-After`. Počítá se v paměti jedné instance, v serverless prostředí jde tedy o best effort ochranu, ne o tvrdý limit.
- `GET /api` a `POST /v1/decline` zůstávají chráněné klíčem. Hřiště bez zadaného klíče volá `/playground/decline`, se zadaným klíčem volá `/v1/decline`.

### 4.5 Kontrola nejistých jmen (`/kontrola`, `/v1/review`)

Zapíná se předáním `reviewStore` do `createApp`. `padomat serve` ji má vždy, obal `edge-supabase` jen s Postgresem a `AUTH_MODE=static-key`. Kdo projde `hooks.authenticate`, může měnit slovník, proto patří jen do nasazení s jedním vlastníkem.

- `GET /kontrola` – stránka pro potvrzení, opravu a zamítnutí tvarů.
- `GET /v1/review?limit=50&after=<id>` – `{ "items": [{ id, token, kind, gender, forms, source, confidence }] }`.
- `POST /v1/review/:id` – `{ "status": "verified" | "rejected", "forms"?: { "1": …, "7": … } }`. Vyžaduje `content-type: application/json`. Chyby: `400` neplatné tvary, `401` klíč, `404` neznámý záznam, `415` jiný typ obsahu.

## 5. Pipeline zpracování jednoho jména

1. **Normalizace.** Ořezání mezer, Unicode NFC, odstranění závorek a šumu, zachování diakritiky.
2. **Osoba vs. firma.** Pravidla (s. r. o., a. s., spol., číslice, zavináč). Nejasné případy do LLM klasifikace, nebo neutrální oslovení. Číslice a zavináč znamenají chybu 7.
3. **Tokenizace a tituly.** Oddělení titulů a hodností před i za jménem. Seznam titulů v `packages/core/src/titles.ts`.
4. **Role tokenů.** Křestní jméno, příjmení, případně pořadí „Dvořák Tomáš“.
5. **Rod.** Priorita: parametr `pohlavi`, titul, křestní jméno, tvar příjmení (-ová). Při nejistotě `fm`.
6. **Úložiště a slovník.** `NameStore.getTokens`. Stav `verified` má přednost před `auto`.
7. **Pravidla.** Pravidla vokativu a deklinace (MIT knihovny jako inspirace a základ, rozšířená o výjimky).
8. **LLM fallback.** Jen pro tokeny, které nejsou v úložišti a pravidla nemají dostatečnou jistotu. Teplota 0, strukturovaný výstup.
9. **Validace** (sekce 9). Neprošlé výstupy se zahodí a token se označí `review`.
10. **Jistota.** Minimum jistot použitých tokenů a rozhodnutí o rodu a typu.
11. **Sestavení výstupu.** Oslovení, titul, jména dle parametrů. Pod prahem `x-min-jistota` neutrální text.
12. **Zápis.** Nové tokeny do úložiště. Měření spotřeby přes `Hooks.afterProcess`.

## 6. Datový model

### 6.1 Jádro (každé úložiště)

Portabilní návrh. V SQLite je `jsonb` uloženo jako `TEXT` s JSON, `timestamptz` jako ISO řetězec.

```sql
create table name_tokens (
  id            text primary key,          -- uuid nebo autoinkrement
  token_norm    text not null,             -- normalizovaný tvar v 1. pádu
  kind          text not null check (kind in ('first', 'last')),
  gender        text not null check (gender in ('m', 'f', 'fm')),
  forms         jsonb not null,            -- {"1":"…",…,"7":"…"}
  possessive    jsonb,                     -- {"muzsky-z":"…",…}
  source        text not null check (source in ('seed', 'rules', 'llm', 'manual')),
  confidence    numeric not null,          -- 0 až 1
  status        text not null default 'auto'
                check (status in ('auto', 'review', 'verified', 'rejected')),
  llm_provider  text,
  llm_model     text,
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  unique (token_norm, kind, gender)
);

create table titles (
  abbr        text primary key,            -- 'Ing.'
  kind        text not null check (kind in ('academic', 'military', 'other')),
  before_name boolean not null default true,
  forms       jsonb not null               -- tvary pro 5. pád atd.
);
```

Do úložiště se ukládají jednotlivé tokeny (křestní jméno a příjmení zvlášť), ne celá jména.

### 6.2 Hostovaná vrstva (soukromý repozitář, Supabase)

```sql
create table tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_internal boolean not null default true,
  created_at timestamptz not null default now()
);

create table api_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  key_prefix text not null,
  key_hash text not null unique,           -- samotný klíč se neukládá
  label text,
  rate_limit_per_min int not null default 600,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table credit_ledger (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references tenants(id),
  delta int not null,                      -- zůstatek = součet
  reason text not null,                    -- 'grant', 'usage', 'adjustment'
  created_at timestamptz not null default now()
);

create table usage_log (
  id bigint generated always as identity primary key,
  tenant_id uuid references tenants(id),
  at timestamptz not null default now(),
  endpoint text not null,
  names_count int not null,
  credits_used int not null,
  store_hits int not null default 0,
  rules_hits int not null default 0,
  llm_calls int not null default 0,
  neutral_count int not null default 0,
  latency_ms int not null,
  status int not null
  -- záměrně bez jmen a bez klíče
);

create table admin_users (
  user_id uuid primary key references auth.users(id),
  role text not null default 'admin'
);
```

Všechny tabulky mají zapnuté RLS bez politik pro `anon`. Funkce používají service role, admin čte přes politiky vázané na `admin_users`.

### 6.3 Testovací data (soukromě)

`test_cases` (`set` = `tuning` nebo `holdout`, vstup, parametry, očekávaný výstup, kdo ověřil) a `eval_runs` jsou v soukromé části (private-eval nebo hostovaná vrstva), ne ve veřejném repozitáři.

## 7. Slovník a učení

- **Seed slovník** (`data/names/*.jsonl`): ověřené tvary křestních jmen a příjmení, každý řádek obsahuje základ, rod a 7 tvarů. Zdroje musí mít čistou licenci. Nic z výstupu konkurenčních služeb.
- **Příspěvky:** pull requesty s novými tvary. Každý nový záznam musí projít `npm run data:check` (validace formátu a pravidel z oddílu 9). Přijímají se jen ověřené tvary.
- **Lokální učení:** nové tokeny z pravidel nebo LLM vznikají se stavem `auto` (vysoká jistota) nebo `review`. `padomat review` je ukáže ke schválení v terminálu.
- **Rozhodnutí člověka má přednost:** záznam `verified` ani `rejected` nepřepíše automatický zápis, jen nový záznam `verified`. Pro zamítnutý token vrací pipeline neutrální výsledek.
- **Nepotvrzený výstup LLM** (`review`) se při dalším dotazu použije z úložiště s `needs_review: true`, LLM se znovu nevolá.
- **Velikost písmen:** tvary se ukládají v základním tvaru („Dvořák“) a na výstupu se přizpůsobí vstupu.
- **Import a export:** `padomat import slovnik.jsonl`, `padomat export --status verified` pro sdílení vlastních ověřených tvarů.
- **Předehřátí:** `padomat warmup soubor.txt` zpracuje seznam jmen a naplní úložiště dopředu. Seznam nepatří do repozitáře.

## 8. LLM adaptér

Cíl: vyměnit poskytovatele změnou konfigurace, bez změny kódu.

```ts
type LlmRequest = {
  system: string;
  user: string;
  jsonSchema: object;
  timeoutMs: number;
};
type LlmResult = {
  json: unknown;
  usage: { inputTokens: number; outputTokens: number };
};
```

**Poskytovatelé v1:** Gemini, Anthropic (Claude), OpenAI, OpenRouter a `openai-compatible` (vlastní `baseURL`: Ollama, LM Studio, vLLM, kterákoli služba s tímto rozhraním).

**Konfigurace** (proměnné prostředí, v hostované vrstvě Supabase secrets)

| Proměnná | Význam |
|---|---|
| `PADOMAT_LLM_PROVIDER` | `none` (výchozí lokálně), `gemini`, `anthropic`, `openai`, `openrouter`, `openai-compatible` |
| `PADOMAT_LLM_MODEL` | Model |
| `PADOMAT_LLM_API_KEY` | Klíč (u lokálních modelů nepovinný) |
| `PADOMAT_LLM_BASE_URL` | Pro `openai-compatible` |
| `PADOMAT_LLM_FALLBACK_PROVIDER`, `PADOMAT_LLM_FALLBACK_MODEL` | Volitelný druhý poskytovatel |
| `PADOMAT_LLM_TIMEOUT_MS` | Výchozí 8000 |

**Pravidla**
- Teplota 0, výstup musí odpovídat JSON schématu, a to včetně rodu a přivlastňovacích tvarů. Jeden pokus navíc při nevalidním výstupu (ne při chybě sítě nebo vypršení limitu), pak `review` a neutrální oslovení.
- Jedno volání na token (nebo malou dávku), ne na celé jméno.
- Časový limit a jednoduchý circuit breaker.
- Do LLM se posílají jen jednotlivé tokeny a nutný kontext (rod, typ), nikdy další údaje.
- Spotřeba tokenů se eviduje pro odhad nákladů.

**Kostra promptu:** systémová zpráva s rolí českého jazykového experta, požadavkem na výstup výhradně v JSON, zákazem vymýšlení (při nejistotě `confidence` pod 0,5) a číslováním pádů 1–7. Uživatelská zpráva: token, druh (křestní/příjmení), rod, požadované tvary. Schéma: `{ gender, forms: {"1".."7"}, possessive?, confidence, notes? }`.

Porovnání poskytovatelů: `npm run eval -- --provider=… --model=…` nad soukromou testovací sadou.

## 9. Validace výstupu

Každý tvar z pravidel i z LLM projde kontrolou:
- jen povolené znaky (písmena včetně české diakritiky, případně pomlčka a apostrof);
- délka tvaru v rozumném poměru k základu (např. ±4 znaky);
- vokativ mužského jména odpovídá známým koncovkám (-e, -u, -i, -o, nezměněný), ženského (-o, -e, nezměněný);
- ženská příjmení na -ová, -á mají vokativ shodný s nominativem;
- diakritika a velká písmena odpovídají vstupu;
- všech 7 tvarů je přítomno.

Neprošlé tvary se zahodí a token získá stav `review`.

## 10. Testování a kvalita

1. **Jednotkové testy** jádra: parser, tituly, osoba vs. firma, rod, pravidla, validace, sestavení.
2. **Kontraktní testy úložišť:** jedna sada běží nad pamětí, SQLite i Postgres.
3. **Kompatibilita:** příklady z oddílu 4.3 přes legacy endpoint (text i JSON).
4. **Evaluace:** nad soukromými sadami `tuning` (ladění) a `holdout` (jen měření). Veřejné CI běží jen nad syntetickými fixtures.
5. **Integrační testy:** server v Dockeru, hostovaná vrstva proti lokální Supabase.

**Cíle (návrh)**

| Metrika | Cíl |
|---|---|
| Vokativ, 1000 nejčastějších křestních jmen | ≥ 99 % |
| Vokativ, příjmení v soukromé sadě | ≥ 97 % |
| Chybně vrácený tvar (ne neutrální) | co nejnižší, měřit zvlášť |
| Podíl neutrálních oslovení | sledovat, hranici stanovit po prvním měření |
| Latence p95 pro dotaz z úložiště | < 300 ms |
| Latence p95 s voláním LLM | < 3 s |

Chybně vrácený tvar je horší než neutrální oslovení. Práh `x-min-jistota` se ladí na minimum chyb při přijatelném podílu neutrálních.

**Testovací data:** soukromá sada ze skutečných jmen (zhruba 1000), rozdělená 70/30 na `tuning` a `holdout`, tvary ověřené rodilým mluvčím. Nesmí se dostat do veřejného repozitáře ani do commitů.

## 11. Bezpečnost a soukromí

- **Lokální režim:** server poslouchá výchozně jen na `127.0.0.1`. Vystavení do sítě vyžaduje explicitní nastavení a `static-key`.
- **Hostovaná vrstva:** klíče jen jako hash, rate limit na klíč, limity velikosti vstupu, CORS jen na vlastní domény. Parametr `klic` se v logech maskuje.
- **Žádná jména v běžných logech.** Ladicí vzorky jsou vypnuté a časově omezené.
- **Hlavičky:** odpovědi se jmény mají `Cache-Control: no-store`. Hřiště má přísnou CSP a nenačítá nic z cizích domén, písma (Titan One a DM Sans, OFL) jsou součástí balíčku `server`.
- **Supabase:** tabulky mají zapnuté RLS, jinak by byly čitelné přes veřejný klíč `anon`.
- **Chybná konfigurace LLM** v obalu `edge-supabase` službu neshodí: zapíše se do logu a běží jen pravidla a slovník.
- **Tajemství** jen v prostředí a ve správci tajemství. Nikdy ne v repozitáři ani ve frontendu.
- **GDPR:** jméno je osobní údaj. Úložiště obsahuje jednotlivé tokeny bez vazby na osobu. U poskytovatelů LLM ověřit smlouvu o zpracování a region. Toto není právní poradenství.
- **Licence závislostí:** MIT nebo obdobná. Nepoužívat modely MorphoDiTa/MorfFlex (CC BY-NC-SA).

## 12. Veřejný repozitář a licence

- **Licence jádra:** MIT (výchozí návrh). Alternativa je AGPL, pokud nechceš, aby někdo prodával kód jako uzavřenou službu. Rozhodnutí je otevřené, viz oddíl 15. Toto není právní rada.
- **Co se nesmí dostat do veřejného repozitáře:** reálná jména z CRM, testovací sady, klíče, interní názvy firem a systémů, texty a data konkurenčních služeb.
- **Dokumentace:** vlastní texty a příklady. Kompatibilní rozhraní je v pořádku, převzaté popisy ne.
- **README:** upřímně uvést, že bez LLM je kvalita u vzácných jmen nižší, a ukázat, jak ji zlepšit (slovník, vlastní LLM).
- **Příspěvky:** `CONTRIBUTING.md`, pravidla pro slovník, šablona pull requestu.

## 13. Integrace (příklady)

**CLI**
```bash
padomat "Tomáš Dvořák" --pad 5
# pane Dvořáku
```

**curl (lokální server)**
```bash
curl -G "http://127.0.0.1:8787/api" \
  --data-urlencode "pad=5" \
  --data-urlencode "format=json" \
  --data-urlencode "jmeno=Tomáš Dvořák"
```

**Make.com:** modul HTTP „Make a request“, metoda GET, URL serveru, parametry jako výše, „Parse response“ = Ano. Hodnota `odpoved` je oslovení. U stávajících scénářů se změní jen URL a klíč.

**Google Apps Script**
```js
function oslovení(name) {
  const res = UrlFetchApp.fetch(SERVER_URL + '/v1/decline', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + PropertiesService.getScriptProperties().getProperty('PADOMAT_KEY') },
    payload: JSON.stringify({ names: [{ name: name }], case: 5 }),
  });
  return JSON.parse(res.getContentText()).results[0].output;
}
```

**CRM (např. Creatio):** volání webové služby z obchodního procesu na legacy nebo v1 endpoint, výsledek se uloží do pole oslovení.

## 14. Milníky

Odhad s AI vývojem (můj, neměřený): jádro a lokální provoz 3 až 5 pracovních dní, hostovaná vrstva dalších 2 až 3 dny. Údržba průběžně.

- [ ] **Fáze 0:** soukromá testovací sada (tuning/holdout), kompatibilní příklady z 4.3
- [ ] **Fáze 1:** jádro (parser, rod, vokativ), úložiště paměť + SQLite, CLI, legacy endpoint
- [ ] **Fáze 2:** pády 1–7, přivlastňovací tvary, tituly, firmy, validace, jistota, LLM adaptér, kontraktní testy úložišť
- [ ] **Fáze 3:** HTTP server v1, Docker, `padomat review`, seed slovník, README a dokumentace, zveřejnění repozitáře
- [ ] **Fáze 4:** hostovaná vrstva (Postgres/Supabase adaptér, klíče, kredity, rate limit, admin), obal Edge Function
- [ ] **Fáze 5:** údržba (kontrola fronty, regresní testy, příspěvky do slovníku)

## 15. Otevřená rozhodnutí

- **Licence jádra:** MIT (výchozí návrh) nebo AGPL.
- **Licence dat:** slovník (např. CC0, CC BY) a pravidla pro příspěvky.
- **Název, doména a názvy balíčků:** ověřit dostupnost padomat.cz (a IDN s diakritikou), názvu na npm a organizace na GitHubu.
- **Správce balíčků:** pnpm nebo npm workspaces.
- **Výchozí poskytovatel a model LLM** pro hostovanou vrstvu (podle výsledků na soukromé sadě).
- **Doba uchování** logů a ladicích vzorků v hostované vrstvě.
- **Hranice `x-min-jistota`** a přijatelný podíl neutrálních oslovení.
- **Registrace, platby, fakturace:** kdy a zda.
- **Cloudflare Workers** jako další místo nasazení.
