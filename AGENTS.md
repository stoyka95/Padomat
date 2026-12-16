# AGENTS.md – Pádomat

Pokyny pro AI vývojové nástroje (Claude Code, Codex, Antigravity). Claude Code čte `CLAUDE.md`, který tento soubor importuje. Související dokumenty:

- `TECH.md` – architektura, API, datový model, pipeline
- `DESIGN.md` – vzhled webu, README a adminu

## Co projekt je

Pádomat je otevřená služba pro automatické skloňování českých i cizích osobních jmen. Hlavní použití je 5. pád pro oslovení („pane Dvořáku“). Dále umí všech 7 pádů, rod, tituly, rozpoznání firmy místo osoby a přivlastňovací tvary.

- **Local-first.** Kdokoli ho spustí lokálně zdarma, bez účtu. LLM je volitelný.
- **Open core.** Jádro, CLI, server a úložiště jsou veřejné (MIT). Hostovaná vrstva (tenanti, klíče, kredity, admin) je v samostatném soukromém repozitáři.
- **Supabase je volitelný.** Je to jedna implementace úložiště a jedno místo nasazení, jádro na něm nezávisí.
- **Kompatibilita:** legacy endpoint `GET /api` je kompatibilní s veřejně dokumentovaným rozhraním sklonovani-jmen.cz, aby šlo přepnout stávající integrace změnou URL. Implementace je vlastní.

## Nejdůležitější pravidla

1. **Přesnost před pokrytím.** Při nejistotě vrať nízkou jistotu (`confidence`), nikdy vymyšlený tvar. Pipeline pak vrátí neutrální oslovení („Dobrý den“).
2. **Jádro je čisté.** `packages/core` nesmí importovat `node:*`, `Deno.*` ani `Bun.*`, nesmí dělat I/O a používá jen webové standardy (`fetch`, `crypto.subtle`, `URL`, `TextEncoder`). Vše ostatní jde přes rozhraní `NameStore`, `LlmProvider` a `Hooks`. Hlídá to lint pravidlo, nevypínej ho.
3. **Úložiště jsou zaměnitelná.** Každá implementace `NameStore` musí projít sdílenou sadou kontraktních testů. Nová funkce úložiště se nejdřív přidá do rozhraní a do kontraktních testů, teprve potom do implementací.
4. **Žádný hardcoding testů.** Selhávající případ oprav obecným pravidlem nebo záznamem ve slovníku. Nikdy nepřidávej `if (name === "…")`, aby prošel test.
5. **Zadržená sada je nedotknutelná.** `holdout` slouží jen k měření. Nečti ji, neupravuj ji, nelaď podle ní. Spouští se jen příkazem `npm run eval:holdout`, který vypisuje souhrnná čísla.
6. **LLM je záloha, ne zdroj pravdy.** Pořadí: úložiště a slovník, pravidla, LLM. Každý výstup LLM se validuje a ukládá se jako `review`, dokud ho nikdo nepotvrdí.
7. **Nevymýšlej lingvistiku.** Nejsi-li si jistý českým tvarem, zeptej se nebo označ nejisté. Tvary v testech a v seed slovníku musí být ověřené rodilým mluvčím.

## Veřejný repozitář: hygiena

Repozitář je nebo bude veřejný. Proto platí:

- **Žádná reálná jména** z CRM ani z jiných zdrojů v kódu, fixtures, testech, commitech, issue ani ukázkách. Fixtures jsou syntetické nebo ověřená běžná jména bez vazby na osobu.
- **Žádná tajemství.** Klíče a hesla jen v prostředí a ve správci tajemství, `.env` v `.gitignore`.
- **Žádné interní názvy** firem, systémů, doménových adres ani zákazníků.
- **Žádné texty, data ani kód konkurenčních služeb.** Neukládej jejich výstup do slovníku ani do testů. Kompatibilní rozhraní je v pořádku, převzaté popisy ne.
- **Hostovaná vrstva a testovací sady z reálných dat** jsou v soukromých repozitářích a do veřejného se nikdy nekopírují.
- Nepoužívej jazykové modely MorphoDiTa/MorfFlex (CC BY-NC-SA, jen nekomerční použití).

## Struktura repozitáře

```
packages/
  core/             pipeline, pravidla, validace, rozhraní, úložiště paměť/JSON
  llm/              adaptéry poskytovatelů (jen fetch)
  store-sqlite/     úložiště na SQLite
  store-postgres/   úložiště na Postgres (funguje i se Supabase)
  server/           HTTP server (legacy /api, /v1/decline, /healthz)
  cli/              padomat, padomat serve, review, import, export, warmup
  edge-supabase/    obal pro Supabase Edge Function
data/               seed slovník (JSONL) a tituly
docs/               dokumentace a ukázky
tests/              kompatibilita (tests/compat), integrační testy
scripts/            pomocné skripty
```

