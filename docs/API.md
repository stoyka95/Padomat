# Dokumentace API — Pádomat

Kompletní technická reference pro HTTP rozhraní (`POST /v1/decline`, `GET /api`, `/v1/review`, `GET /healthz`), JavaScript/TypeScript knihovnu `@padomat/core` a příkazovou řádku `padomat`.  
Pro nasazení na VPS, doménu, Supabase, Docker a strategie cachování viz **[docs/DEPLOYMENT.md](DEPLOYMENT.md)**.

---

## Obsah

1. [Přehled koncových bodů](#1-přehled-koncových-bodů)
2. [Autentizace a bezpečnost](#2-autentizace-a-bezpečnost)
3. [API v1 — `POST /v1/decline` (doporučeno)](#3-api-v1--post-v1decline-doporučeno)
4. [Legacy API — `GET /api` (kompatibilní rozhraní)](#4-legacy-api--get-api-kompatibilní-rozhraní)
5. [Zdravotní stav — `GET /healthz`](#5-zdravotní-stav--get-healthz)
6. [Ukázky integrace (curl, PowerShell, JS, Python, Make, Zapier, Google Tabulky, CSV)](#6-ukázky-integrace)
7. [Knihovna `@padomat/core` a CLI](#7-knihovna-padomatcore-a-cli)
8. [Kontrola nejistých jmen — `/v1/review`](#8-kontrola-nejistých-jmen--v1review)

---

## 1. Přehled koncových bodů

Výchozí lokální adresa po spuštění `padomat serve`: **`http://127.0.0.1:8787`**

| Metoda | Cesta | Popis |
|---|---|---|
| `GET` | `/` | Webové hřiště: jedno jméno, celý seznam i CSV |
| `POST` | `/v1/decline` | Moderní JSON API s jistotou (`confidence`), zdrojem (`source`) a dávkovým zpracováním |
| `GET` | `/api` | Legacy rozhraní kompatibilní s veřejnou specifikací `sklonovani-jmen.cz` |
| `GET` | `/kontrola` | Stránka pro potvrzení a opravu nejistých tvarů |
| `GET`, `POST` | `/v1/review` | Totéž přes API, viz [kapitola 8](#8-kontrola-nejistých-jmen--v1review) |
| `POST` | `/playground/decline` | Veřejné hřiště bez klíče, výchozí stav je vypnuto. Podrobnosti v [TECH.md](../TECH.md) (oddíl 4.4) |
| `GET` | `/healthz` | Kontrola dostupnosti a verze služby |

---

## 2. Autentizace a bezpečnost

Chování řídí proměnná prostředí `AUTH_MODE`:

| `AUTH_MODE` | Chování |
|---|---|
| `none` *(výchozí lokálně)* | Bez autentizace. Server povolí spuštění **pouze** na `127.0.0.1` / `localhost` / `::1`. |
| `static-key` | Vyžaduje klíč z `PADOMAT_API_KEY`. Nutné při vystavení na `0.0.0.0` nebo veřejnou síť. |

Jak předat klíč při `AUTH_MODE=static-key`:
- **API v1:** hlavička `Authorization: Bearer <VÁŠ_KLÍČ>`
- **Legacy `/api`:** query parametr `?klic=<VÁŠ_KLÍČ>` (nebo hlavička `Authorization: Bearer`)

---

## 3. API v1 — `POST /v1/decline` (doporučeno)

Moderní rozhraní určené pro nové integrace (CRM, e-mailing, automatizace, backendové služby). Vrací nejen výsledný tvar, ale i určený rod, typ entity (`person` / `company`), míru jistoty (`0`–`1`), zdroj výsledku a příznak `needs_review`.

### Tělo požadavku (`application/json`)

```json
{
  "names": [
    { "name": "Ing. Pavel Beneš", "gender": null },
    { "name": "Mykola Kovalenko", "gender": "m" },
    { "name": "Jana Nováková", "gender": "f" }
  ],
  "case": 5,
  "gender": null,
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

### Parametry požadavku

| Pole | Typ | Výchozí | Popis |
|---|---|---|---|
| `names` | `Array<{ name: string, gender?: "m" \| "f" \| "fm" \| null }>` | *povinné* | 1 až 500 jmen v 1. pádu (max. 200 znaků na jméno). |
| `case` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6 \| 7` | `5` | Cílový pád (`1` nominativ … `5` vokativ … `7` instrumentál). `0` vrátí pouze rod (`m`, `f`, `fm`). |
| `all_cases` | `boolean` | `false` | Přidá ke každému výsledku pole `cases` se všemi sedmi tvary (`{"1": "…", …, "7": "…"}`). |
| `gender` | `"m" \| "f" \| "fm" \| null` | `null` | Volitelný výchozí rod pro všechna jména v dávce, která nemají vlastní `gender`. |
| `options.greeting_male` | `string` | `"pane"` | Oslovení před mužským jménem v 5. pádu. |
| `options.greeting_female` | `string` | `"paní"` | Oslovení před ženským jménem v 5. pádu. |
| `options.greeting_company` | `string` | `"Vážení"` | Oslovení vrácené pro firmy a organizace v 5. pádu. |
| `options.use_first` | `boolean \| string` | `false` | Zda zahrnout křestní jméno (`true`/`false`), nebo použít konkrétní řetězec. |
| `options.use_last` | `boolean \| string` | `true` | Zda zahrnout příjmení (`true`/`false`), nebo použít konkrétní řetězec. |
| `options.use_greeting` | `"yes" \| "with-title" \| "no"` | `"yes"` | `"yes"` vždy, `"with-title"` pouze pokud má osoba titul ve výstupu, `"no"` bez oslovení. |
| `options.use_title` | `"standalone" \| "yes" \| "abbr" \| "no"` | `"standalone"` | `"standalone"` = jen titul bez jména (`pane inženýre`), `"yes"` = titul slovy + jméno (`pane inženýre Beneši`), `"abbr"` = zkratka + jméno (`pane Ing. Beneši`), `"no"` = vynechat titul (`pane Beneši`). |
| `options.possessive` | `string \| null` | `null` | Přivlastňovací tvar: `"muzsky-z"`, `"muzsky-n"`, `"zensky"`, `"stredni"`, `"muzsky-mn-z"`, `"muzsky-mn-n"`, `"zensky-mn"`, `"stredni-mn"`. Ignoruje oslovení. |
| `options.neutral` | `string` | `"Dobrý den"` | Bezpečný záložní text, pokud jistota klesne pod `min_confidence`. |
| `options.min_confidence` | `number` (`0`–`1`) | `0.8` | Minimální požadovaná jistota. |

### Odpověď (`200 OK`)

```json
{
  "results": [
    {
      "input": "Ing. Pavel Beneš",
      "output": "pane inženýre",
      "gender": "m",
      "type": "person",
      "confidence": 0.96,
      "source": "rules",
      "needs_review": false
    },
    {
      "input": "Mykola Kovalenko",
      "output": "pane Kovalenko",
      "gender": "m",
      "type": "person",
      "confidence": 0.88,
      "source": "rules",
      "needs_review": false
    },
    {
      "input": "Jana Nováková",
      "output": "paní Nováková",
      "gender": "f",
      "type": "person",
      "confidence": 0.97,
      "source": "rules",
      "needs_review": false
    }
  ]
}
```

S naimportovaným slovníkem mají stejná jména `source: "store"` a jistota se může mírně lišit.

**Hodnoty `source`:**
- `store` — tvar nalezen v lokálním úložišti (seed slovník, schválený záznam nebo cache)
- `rules` — vyskloňováno deterministickými českými pravidly
- `llm` — doplněno volitelným LLM fallbackem (automaticky uloženo do fronty `review`)
- `neutral` — nízká jistota nebo neurčitý rod, vrácen bezpečný text `neutral`

### HTTP stavové kódy (API v1)

| Kód | Význam |
|---|---|
| `200` | Požadavek zpracován úspěšně |
| `400` | Neplatný JSON nebo chybné parametry požadavku (včetně detailů validace) |
| `401` | Chybějící nebo neplatný API klíč |
| `402` | Vyčerpaný kredit (hostovaná vrstva) |
| `413` | Příliš dlouhé tělo požadavku (> 256 kB) |
| `429` | Překročen rate limit (hostovaná vrstva) |

---

## 4. Legacy API — `GET /api` (kompatibilní rozhraní)

Navrženo pro snadnou migraci stávajících integrací (Make.com, CRM procesy, starší skripty) pouhou změnou URL.

```text
GET /api?pad=5&jmeno=Tomáš+Dvořák&format=json
```

### Povinné parametry

| Parametr | Význam |
|---|---|
| `pad` | `1`–`7` = číslo pádu, `0` = určení rodu (`m`, `f`, nebo `fm`). |
| `jmeno` | Jméno v 1. pádu. Více jmen oddělte svislítkem `\|` (max. 8 000 znaků). |
| `klic` | API klíč (vyžadováno pouze při `AUTH_MODE=static-key`). |

### Nepovinné parametry

| Parametr | Hodnoty (výchozí tučně) | Význam |
|---|---|---|
| `format` | `json`, jinak **holý text** | Text vrací výsledky oddělené `\|`, JSON vrací `[{"dotaz":"…","odpoved":"…"}]`. |
| `pohlavi` | **`0`** (auto), `1` / `f` / `zena` (žena), `2` / `m` / `muz` (muž) | Upřesnění rodu pro cizí a obourodá jména. |
| `osloveni-muze` | **`pane`** | Text oslovení před mužským jménem. |
| `osloveni-zeny` | **`paní`** | Text oslovení před ženským jménem. |
| `osloveni-firmy` | **`vážení`**, nebo `ano` | Text pro firmy v 5. pádu (na rozdíl od API v1 malým písmenem). Hodnota `ano` vypne kontrolu, zda jde o osobní jméno. |
| `pouzit-krestni` | **`ne`**, `ano`, nebo vlastní text | Zahrnutí křestního jména. |
| `pouzit-prijmeni` | **`ano`**, `ne`, nebo vlastní text | Zahrnutí příjmení. |
| `pouzit-osloveni` | **`ano`**, `ne`, `s-titulem` | Zda vložit „pane/paní“. |
| `pouzit-titul` | **`bez-jmena`**, `ano`, `ne`, `zkratka` | Způsob zpracování titulů a hodností. |
| `privlastnovaci-rod` | `muzsky-z`, `muzsky-n`, `zensky`, `stredni`, `muzsky-mn-z`, `muzsky-mn-n`, `zensky-mn`, `stredni-mn` | Přivlastňovací přídavné jméno (např. `Dvořákův`, `Dvořákovy`). |
| `x-neutralni` | **`Dobrý den`** | Záložní text při nízké jistotě (rozšíření Pádomatu). |
| `x-min-jistota` | **`0.8`** | Práh jistoty `0` až `1` (rozšíření Pádomatu). |

### Chybové kódy legacy endpointu

Legacy endpoint při chybě vrací holé číslo (v JSON formátu jako hodnotu pole `odpoved`):

| Kód | Význam |
|---|---|
| `1` | Chybný nebo chybějící klíč (`klic`) |
| `3` | Vyčerpaný kredit nebo překročen limit |
| `4` | Neplatná hodnota parametru `pad` (povoleno `0`–`7`) |
| `5` | Parametr `jmeno` je prázdný |
| `6` | Chybí povinný parametr (`pad` nebo `jmeno`) |
| `7` | Řetězec pravděpodobně není jménem (obsahuje číslice, `@`, URL apod.) |
| `8` | Jméno patří právnické osobě / firmě mimo 5. pád |

---

## 5. Zdravotní stav — `GET /healthz`

```json
{
  "status": "ok",
  "version": "0.1.0"
}
```

---

## 6. Ukázky integrace

### curl

```bash
# API v1 (dávka + explicitní rod)
curl -s -X POST "http://127.0.0.1:8787/v1/decline" \
  -H "content-type: application/json" \
  -d '{
    "names": [
      {"name": "Ing. Pavel Beneš"},
      {"name": "Mykola Kovalenko", "gender": "m"},
      {"name": "Beta Trade, s.r.o."}
    ],
    "case": 5
  }'

# Legacy GET /api
curl -s -G "http://127.0.0.1:8787/api" \
  --data-urlencode "pad=5" \
  --data-urlencode "format=json" \
  --data-urlencode "jmeno=Jana Nováková|Tomáš Dvořák"
```

### Windows PowerShell

```powershell
$body = @{
  names = @(
    @{ name = "Tomáš Dvořák" }
    @{ name = "Alex Novák"; gender = "m" }
  )
  case = 5
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Method Post `
  -Uri "http://127.0.0.1:8787/v1/decline" `
  -ContentType "application/json; charset=utf-8" `
  -Body $body | ConvertTo-Json -Depth 4
```

### TypeScript / JavaScript (`fetch`)

```ts
const res = await fetch('http://127.0.0.1:8787/v1/decline', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    names: [{ name: 'Tomáš Dvořák' }],
    case: 5,
  }),
});
const { results } = await res.json();
console.log(results[0].output); // "pane Dvořáku"
```

### Python (`requests`)

```python
import requests

r = requests.post(
    "http://127.0.0.1:8787/v1/decline",
    json={
        "names": [{"name": "Jana Nováková"}],
        "case": 5,
        "options": {"greeting_female": "Vážená paní"},
    },
    timeout=5,
)
print(r.json()["results"][0]["output"])  # Vážená paní Nováková
```

### Make.com

1. Přidejte modul **HTTP → Make a request**.
2. **URL:** `https://<váš-server>/v1/decline`, **Method:** `POST`.
3. **Headers:** `Authorization` = `Bearer <klíč>`.
4. **Body type:** Raw, **Content type:** JSON, tělo `{"names":[{"name":"{{1.jmeno}}"}],"case":5}`.
5. Zapněte **Parse response**. Oslovení je v `data.results[1].output`.

Starší scénáře s `GET /api` fungují dál, stačí změnit adresu a klíč.

### Zapier

1. Přidejte akci **Webhooks by Zapier → Custom Request** (Webhooks jsou v Zapieru placená funkce).
2. **Method:** `POST`, **URL:** `https://<váš-server>/v1/decline`.
3. **Data:** `{"names":[{"name":"<pole se jménem>"}],"case":5}`.
4. **Headers:** `Authorization: Bearer <klíč>` a `Content-Type: application/json`.
5. Oslovení vrátí pole `results output`.

### Google Tabulky (Apps Script)

V tabulce otevřete **Rozšíření → Apps Script**, vložte kód a v **Nastavení projektu → Vlastnosti skriptu** přidejte `PADOMAT_KLIC`. Do buňky pak napište `=OSLOVENI(A2:A100)`; celý rozsah se pošle jedním požadavkem (nejvýš 500 jmen).

```js
function OSLOVENI(jmena) {
  const bunky = (Array.isArray(jmena) ? jmena.map((r) => r[0]) : [jmena]).map((b) => String(b).trim());
  const vyplnene = bunky.filter(Boolean);
  if (!vyplnene.length) return '';
  const klic = PropertiesService.getScriptProperties().getProperty('PADOMAT_KLIC');
  const odpoved = UrlFetchApp.fetch('https://<váš-server>/v1/decline', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + klic },
    payload: JSON.stringify({ names: vyplnene.map((name) => ({ name })), case: 5 }),
  });
  const vysledky = JSON.parse(odpoved.getContentText()).results;
  let i = 0;
  return bunky.map((b) => [b ? vysledky[i++].output : '']);
}
```

### CSV z Excelu nebo CRM

Na webu v části **Celý seznam najednou** nahrajte CSV (UTF-8 i windows-1250), vyberte sloupec se jménem a stáhněte soubor s doplněným oslovením, rodem a sloupcem `ke kontrole`. Soubor zůstává v prohlížeči, na server jdou jen jména.

---

## 7. Knihovna `@padomat/core` a CLI

### Přímé použití v kódu (bez HTTP serveru)

Balíčky zatím nejsou na npm. Přidejte je ze sestaveného repozitáře: `npm install ../Padomat/packages/core`.

```ts
import { decline, PadomatEngine, MemoryNameStore } from '@padomat/core';

// Jednorázové volání
const single = await decline('Ing. Pavel Beneš', {
  case: 5,
  options: { useTitle: 'yes' },
});
// single.output === "pane inženýre Beneši"

// Opakované dávkové volání s vlastním úložištěm
const engine = new PadomatEngine({ store: new MemoryNameStore() });
const all = await engine.declineAllCases({ name: 'Jana Nováková' });
```

### Přehled příkazů CLI

Příkaz `padomat` zpřístupníte v repozitáři po `npm run build` příkazem `npm link -w @padomat/cli`. Bez něj pište `node packages/cli/dist/index.js`.

| Příkaz | Popis |
|---|---|
| `padomat "Tomáš Dvořák" --pad 5` | Vypíše 5. pád (`pane Dvořáku`). |
| `padomat "Jana Nováková" --all` | Vypíše tabulku všech 7 pádů. |
| `padomat "Alex Novák" --pohlavi m` | Vynutí mužský rod (`pane Nováku`). |
| `padomat serve` | Spustí lokální HTTP server + webové Hřiště na `127.0.0.1:8787`. |
| `padomat import data/names` | Naimportuje slovník do lokální SQLite databáze. Přijme složku i jeden soubor JSONL. |
| `padomat export --status verified` | Exportuje ověřené tvary ve formátu JSONL. |
| `padomat review` | Interaktivně projde frontu tvarů čekajících na schválení. |
| `padomat warmup jmena.txt` | Předehřeje úložiště ze seznamu jmen (jedno na řádek). |
| `padomat clear-cache` | Smaže automaticky nacachované záznamy z pravidel (zachová `seed` a `verified`). |

Databáze je výchozí v `~/.padomat/padomat.sqlite`. Jinou zvolíte proměnnou `PADOMAT_DB_PATH` nebo volbou `--db`.

---

## 8. Kontrola nejistých jmen — `/v1/review`

Tvary od jazykového modelu a nepotvrzené záznamy slovníku čekají na schválení. Pohodlně je projdete na stránce `/kontrola`, nebo přes API. Obojí je k dispozici u `padomat serve` a v serverless nasazení s Postgresem a `AUTH_MODE=static-key`. Jinde vrací `404`.

```bash
# Co čeká na kontrolu (limit 1 až 100, další stránka přes after=<id posledního záznamu>)
curl -H "Authorization: Bearer <klíč>" "http://127.0.0.1:8787/v1/review?limit=50"

# Potvrzení tvarů
curl -X POST "http://127.0.0.1:8787/v1/review/<id>" \
  -H "Authorization: Bearer <klíč>" \
  -H "content-type: application/json" \
  -d '{"status":"verified"}'
```

- `status` je `verified` (potvrdit) nebo `rejected` (zamítnout).
- Opravené tvary pošlete spolu s potvrzením: `"forms": {"1": "…", "2": "…", …, "7": "…"}`, vždy všech sedm.
- Chyby: `400` neplatné tvary, `401` klíč, `404` neznámý záznam, `415` chybí `content-type: application/json`.
