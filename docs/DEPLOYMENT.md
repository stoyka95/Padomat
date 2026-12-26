# Nasazení, cachování a provozní návody — Pádomat

Praktický průvodce nasazením Pádomatu na vlastní VPS s doménou a HTTPS, na Supabase, PaaS platformy (Coolify, Railway, Fly.io, Render), Cloudflare Workers i pro lokální provoz a efektivní cachování.

---

## Obsah

1. [VPS + vlastní doména + automatické HTTPS (Docker + Caddy)](#1-vps--vlastní-doména--automatické-https-docker--caddy)
2. [VPS bez Dockeru (Node.js 22 + systemd + Nginx)](#2-vps-bez-dockeru-nodejs-22--systemd--nginx)
3. [Supabase (Edge Function + PostgreSQL)](#3-supabase-edge-function--postgresql)
4. [Další platformy (Coolify, Railway, Fly.io, Cloudflare Workers)](#4-další-platformy-kam-pádomat-patří)
   - [Vercel](#vercel)
5. [Napojení do automatizací a CRM (Make.com, n8n, Zapier, CRM)](#5-napojení-do-automatizací-a-crm)
6. [Cachování, výkon a úspora nákladů](#6-cachování-výkon-a-úspora-nákladů)
7. [Jak Pádomat používat nejlépe (Best Practices)](#7-jak-pádomat-používat-nejlépe)
8. [Bezpečnost, zálohování a GDPR](#8-bezpečnost-zálohování-a-gdpr)

---

## 1. VPS + vlastní doména + automatické HTTPS (Docker + Caddy)

Nejjednodušší produkční varianta pro vlastní server (Hetzner, Wedos, Contabo, DigitalOcean, VPS Centrum…). Běžící server zabere kolem 100 MB paměti, kvůli sestavení obrazu ale počítejte aspoň s 1 GB.

### Krok 1: DNS záznam domény

U registrátora domény nastavte `A` záznam (případně `AAAA` pro IPv6):

```text
api.vasedomena.cz   A   <IP_ADRESA_VASEHO_VPS>
```

### Krok 2: Stažení a konfigurace na VPS

```bash
git clone https://github.com/stoyka95/Padomat.git /opt/padomat
cd /opt/padomat
cp .env.example .env
```

Upravte `.env` (vygenerujte silný klíč např. přes `openssl rand -hex 24`):

```env
AUTH_MODE=static-key
PADOMAT_API_KEY=vas-silny-nahodny-klic
PADOMAT_LLM_PROVIDER=none
```

### Krok 3: Spuštění přes `docker-compose.yml`

V repozitáři je připravený [docker-compose.yml](../docker-compose.yml). Spusťte kontejner (poslouchá jen na `127.0.0.1:8787` uvnitř serveru):

```bash
docker compose up -d --build
```

Naimportujte slovník do trvalého úložiště:

```bash
docker compose exec padomat node packages/cli/dist/index.js import data/names
```

### Krok 4: HTTPS přes Caddy (automatický Let's Encrypt certifikát)

Nainstalujte [Caddy](https://caddyserver.com/) na VPS a do `/etc/caddy/Caddyfile` vložte:

```caddyfile
api.vasedomena.cz {
    encode zstd gzip
    reverse_proxy 127.0.0.1:8787

    # Ostatní bezpečnostní hlavičky posílá Pádomat sám
    header Strict-Transport-Security "max-age=31536000"

    # DŮLEŽITÉ: nelogovat query string (obsahuje legacy parametr ?klic=...)
    log {
        output file /var/log/caddy/padomat.log
        format filter {
            wrap json
            fields {
                request>uri query {
                    replace klic REDACTED
                    replace jmeno REDACTED
                }
            }
        }
    }
}
```

```bash
sudo systemctl reload caddy
```

Ověření:

```bash
curl https://api.vasedomena.cz/healthz
curl -H "Authorization: Bearer vas-silny-nahodny-klic" \
  -H "content-type: application/json" \
  -d '{"names":[{"name":"Tomáš Dvořák"}],"case":5}' \
  https://api.vasedomena.cz/v1/decline
```

---

## 2. VPS bez Dockeru (Node.js 22 + systemd + Nginx)

Pokud nechcete Docker, stačí Node.js 22.13 nebo novější (starší 22.x neumí vestavěné SQLite bez přepínače):

```bash
sudo git clone https://github.com/stoyka95/Padomat.git /opt/padomat
sudo chown -R "$USER" /opt/padomat
cd /opt/padomat
npm ci
npm run build

# Složka s databází patří uživateli, pod kterým server poběží
sudo install -d -o www-data -g www-data /var/lib/padomat
sudo -u www-data node packages/cli/dist/index.js import data/names --db /var/lib/padomat/padomat.sqlite

# Klíč k API, čitelný jen pro správce
echo "PADOMAT_API_KEY=$(openssl rand -hex 24)" | sudo install -m 600 /dev/stdin /etc/padomat.env
```

Vytvořte `/etc/systemd/system/padomat.service`:

```ini
[Unit]
Description=Padomat Czech Name Declension Server
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/padomat
Environment=NODE_ENV=production
Environment=PADOMAT_HOST=127.0.0.1
Environment=PADOMAT_PORT=8787
Environment=AUTH_MODE=static-key
Environment=PADOMAT_DB_PATH=/var/lib/padomat/padomat.sqlite
EnvironmentFile=/etc/padomat.env
ExecStart=/usr/bin/node /opt/padomat/packages/cli/dist/index.js serve
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now padomat
```

V Nginxu přesměrujte `https://api.vasedomena.cz` na `http://127.0.0.1:8787` a vypněte logování query parametrů (`access_log /var/log/nginx/padomat.log` s vlastním `log_format`, který používá `$uri` místo `$request_uri`, aby se nelogoval `klic` ani `jmeno`).

---

## 3. Supabase (Edge Function + PostgreSQL)

Pádomat obsahuje čistě web-standardní jádro `@padomat/core`, Postgres úložiště `@padomat/store-postgres` a obal `@padomat/edge-supabase`.

### Krok 1: Databázové schéma v Supabase SQL Editoru

Spusťte obsah souboru [postgres-schema.sql](postgres-schema.sql):

Soubor vytvoří tabulku `name_tokens` a zapne na ní Row Level Security. Bez RLS by ji mohl číst i měnit kdokoli s veřejným klíčem `anon`.

### Krok 2: Supabase Secrets

```bash
supabase secrets set AUTH_MODE=static-key
supabase secrets set PADOMAT_API_KEY="vas-silny-klic"
# Volitelně LLM fallback (Gemini, Anthropic, OpenAI, OpenRouter, openai-compatible):
# supabase secrets set PADOMAT_LLM_PROVIDER=openrouter PADOMAT_LLM_MODEL=google/gemini-3.6-flash PADOMAT_LLM_API_KEY="sk-or-v1-..."
```

### Krok 3: Zabalení Pádomatu do jednoho souboru

Balíčky nejsou na npm, proto je do funkce přidáte jako jeden soubor. V repozitáři Pádomatu po `npm install` a `npm run build` spusťte (cestu upravte podle svého projektu Supabase):

```bash
npx esbuild packages/edge-supabase/dist/index.js --bundle --format=esm --platform=node \
  --outfile=../muj-projekt/supabase/functions/padomat/padomat.js
```

### Krok 4: Edge Function (`supabase/functions/padomat/index.ts`)

```ts
import { Pool } from 'npm:pg@8';
import { createSupabaseHandler } from './padomat.js';

// SUPABASE_DB_URL doplňuje Supabase samo
const pool = new Pool({ connectionString: Deno.env.get('SUPABASE_DB_URL'), max: 3 });

Deno.serve(createSupabaseHandler({
  pg: pool,
  env: Deno.env.toObject(),
  basePath: '/padomat', // Supabase předává v cestě i název funkce
}));
```

Nasazení:

```bash
supabase functions deploy padomat --no-verify-jwt
```

*(Přepínač `--no-verify-jwt` je nutný, pokud chcete volat i legacy `GET /api?klic=…` nebo vlastní Bearer klíč mimo Supabase Auth.)*

API pak běží na `https://<projekt>.supabase.co/functions/v1/padomat/v1/decline`. Webové hřiště a `/kontrola` na výchozí adrese Supabase nefungují, protože HTML tam posílá jako prostý text. Potřebujete-li je, použijte vlastní doménu nebo Vercel.

---

## 4. Další platformy, kam Pádomat patří

| Platforma | Proč dává smysl | Jak nasadit |
|---|---|---|
| **Coolify / Dokploy** *(self-hosted PaaS)* | 1-klik nasazení z GitHubu, automatické HTTPS i zálohy | Přidejte GitHub repozitář, build pack = **Dockerfile**, nastavte `AUTH_MODE=static-key`, `PADOMAT_API_KEY`, připojte volume na `/data`. |
| **Railway / Render / Fly.io** | Rychlý cloud bez správy Linuxu | Připojte repozitář (použije `Dockerfile`), nastavte `PADOMAT_API_KEY` a přidejte trvalý disk na `/data`. `padomat serve` ukládá jen do SQLite, Postgres používá pouze serverless varianta. |
| **Cloudflare Workers** | Bez serveru, blízko uživatelům | `@padomat/core` používá jen webové standardy. Balíček `@padomat/server` importuje i adaptér pro Node.js, proto zapněte `nodejs_compat`. Tuhle variantu jsme zatím nezkoušeli. |
| **Vlastní Node / Next.js / NestJS backend** | Žádné síťové volání | Přidejte balíček ze sestaveného repozitáře (`npm install ../Padomat/packages/core`) a importujte `decline` z `@padomat/core`. HTTP server nepotřebujete. |
| **100 % offline firemní intranet + Ollama** | Žádná data neopouštějí firemní síť (striktní GDPR) | Spusťte lokálně Ollama (`qwen2.5:7b`) a nastavte `PADOMAT_LLM_PROVIDER=openai-compatible` + `PADOMAT_LLM_BASE_URL=http://127.0.0.1:11434/v1`. |

### Vercel

Repozitář obsahuje `api/index.ts` (serverless funkce) a `vercel.json`. Propojte repozitář s projektem na Vercelu, framework nechte na „Other“ a nastavte proměnné prostředí:

| Proměnná | Hodnota |
|---|---|
| `AUTH_MODE` | `static-key` |
| `PADOMAT_API_KEY` | silný náhodný klíč (`openssl rand -hex 24`), určený pro volající API |
| `PADOMAT_PUBLIC_PLAYGROUND` | `true` = hřiště na webu funguje bez klíče (jen pravidla a slovník, bez LLM, s limity). Výchozí je vypnuto. |
| `PADOMAT_PLAYGROUND_RATE_LIMIT` | volitelně, požadavků za minutu na klienta (výchozí 120) |
| `PADOMAT_LLM_PROVIDER`, `PADOMAT_LLM_MODEL`, `PADOMAT_LLM_API_KEY` | volitelný LLM. Při chybné konfiguraci (např. chybí klíč) služba běží dál bez LLM a důvod zapíše do logu. |

Úložiště je na Vercelu jen v paměti a po studeném startu se předvyplní ze všech souborů `data/names/*.jsonl`. Naučená jména se tedy neuchovají, dokud nepřipojíte databázi.

**Trvalé úložiště (doporučeno).** V projektu na Vercelu otevřete **Storage → Create Database → Neon** a databázi propojte s projektem. Vercel sám doplní `DATABASE_URL`. Pak přidejte:

| Proměnná | Hodnota |
|---|---|
| `DATABASE_URL` | libovolný Postgres (Neon, Supabase, vlastní). Stačí i `POSTGRES_URL`. |
| `PADOMAT_DB_MIGRATE` | `true` = při startu vytvoří chybějící tabulky. Bez ní spusťte [postgres-schema.sql](postgres-schema.sql) ručně. |

Po novém nasazení se jména z pravidel a LLM ukládají natrvalo a na `/kontrola` je můžete potvrzovat a opravovat (přihlášení klíčem `PADOMAT_API_KEY`). Při výpadku databáze služba odpovídá ze slovníku a pravidel.

---

## 5. Napojení do automatizací a CRM

- **Make.com:** modul **HTTP → Make a request** (`GET /api` nebo `POST /v1/decline`), [krok za krokem](API.md#makecom). Při migraci ze starších scénářů stačí změnit URL a klíč.
- **Zapier:** akce **Webhooks by Zapier → Custom Request**, [krok za krokem](API.md#zapier).
- **Jednorázově z Excelu:** na webu Pádomatu nahrajte CSV a stáhněte ho s doplněným oslovením.
- **n8n:** uzel **HTTP Request** → metoda `POST`, URL `https://api.vasedomena.cz/v1/decline`, autentizace Header Auth (`Authorization: Bearer <klíč>`). Pro zpracování 100 kontaktů najednou pošlete pole v jednom dotazu.
- **CRM (Creatio, Raynet, HubSpot, Pipedrive, eWay-CRM):** volejte Pádomat **jednou při založení nebo úpravě kontaktu** a výsledek uložte do vlastního pole `Oslovení (5. pád)` přímo v CRM. Při rozesílání e-mailů už pak API nemusíte volat opakovaně.
- **Google Sheets / Excel:** přes Google Apps Script (viz [docs/API.md](API.md#google-tabulky-apps-script)) nebo Power Query (`Web.Contents`).

---

## 6. Cachování, výkon a úspora nákladů

Pádomat je navržený tak, aby byl rychlý a levný i při desetitisících dotazů denně. Správné cachování funguje ve **4 vrstvách**:

### Vrstva 1: Vestavěná tokenová cache (`SQLite` / `Postgres`)
- Pádomat neukládá celá jména, ale **jednotlivé tokeny** `(token_norm, kind, gender)` — tedy zvlášť křestní jméno a zvlášť příjmení.
- Když jednou vyskloňujete *Tomáš Dvořák* a pak *Petr Dvořák*, příjmení *Dvořák* se už čte rovnou z databáze (`source: "store"`).
- Priorita: `verified` (seed / ručně schválené) má vždy přednost před `auto`. Ověřený záznam se nikdy nepřepíše.

### Vrstva 2: Předehřátí (`padomat warmup`) před velkou rozesílkou
Máte export 5 000 jmen před kampaní? Předehřejte lokální DB předem:

```bash
node packages/cli/dist/index.js warmup seznam-jmen.txt
# Pak zkontrolujte a schvalte nejisté případy:
node packages/cli/dist/index.js review
```

V době ostré rozesílky se pak tato jména čtou rovnou z lokální databáze, bez volání LLM. Frontu můžete projít i v prohlížeči na `/kontrola`.

### Vrstva 3: Cache na straně CRM / aplikace (největší úspora)
- Skloňování jména je deterministické — jednou vypočítané oslovení uložte přímo ke kontaktu do databáze/CRM (`salutation_vocative`, `salutation_source`, `salutation_updated_at`).
- Znovu volejte API jen tehdy, když se změní jméno, titul nebo pohlaví kontaktu.

### Vrstva 4: HTTP / Reverse Proxy cache (volitelné)
- Pokud voláte `GET /api` s opakujícími se dotazy a neměníte slovník každou sekundu, můžete na interní aplikační cache (Redis / in-memory LRU s klíčem `hash(name + gender + case + options)`) cachovat výsledky na 24 hodin.
- **Pozor:** Nepoužívejte veřejnou CDN cache (např. Cloudflare Cache) pro API obsahující osobní jména a API klíče.

### Údržba cache po aktualizaci Pádomatu
Když aktualizujete verzi Pádomatu s vylepšenými pravidly, vyčistěte jedním příkazem staré automaticky nacachované výsledky (ověřené a seed záznamy zůstanou nedotčené):

```bash
node packages/cli/dist/index.js clear-cache
```

---

## 7. Jak Pádomat používat nejlépe

1. **Vždy posílejte rod, pokud ho znáte.** Máte v CRM pole `Pohlaví` / `Oslovení`? Pošlete `gender: "m" | "f"` (nebo `pohlavi=2|1`). U cizích a obourodých jmen (*Alex*, *Nikola*, *Saša*, *Kim*) tím odpadne hlavní zdroj nejistoty.
2. **Dávkujte (batching).** Místo 200 samostatných HTTP požadavků pošlete 1 požadavek `POST /v1/decline` s polem 200 jmen (limit je 500 jmen na request).
3. **Respektujte neutrální oslovení.** Když `source === "neutral"`, zobrazte v e-mailu bezpečný pozdrav (např. `Dobrý den,`) místo riskantního oslovení — vyhnete se trapným chybám u zákazníků.
4. **Hlídání kvality přes `needs_review`.** Pokud zapnete LLM fallback, pravidelně projděte frontu (`/kontrola` nebo `padomat review`). Schválené tvary přejdou do `verified` a už nikdy nebudou znovu volat LLM.
5. **Sdílejte vlastní slovník.** Ověřené tvary můžete kdykoli vyexportovat a zálohovat:
   ```bash
   node packages/cli/dist/index.js export --status verified > zaloha-slovniku.jsonl
   ```

---

## 8. Bezpečnost, zálohování a GDPR

- **Nikdy nespouštějte `AUTH_MODE=none` na veřejné IP (`0.0.0.0`).** Server tuto konfiguraci sám odmítne spustit.
- **Maskujte logy proxy.** V Caddy/Nginxu nikdy nelogujte parametry `klic` ani `jmeno`.
- **GDPR výhoda tokenového uložení:** databáze `name_tokens` ukládá jen samostatná křestní jména a samostatná příjmení bez vazby na konkrétní osobu, e-mail či firmu.
- **Záloha SQLite na VPS (1 řádek do cronu):**
  ```bash
  0 3 * * * sqlite3 /var/lib/padomat/padomat.sqlite ".backup '/var/backups/padomat-$(date +\%F).sqlite'"
  ```
- **Aktualizace na VPS:**
  ```bash
  cd /opt/padomat
  git pull
  docker compose up -d --build
  docker compose exec padomat node packages/cli/dist/index.js clear-cache
  docker compose exec padomat node packages/cli/dist/index.js import data/names
  ```
  Import zachová vaše potvrzení a zamítnutí nejistých jmen. Přepíše ale vlastní opravy u jmen, která už slovník obsahuje jako ověřená, proto si je předem uložte příkazem `export --status verified`.
