# ▪ pádomat

Otevřená knihovna, CLI a HTTP server pro automatické skloňování českých i cizích osobních jmen.

`MIT` · `v0.1.0` · `bez účtu` · `lokálně` · `7 pádů` · `LLM volitelný`

![Ukázka terminálu Pádomat](docs/terminal-demo.svg)

```bash
$ padomat "Tomáš Dvořák" --pad 5
pane Dvořáku
```

Hlavní použití je 5. pád pro oslovení („pane Dvořáku“, „paní Nováková“, „pane inženýre“). Pádomat dále zvládá všech 7 pádů, určení rodu, tituly, rozpoznání firmy místo osoby a přivlastňovací tvary.

---

## Instalace

### 1. Z repozitáře (Node.js ≥ 22.5)

```bash
git clone https://github.com/stoyka95/Padomat.git
cd Padomat
npm install
npm run build
```

### 2. Docker

```bash
docker build -t padomat .
docker run --rm -p 8787:8787 -e AUTH_MODE=static-key -e PADOMAT_API_KEY=tajny-klic padomat
```

### 3. Jako knihovna v TypeScriptu / JavaScriptu

```ts
import { decline } from '@padomat/core';

const res = await decline('Tomáš Dvořák', { case: 5 });
console.log(res.output); // pane Dvořáku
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

# Lokální HTTP server (výchozí 127.0.0.1:8787, SQLite v ~/.padomat/)
node packages/cli/dist/index.js serve

# Import seed slovníku a ruční kontrola fronty
node packages/cli/dist/index.js import data/names/seed-cs.jsonl
node packages/cli/dist/index.js review
```

### HTTP server (kompatibilní legacy `/api` i nové `/v1/decline`)

```bash
# Legacy endpoint (kompatibilní rozhraní)
curl -G "http://127.0.0.1:8787/api" \
  --data-urlencode "pad=5" \
  --data-urlencode "format=json" \
  --data-urlencode "jmeno=Tomáš Dvořák"

# Nové API v1
curl -X POST "http://127.0.0.1:8787/v1/decline" \
  -H "content-type: application/json" \
  -d '{"names":[{"name":"Ing. Pavel Beneš"}],"case":5}'
```

---

## Kvalita a limity

- **Přesnost před pokrytím.** Pokud si Pádomat není tvarem nebo rodem dostatečně jistý (pod prahem `x-min-jistota`, výchozí `0.8`), nevrací vymyšlený tvar, ale bezpečné neutrální oslovení („Dobrý den“).
- **Bez LLM** běží čistě lokální slovník a česká pravidla. U běžných českých jmen a příjmení je přesnost vysoká, u vzácných a cizích jmen může být nižší.
- **Zlepšení kvality:** přidejte ověřené tvary do lokálního slovníku (`padomat import` / `padomat review`) nebo zapněte volitelný LLM fallback.

---

## Konfigurace LLM (volitelné)

Ve výchozím nastavení (`PADOMAT_LLM_PROVIDER=none`) neopouštějí žádná jména váš počítač. Podporovaní poskytovatelé: `gemini`, `anthropic`, `openai`, `openai-compatible` (Ollama, LM Studio, vLLM).

```bash
export PADOMAT_LLM_PROVIDER=openai-compatible
export PADOMAT_LLM_BASE_URL=http://127.0.0.1:11434/v1
export PADOMAT_LLM_MODEL=qwen2.5:7b
```

Každý výstup z LLM prochází validací a ukládá se ve stavu `review`, dokud ho neschválíte.

---

## Architektura a dokumentace

- [TECH.md](TECH.md) – architektura, API, pipeline, datový model
- [DESIGN.md](DESIGN.md) – vizuální principy a tokeny
- [AGENTS.md](AGENTS.md) – pravidla vývoje a hygieny repozitáře
- [CONTRIBUTING.md](CONTRIBUTING.md) – jak přispět kódem nebo tvary do slovníku

## Licence

MIT – viz [LICENSE](LICENSE).