Hostovaná vrstva (tenanti, klíče, kredity, admin UI ve Lovable, migrace Supabase) je v samostatném soukromém repozitáři a používá tyto balíčky jako závislosti.

## Příkazy

Skutečné názvy potvrď v `package.json`. Cílový stav:

- `npm run build` – sestavení balíčků
- `npm test` – jednotkové testy a kontraktní testy úložišť
- `npm run test:compat` – testy kompatibility legacy endpointu
- `npm run lint && npm run typecheck`
- `npm run data:check` – validace seed slovníku
- `npm run eval:tuning` – vyhodnocení na ladicí sadě (soukromá, smíš číst výsledky)
- `npm run eval:holdout` – zadržená sada, jen souhrnná čísla
- `padomat serve` – lokální server

## Pracovní postup

1. Přečti `TECH.md`, než sáhneš na API, rozhraní, datový model nebo pipeline. Před změnou vzhledu přečti `DESIGN.md`.
2. Nejdřív test, pak kód. Testy kompatibility jsou v `tests/compat/` a vycházejí z příkladů v `TECH.md` (oddíl 4.3).
3. Po změně v `core/rules`, `core/parse` nebo `llm` spusť `npm run eval:tuning` (pokud je soukromá sada k dispozici) a porovnej s předchozím během. Regrese znamená, že změna se nemerguje.
4. Malé commity, jedna změna na commit.
5. Před tvrzením „hotovo“ spusť testy, lint, typecheck a uveď výsledky.
6. Změní-li se API, rozhraní nebo datový model, aktualizuj `TECH.md`.

## Konvence

- **Jazyk:** identifikátory a komentáře v kódu anglicky. Dokumentace, README, texty v UI a chybové zprávy pro člověka česky.
- **TypeScript:** `strict`, žádné `any` bez komentáře proč. Vstupy API validuj (např. zod), výstup LLM validuj JSON schématem.
- **Chyby:** legacy endpoint vrací holé číslo chyby, v1 používá správné HTTP stavy.
- **Legacy parametry** mají české názvy (`klic`, `pad`, `jmeno`, …). Nepřejmenovávej je.
- **Závislosti:** minimum. Do `core` žádné závislosti, které nejsou čistý JS/TS pro webové standardy. Každou novou závislost zdůvodni a ověř licenci (MIT nebo obdobná).
- **Typografie v UI a dokumentaci:** za jednopísmennými předložkami a spojkami (k, s, v, z, o, u, a, i) patří nezlomitelná mezera.

## Doménový základ: čeština

- Pády: 1 nominativ, 2 genitiv, 3 dativ, 4 akuzativ, 5 vokativ, 6 lokál, 7 instrumentál.
- Ženská příjmení na -ová, -á (Nováková, Novotná) jsou přídavná jména. Vokativ se rovná nominativu (paní Nováková).
- Existují nepřechýlená ženská příjmení (např. cizí jména). Rod pak určuje kontext (křestní jméno, titul, parametr `pohlavi`).
- Příklady vokativu: Petr → Petře, Jan → Jane, Pavel → Pavle, Tomáš → Tomáši, Dvořák → Dvořáku, Beneš → Beneši, Zdeněk → Zdeňku, Marek → Marku, Svoboda → Svobodo, Jana → Jano, Eva → Evo.
- Obourodá jména (Alex, Michel, Nicolle) bez kontextu nelze spolehlivě určit. Použij křestní jméno, příjmení, titul nebo parametr, jinak nízká jistota.
- Firmy a organizace (s. r. o., a. s., spol.) nejsou osoby. V 5. pádu se vrací oslovení firmy („Vážení“).

## Rozdělení práce mezi nástroje

- **Claude Code (hlavní):** jádro, pravidla, adaptéry, testy, evaluační smyčka, migrace.
- **Codex (druhý pár očí):** nezávislá revize pull requestů a generování dalších testovacích případů. Jen čte a navrhuje, merge řeší člověk.
- **Antigravity:** volitelně pro kontrolu webu a README v prohlížeči.
- **Lovable:** jen admin a veřejný web v soukromé hostované vrstvě. `DESIGN.md` a relevantní část `TECH.md` se nahrají do znalostí projektu jednou, prompty zůstávají krátké a sloučené.

## Definice hotového

- Testy, kontraktní testy, lint a typecheck prochází.
- Eval na ladicí sadě se nezhoršil (pokud je k dispozici). `holdout` ověřuje jen člověk.
- Žádná tajemství, reálná jména ani interní názvy v diffu.
- `TECH.md` odpovídá změnám.
