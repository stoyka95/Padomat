# DESIGN.md – Pádomat

Vzhled veřejného webu, README a adminu. Platí pro AI nástroje i lidi, kteří upravují UI.

Směr: **pád je pád.** Slovo „pád“ znamená gramatický pád i spadnutí. Jméno stojí přes celou obrazovku, při změně pádu stará koncovka spadne na hromadu a nová dopadne na její místo. Všechno ostatní na stránce je klidné a slouží tomu, aby se nástroj dal hned použít.

## Principy

1. **Jméno je hrdina.** První obrazovka je živá ukázka, ne slogan. Kdokoli tam napíše svoje jméno.
2. **Barva = pád.** Sedm pádů má sedm barev a nikde jinde se tyto barvy nepoužívají jako ozdoba.
3. **Pohyb něco říká.** Padá jen to, co se opravdu mění. Kmen jména se nehne.
4. **Dvě písma.** Hravé na jména a nadpisy, čitelné na všechno ostatní. Třetí se nepřidává, ani na kód.
5. **Nástroj funguje i bez efektů.** Klávesnice, čtečka i omezený pohyb dostanou totéž.

## Co nedělat

- žádné přechody, záře, sklo, rozmazání ani stíny
- žádné štítky verzálkami nad nadpisy, číslování sekcí (`01 /`), tečky mezi údaji (`A · B · C`)
- žádné hvězdičky, jiskry, roboti, emoji ani ilustrace „AI“
- žádné automatické smyčky animací, žádné postupné vyplouvání každé sekce

## Barvy (tokeny)

Zdroj pravdy je `packages/server/src/web-theme.ts`.

| Token | Světlé | Tmavé | Použití |
|---|---|---|---|
| `--c1` … `--c7` | `#FFD84D` `#7FD1FF` `#86E3A1` `#FFA6CF` `#FF7A5C` `#C3AEFF` `#4FD9C8` | stejné | 1. až 7. pád, text na nich je vždy `--plum` |
| `--plum` | `#1B0F3B` | stejná | text na barvách, patička, blok s kódem |
| `--bg` | `#FFFFFF` | `#140A2E` | pozadí stránky |
| `--surface` | `#F4F1FB` | `#22163F` | panel nástroje |
| `--ink` | `#1B0F3B` | `#FFFFFF` | text, hlavní tlačítko |
| `--muted` | `#645A80` | `#B4A9D2` | vedlejší text |
| `--line` / `--control` | `#DCD5EC` / `#8A7FA8` | `#3A2C5E` / `#8172AB` | dělicí linky / okraje polí |
| `--ok` `--warn` `--danger` | `#117A48` `#9A5B00` `#C22A2A` | `#6FE0A2` `#FFC861` `#FF8F8F` | stavy, vždy i slovem |

Téma se řídí systémem s ručním přepínačem. Úvodní plocha má v obou tématech barvu zvoleného pádu.

## Typografie

| Role | Písmo |
|---|---|
| Jména, nadpisy, čísla pádů, logo | **Titan One** (jediný řez) |
| Text, ovládání, kód | **DM Sans** (400 až 700) |

Obě písma jsou součástí balíčku `server` (OFL), stránka nic nestahuje z cizích domén. Nové písmo musí zobrazit `Příliš žluťoučký kůň úpěl ďábelské ódy ĚŠČŘŽÝÁÍÉÚŮĎŤŇ`.

- Jméno v úvodu: velikost počítá skript tak, aby se nejdelší ze sedmi tvarů vešel na šířku i výšku. Při změně pádu se proto velikost nemění.
- H2 `clamp(36px, 6vw, 84px)` / 1,0. H3 20 / 1,3. Text 17 / 1,55, nejmenší 14.

## Tvar a mřížka

- Obsah nejvýš 1440 px, okraj `clamp(16px, 4vw, 56px)`, zarovnání vlevo.
- Tlačítka a záložky plně zaoblené, dlaždice pádů 20 px, velké panely 32 až 40 px, pole 12 px.
- Obrys 3 px `--plum` mají jen věci přímo na barevné ploše (dlaždice pádů, pole se jménem, spadlá písmena).

## Komponenty

- **Dlaždice pádu:** číslo v Titan One a školní otázka. Vybraná má pozadí `--plum`. Ovládá úvod i seznam zároveň.
- **Hromada:** spadlá písmena v barvě pádu, ze kterého pocházejí. Dají se odhrnout ukazatelem. Nikdy nepřekrývají text.
- **Řádek výsledku:** oslovení v Titan One, pod ním původní jméno, rod a zdroj slovy. Nejisté má „zkontrolujte“.
- **Sedm tvarů:** sedm barevných dlaždic, na mobilu řádky.
- **Karty postupu:** čtyři barevné listy, které se při posouvání překrývají (slovník, pravidla, model, radši nic).
- **Tlačítko:** obrys 2 px, hlavní je plné. Kopírovat je vždy slovo, ne ikona.
- **Logo:** `pádomat` v Titan One, poslední písmeno se kácí.

## Stránky a plochy

