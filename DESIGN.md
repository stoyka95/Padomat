# DESIGN.md – Pádomat

Vzhled veřejného webu, README a hostovaného adminu. Platí pro Lovable i pro AI nástroje, které upravují UI.

Směr: **technický minimalismus.** Vypadá to jako dobře navržený specifikační list nebo dokumentace nástroje pro vývojáře: přesná mřížka, tenké linky, monospace pro data, jedna signální barva. Žádná zbytečná dekorace.

## Principy

1. **Nástroj, ne reklama.** Nejdůležitější je rychle ukázat, co to umí. Příkaz a výsledek jsou hrdina stránky.
2. **Mřížka a linky místo karet a stínů.** Struktura vzniká z vlasových čar, ne z plovoucích zaoblených boxů.
3. **Jedna barva.** Černá na světlém (a obráceně), šedé odstíny a jedna signální barva pro to, co je důležité (pátý pád, aktivní stav).
4. **Data jsou mono.** Jména, tvary, příkazy, čísla a štítky v monospace. Text v bezpatkovém písmu.
5. **Terminál je první třída.** README, hero i dokumentace ukazují reálné příkazy a výstupy.
6. **Klid.** Žádné animace, které nic neříkají.

## Co nedělat (aby to nevypadalo jako generický „AI web“)

- žádné přechody a záře ve fialové, modré a růžové barvě, žádné gradienty a „glow“ efekty
- žádné sklo (glassmorphism), rozmazané pozadí, plovoucí stíny
- žádné hvězdičky, jiskry, emoji, robotí maskoty ani ilustrace „mozků“ a sítí
- žádné velké zaoblené bento karty ani pastelové barvy
- žádné 3D scény a částicové pozadí
- žádný generický nadpis typu „Revolutionize…“ nebo „Powered by AI“. LLM je volitelná zálohovací funkce, ne hlavní sdělení
- žádné stock fotografie

## Barvy (tokeny)

### Světlé téma

```css
:root {
  --bg: #F5F5F2;          /* téměř bílá, lehce teplá */
  --surface: #FFFFFF;     /* jen pro vstupy a panely, které mají vyniknout */
  --ink: #0F0F10;
  --muted: #6B6B70;
  --line: #D9D9D4;        /* vlasová linka 1 px */
  --line-strong: #0F0F10; /* důrazná linka, hlavní dělení */
  --accent: #FF5A1F;      /* signální oranžová, jen výplně a značky */
  --accent-ink: #C2410C;  /* oranžová pro text a odkazy na světlém pozadí */
  --on-accent: #0F0F10;   /* text na oranžové výplni */
  --ok: #1F9D55;
  --warn: #D99100;
  --danger: #D93636;
}
```

### Tmavé téma (terminál, admin, bloky s kódem)

```css
.dark {
  --bg: #0B0B0C;
  --surface: #111113;
  --ink: #EDEDEE;
  --muted: #8A8A92;
  --line: #25252A;
  --line-strong: #EDEDEE;
  --accent: #FF6A33;
  --accent-ink: #FF8A5C;
  --on-accent: #0B0B0C;
  --ok: #3DBE7A;
  --warn: #F2B230;
  --danger: #FF5A5A;
}
```

Poznámky:
- Oranžová na světlém pozadí nemá dostatečný kontrast pro text, proto pro text a odkazy `--accent-ink`. Kontrast ověř (WCAG AA, 4,5 : 1).
- Téma se řídí systémem (`prefers-color-scheme`) s ručním přepínačem. Bloky s kódem a terminál jsou tmavé v obou tématech.
- shadcn/ui v Lovable očekává proměnné jako trojice HSL. Převeď hex hodnoty a mapuj na `--background`, `--foreground`, `--primary`, `--border` atd.
- Barva nikdy nenese význam sama. Stav (OK, ke kontrole, chyba) doprovoď textem nebo symbolem.

## Typografie

| Role | Písmo | Záloha |
|---|---|---|
| UI a text | **Geist Sans** | Inter |
| Mono (data, kód, štítky) | **Geist Mono** | JetBrains Mono |

Žádné patkové písmo a žádné dekorativní písmo.

**Povinná kontrola češtiny:** každé písmo ověř na řetězci `Příliš žluťoučký kůň úpěl ďábelské ódy ĚŠČŘŽÝÁÍÉÚŮĎŤŇ`. Písmo, které nezobrazí všechny znaky, se nepoužije.