### 1. README (první dojem na GitHubu)

- Název, jedna věta, co to dělá, odkaz na živý web a skutečný snímek úvodu.
- Nejvýš tři štítky (testy, licence, verze Node.js).
- Sekce: Co umí, Rychlý start (tři způsoby), Použití, Nasazení, Kvalita a limity, Jazykový model, Vývoj, Licence.
- Snímky jsou v `docs/images/`, pořizují se ze skutečné aplikace s ukázkovými jmény, na šířku 1280 px ve dvojnásobném rozlišení. Po změně vzhledu se pořídí znovu.
- Výstup terminálu je text v bloku kódu, ne obrázek. Dá se zkopírovat a přečte ho i čtečka.
- `docs/images/social-preview.png` (1280 × 640) je náhled odkazu na GitHubu. Nahrává se ručně v nastavení repozitáře.

### 2. Veřejný web

1. Úvod: jméno, pole „Zkuste to se svým jménem“, sedm pádů, hromada.
2. Celý seznam najednou: jména nebo CSV, výsledek, sedm tvarů vybraného jména.
3. Odkud ví, jak vás oslovit: čtyři kroky rozhodování.
4. Napojte ho, kam potřebujete: Google Tabulky, Make, Zapier, API a přehled nastavení.
5. Patička s obřím logem.

Stránka `/kontrola` používá stejné tokeny a písma, bez efektů.

### 3. Dokumentace
Levé menu (mono, číslované sekce), uprostřed text a tabulky parametrů, vpravo obsah stránky. Každý příklad má příkaz, výstup a tlačítko Kopírovat. Vyhledávání na `⌘K`.

### 4. Admin (hostovaná vrstva, tmavý nebo světlý)
- Levý sloupec: Přehled, Fronta ke kontrole, Slovník, Evaluace, Klíče a tenanti, Nastavení LLM. Aktivní položka má vlevo svislou linku `--accent`.
- **Přehled:** řada metrik v buňkách oddělených linkami (dotazy dnes, podíl z úložiště, volání LLM, neutrální oslovení, latence p95), pod tím tabulka posledních událostí.
- **Fronta ke kontrole:** jeden záznam nahoře (jméno, navržené tvary, jistota, zdroj) a pod ním seznam. Klávesy: `J`/`K` další a předchozí, `A` schválit, `E` upravit, `R` zamítnout. Nápověda kláves je vždy vidět.
- **Příkazová paleta** `⌘K` pro přechod mezi sekcemi a akce.
- **Evaluace:** graf přesnosti v čase (čárový, 1 px, bez výplně), srovnání poskytovatelů v tabulce, seznam selhání.

## Pohyb

- **Koncovky:** nové písmeno dopadne za 620 ms s jedním odskokem, další o 45 ms později. Staré padá podle jednoduché fyziky.
- **Psaní jména:** animace počká 1,1 s po posledním znaku, nebo na Enter či opuštění pole. Mezi znaky se nehýbe nic.
- **Barva:** rozlije se kruhem od stisknutého tlačítka, 700 ms.
- **Karty postupu:** ukázková jména dopadnou jednou, když karta přijde na obrazovku.
- **Ovládání:** 140 ms, jen barva a malý posun.
- Po načtení proběhne jediná samovolná změna (1. na 5. pád). Fyzika se zastaví, když se nic nehýbe nebo úvod není vidět.
- Při `prefers-reduced-motion` se nehýbe nic a hromada se nekreslí.

## Texty (tón)

- **Veřejný web a README:** věcné, přátelské, bez superlativů. Vykání. Školní otázky (kdo? co?) místo latinských názvů pádů. Příklad: „Napište jméno a uvidíte všech sedm pádů.“
- **Admin:** krátké věty, bez zdvořilostních frází. Příklad: „12 jmen čeká na kontrolu.“
- **Chyby:** řeknou, co se stalo a co dál. Příklad: „Klíč není platný. Zkontrolujte, zda je zadán celý.“
- **Typografie:** nezlomitelná mezera za jednopísmennými předložkami a spojkami, tisíce oddělené mezerou (1 000), české uvozovky „takto“, správná pomlčka.

## Přístupnost

- Kontrast AA, viditelný fokus, plná ovladatelnost klávesnicí.
- Obří jméno je pro čtečky skryté, vedle něj je celá věta v `aria-live="polite"`. Seznam výsledků také.
- Cíle kliknutí aspoň 40 × 40 px.
- Kopírovací tlačítka oznamují výsledek textem („Zkopírováno“).

## Poznámky pro implementaci

- Stránku skládá `playground.ts` z částí `web-theme.ts`, `playground-css.ts`, `playground-stage.ts` (úvod a fyzika), `playground-csv.ts` a `playground-js.ts`. Bez sestavovacího kroku a bez knihoven.
- CSP povoluje jen styly a skripty s nonce: žádné atributy `style="…"` v HTML.
- Název „Pádomat“ je pracovní. Před tvorbou loga ověř dostupnost domény, názvu na npm a organizace na GitHubu.