| Prvek | Velikost / řádkování | Poznámka |
|---|---|---|
| Hero | `clamp(40px, 7vw, 88px)` / 1,0 | váha 500, `letter-spacing: -0.03em` |
| H1 | 48 / 1,05 | váha 500, `-0.02em` |
| H2 | 28 / 1,2 | váha 500 |
| H3 | 18 / 1,3 | váha 600 |
| Text | 16 / 1,6 | váha 400 |
| Malý text | 14 / 1,5 | |
| Mono data | 14 / 1,5 | `font-variant-numeric: tabular-nums` |
| Mono štítek | 11–12 | verzálky, `letter-spacing: .06em` |

Čísla v tabulkách a v adminu vždy `tabular-nums`.

## Tvar a mřížka

- **Zaoblení:** 0 až 4 px. Tlačítka, vstupy a panely 2 px. Žádné pilulky.
- **Linky:** 1 px `--line`. Důrazné dělení sekcí 1 px `--line-strong`.
- **Stíny:** žádné. Hloubku tvoří linka a změna pozadí.
- **Mřížka:** 12 sloupců, max šířka 1200 px, mezera 24 px, vertikální rytmus po 8 px. Sekce jsou odděleny celoplošnou linkou.
- **Technické značení:** čísla sekcí (`01 / HŘIŠTĚ`), malé popisky v monu v rozích panelů, drobné metadata řádky (`v0.1.0 · MIT · SQLite · bez účtu`). Nesmí být dekorativní, vždy nesou informaci.
- **Logo:** slovní značka `pádomat` malými písmeny v monu, váha 600, před ní plný čtverec v `--accent` (8 × 8 px). Žádný symbol navíc.

## Komponenty

**Tlačítko.** Primární: plná `--ink` s textem `--bg`, výška 40 px, poloměr 2 px, mono verzálky nebo běžný text. Sekundární: obrys 1 px `--ink`. Hover: obrácení barev, 120 ms. Fokus: 2 px obrys `--accent-ink` s odsazením 2 px.

**Příkazový box.** Řádek s příkazem v monu, před ním `$`, vpravo tlačítko Kopírovat (text, ne ikona). Pozadí `--surface`, linka 1 px.

**Terminál (hřiště).** Tmavý panel s mono textem. Vlevo vstup (jedno jméno na řádek, prompt `›`), vpravo výstup. Nad ním přepínač pádu jako řada čísel `1 2 3 4 5 6 7` (aktivní číslo vyplněné `--accent` s `--on-accent`, vokativ `5` je výchozí). Blikající kurzor jen v aktivním poli.

**Tabulka pádů.** Řádky 1–7: číslo, název pádu (`nominativ`), tvar v monu. Řádek vokativu má vlevo svislou linku `--accent` a tučnější tvar. Žádné barevné čipy.

**Štítek.** Obdélník s obrysem 1 px, mono verzálky 11 px, poloměr 2 px (`API`, `SQLITE`, `MIT`, `VOLITELNÉ`). Aktivní štítek má výplň `--ink`.

**Stav.** Malý čtvereček 8 × 8 px (`--ok`, `--warn`, `--danger`) před textem (`ověřeno`, `ke kontrole`, `zamítnuto`). Nikdy jen barva.

**Tabulka dat.** Hustá (řádek 36–40 px), linky mezi řádky, hlavička v mono verzálkách, čísla zarovnaná doprava.

**Odkaz.** Podtržený, barva `--accent-ink`. Externí odkaz s `↗`.

**Ikony.** Minimum. Preferuj textové znaky (`→ ↗ ⌘ ⏎ ✓`). Pokud je ikona nutná, jedna sada s tahem 1,5 px.

## Stránky a plochy

### 1. README (první dojem na GitHubu)
- Slovní značka, jednovětý popis, řádek štítků (licence, verze, `bez účtu`, `lokálně`).
- Ukázka terminálu hned nahoře: `padomat "Tomáš Dvořák" --pad 5` a výstup `pane Dvořáku`.
- Sekce: Instalace (3 způsoby), Použití (CLI, server, knihovna), Kvalita a limity (upřímně), Konfigurace LLM, Slovník a příspěvky, Licence.
- Krátký záznam terminálu (SVG nebo asciinema), ne GIF s efekty.

### 2. Veřejný web (světlý, s tmavým terminálem)
1. **Hlavička:** logo vlevo, odkazy `Hřiště  Dokumentace  GitHub ↗` vpravo, přepínač tématu. Bez plovoucí pilulky, jen linka pod hlavičkou.
2. **Hero:** velký nadpis (např. „Skloňování českých jmen. Lokálně, bez účtu.“), pod ním příkazový box `npx padomat "Tomáš Dvořák" --pad 5`, vedle tlačítka `Hřiště` a `GitHub ↗`. Řádek metadat (`v0.1.0 · MIT · 7 pádů · LLM volitelný`).
3. **01 / Hřiště:** velký terminál s tabulkou pádů.
4. **02 / Co umí:** mřížka 3 × 2 buněk oddělených linkami, v každé číslo, krátký název a jedna věta (tvary, tituly, firmy, rod, přivlastňovací tvary, jistota).
5. **03 / Kde běží:** tabulka režimů (knihovna, CLI, server, Docker, Supabase) s příkazy.
6. **04 / Kvalita a limity:** poctivý text, co funguje dobře a kde je nejistota (vzácná a cizí jména), jak se nejistota řeší (neutrální oslovení, slovník, vlastní LLM).
7. **Pata:** odkazy, licence, kontakt.

### 3. Dokumentace
Levé menu (mono, číslované sekce), uprostřed text a tabulky parametrů, vpravo obsah stránky. Každý příklad má příkaz, výstup a tlačítko Kopírovat. Vyhledávání na `⌘K`.

### 4. Admin (hostovaná vrstva, tmavý nebo světlý)
- Levý sloupec: Přehled, Fronta ke kontrole, Slovník, Evaluace, Klíče a tenanti, Nastavení LLM. Aktivní položka má vlevo svislou linku `--accent`.
- **Přehled:** řada metrik v buňkách oddělených linkami (dotazy dnes, podíl z úložiště, volání LLM, neutrální oslovení, latence p95), pod tím tabulka posledních událostí.
- **Fronta ke kontrole:** jeden záznam nahoře (jméno, navržené tvary, jistota, zdroj) a pod ním seznam. Klávesy: `J`/`K` další a předchozí, `A` schválit, `E` upravit, `R` zamítnout. Nápověda kláves je vždy vidět.
- **Příkazová paleta** `⌘K` pro přechod mezi sekcemi a akce.
- **Evaluace:** graf přesnosti v čase (čárový, 1 px, bez výplně), srovnání poskytovatelů v tabulce, seznam selhání.

## Pohyb

- Doba 100–150 ms, `ease-out`. Jen změny barvy, obrysu a krátké objevení řádku.
- Žádné parallax, žádné animace při scrollu, žádné plovoucí prvky.
- Kurzor v terminálu bliká. Při `prefers-reduced-motion` se nehýbe nic.

## Texty (tón)

- **Veřejný web a README:** věcné, přesné, bez superlativů. Vykání. Příklad: „Napište jméno a uvidíte všech sedm pádů.“
- **Admin:** krátké věty, bez zdvořilostních frází. Příklad: „12 jmen čeká na kontrolu.“
- **Chyby:** řeknou, co se stalo a co dál. Příklad: „Klíč není platný. Zkontrolujte, zda je zadán celý.“
- **Typografie:** nezlomitelná mezera za jednopísmennými předložkami a spojkami, tisíce oddělené mezerou (1 000), české uvozovky „takto“, správná pomlčka.

## Přístupnost

- Kontrast AA, viditelný fokus, plná ovladatelnost klávesnicí.
- Výstup hřiště má `aria-live="polite"`.
- Cíle kliknutí aspoň 40 × 40 px.
- Kopírovací tlačítka oznamují výsledek textem („Zkopírováno“).

## Poznámky pro implementaci

- Základ: React, Vite, Tailwind, shadcn/ui. Barvy a písma jako CSS proměnné.
- Web a admin patří do hostované vrstvy. Veřejný repozitář má README a dokumentaci, které používají stejné tokeny (SVG ukázky terminálu).
- Název „Pádomat“ je pracovní. Před tvorbou loga ověř dostupnost domény padomat.cz (a IDN s diakritikou), názvu na npm a organizace na GitHubu.
