import { CSV_JS } from './playground-csv.js';
import { PLAYGROUND_CSS } from './playground-css.js';
import { PLAYGROUND_JS } from './playground-js.js';
import { STAGE_JS } from './playground-stage.js';
import { THEME_CSS, THEME_JS } from './web-theme.js';

const DOCS_URL = 'https://github.com/stoyka95/Padomat/blob/main/docs/API.md';
const REPO_URL = 'https://github.com/stoyka95/Padomat';

const CASE_BUTTONS = `
        <button class="case-btn" type="button" data-case="1" aria-pressed="true"><b>1</b> <span>kdo? co?</span></button>
        <button class="case-btn" type="button" data-case="2" aria-pressed="false"><b>2</b> <span>koho? čeho?</span></button>
        <button class="case-btn" type="button" data-case="3" aria-pressed="false"><b>3</b> <span>komu? čemu?</span></button>
        <button class="case-btn" type="button" data-case="4" aria-pressed="false"><b>4</b> <span>koho? co?</span></button>
        <button class="case-btn" type="button" data-case="5" aria-pressed="false"><b>5</b> <span>voláme</span></button>
        <button class="case-btn" type="button" data-case="6" aria-pressed="false"><b>6</b> <span>o&nbsp;kom? čem?</span></button>
        <button class="case-btn" type="button" data-case="7" aria-pressed="false"><b>7</b> <span>s&nbsp;kým? čím?</span></button>`;

/**
 * Renders the web playground as a single HTML page: no build step, no external requests.
 * Look and tokens follow DESIGN.md.
 */
export function renderPlaygroundHtml(
  version = '0.1.0',
  opts: { publicPlayground?: boolean; review?: boolean; nonce?: string } = {},
): string {
  const nonce = opts.nonce ?? '';
  return `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pádomat: skloňování českých i cizích jmen</title>
  <meta name="description" content="Napište jméno a uvidíte ho ve všech sedmi pádech. Otevřený nástroj a API pro správné oslovení v e-mailech, CRM a tabulkách." />
  <meta property="og:title" content="Pádomat: skloňování českých i cizích jmen" />
  <meta property="og:description" content="Napište jméno a uvidíte ho ve všech sedmi pádech." />
  <meta name="theme-color" content="#FFD84D" />
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23FF7A5C'/%3E%3Cg transform='rotate(14 16 16)' fill='%231B0F3B'%3E%3Crect x='9' y='7' width='6' height='19' rx='2'/%3E%3Ccircle cx='17' cy='13' r='7'/%3E%3C/g%3E%3Ccircle cx='17.5' cy='13.5' r='2.4' fill='%23FF7A5C'/%3E%3C/svg%3E" />
  <style nonce="${nonce}">${THEME_CSS}${PLAYGROUND_CSS}  </style>
</head>
<body>
  <div class="stage" id="stage">
    <div class="flood" id="flood" aria-hidden="true"></div>
    <canvas class="pile" id="pile" aria-hidden="true"></canvas>
    <header class="wrap top">
      <a class="logo" href="./" aria-label="pádomat, úvod">pádoma<i>t</i></a>
      <nav aria-label="Hlavní navigace">
        <a href="#hriste">Seznam jmen</a>
        <a href="#api">Napojení</a>
        <a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <button id="themeToggle" class="btn quiet" type="button">Tmavý režim</button>
    </header>

    <main class="wrap stage-body">
      <h1>Pádomat skloňuje česká i&nbsp;cizí jména do všech sedmi pádů.</h1>
      <p class="frame" id="frame" aria-hidden="true">Volá</p>
      <p class="giant" id="giant" aria-hidden="true"></p>
      <p class="sr" id="spoken" aria-live="polite"></p>
      <div class="try-row">
      <form class="try" id="heroForm" autocomplete="off">
        <label for="heroName">Zkuste to se svým jménem</label>
        <input id="heroName" type="text" maxlength="100" placeholder="Tomáš Dvořák" spellcheck="false" />
        <button class="btn primary" type="submit">Další pád</button>
      </form>
      <p class="stage-note" id="heroNote" role="status"></p>
      </div>
      <div class="cases" role="group" aria-label="Pád">${CASE_BUTTONS}
      </div>
    </main>
  </div>

  <section id="hriste" class="block">
    <div class="wrap">
      <div class="block-head">
        <h2>Celý seznam najednou</h2>
        <p>Vložte jména pod sebe, nebo nahrajte CSV z&nbsp;Excelu či CRM. Vrátí se s&nbsp;doplněným oslovením.</p>
      </div>

      <div class="tool">
        <div class="cases" role="group" aria-label="Pád v&nbsp;seznamu">${CASE_BUTTONS}
        </div>
        <div class="options">
          <label class="field">Oslovení
            <select id="optGreeting">
              <option value="yes" selected>pane / paní</option>
              <option value="with-title">jen s&nbsp;titulem</option>
              <option value="no">bez oslovení</option>
            </select>
          </label>
          <label class="field">Titul
            <select id="optTitle">
              <option value="standalone" selected>místo jména: pane inženýre</option>
              <option value="yes">slovy: pane inženýre Beneši</option>
              <option value="abbr">zkratkou: pane Ing. Beneši</option>
              <option value="no">vynechat: pane Beneši</option>
            </select>
          </label>
          <label class="field">Rod
            <select id="optGender">
              <option value="" selected>poznat podle jména</option>
              <option value="m">všichni muži</option>
              <option value="f">všechny ženy</option>
            </select>
          </label>
          <label class="field">Klíč k&nbsp;API
            <input id="apiKeyInput" type="password" autocomplete="off" placeholder="${opts.publicPlayground ? 'nepovinný' : 'pokud ho server chce'}" />
          </label>
        </div>
        <div class="checks">
          <label><input id="optFirst" type="checkbox" /> křestní jméno</label>
          <label><input id="optLast" type="checkbox" checked /> příjmení</label>
        </div>

        <div class="sheet">
          <div class="pane">
            <div class="pane-head">
              <h3 id="countLabel">5 jmen</h3>
              <button id="csvBtn" class="btn" type="button">Nahrát CSV</button>
              <input id="csvFile" type="file" accept=".csv,.tsv,.txt,text/csv" hidden />
            </div>
            <textarea id="namesInput" class="names" spellcheck="false" aria-label="Jména, jedno na řádek">Tomáš Dvořák
Jana Nováková
Ing. Pavel Beneš
Mykola Kovalenko
Beta Trade, s.r.o.</textarea>
            <div class="presets" role="group" aria-label="Ukázková jména">
              <button class="btn quiet" type="button" data-preset="cz">česká</button>
              <button class="btn quiet" type="button" data-preset="intl">cizí</button>
              <button class="btn quiet" type="button" data-preset="titles">s&nbsp;titulem</button>
              <button class="btn quiet" type="button" data-preset="companies">firmy a&nbsp;nejasná</button>
            </div>
          </div>
          <div class="pane">
            <div class="pane-head">
              <h3>Výsledek</h3>
              <button id="copyAllBtn" class="btn" type="button">Kopírovat vše</button>
            </div>
            <ul id="outputList" class="output-list" aria-live="polite"></ul>
          </div>
        </div>

        <div id="csvBox" class="csv" hidden>
          <h3 id="csvName"></h3>
          <div class="csv-row">
            <label class="field">Sloupec se jménem <select id="csvFirst"></select></label>
            <label class="field">Sloupec s&nbsp;příjmením <select id="csvLast"></select></label>
            <button id="csvRun" class="btn primary" type="button">Doplnit a&nbsp;stáhnout</button>
            <button id="csvClose" class="btn quiet" type="button">Zavřít</button>
          </div>
          <progress id="csvProgress" max="1" value="0" aria-label="Průběh" hidden></progress>
          <p id="csvStatus" role="status"></p>
          <p class="note">Soubor zůstane ve vašem prohlížeči. Na server se posílají jen jména${
            opts.publicPlayground ? ' a&nbsp;bez klíče se nikam neukládají' : ''
          }.</p>
        </div>

        <h3 id="formsTitle" class="forms-title" hidden></h3>
        <ol id="formsList" class="forms"></ol>
      </div>
    </div>
  </section>

  <section aria-labelledby="postup">
    <div class="wrap block-head">
      <h2 id="postup">Odkud ví, jak vás oslovit</h2>
      <p>Každé jméno propadává shora dolů a&nbsp;zastaví se tam, kde je odpověď jistá.</p>
    </div>
    <div class="steps">
      <article class="step" data-c="7">
        <p class="caught" aria-hidden="true"><b>Zdeňku</b> <b>Evo</b> <b>Karle</b> <b>Oleno</b></p>
        <h3>Slovník</h3>
        <div><p>Nejdřív se podívá do slovníku ověřených jmen. Co je tam potvrzené, to platí.</p></div>
      </article>
      <article class="step" data-c="1">
        <p class="caught" aria-hidden="true"><b>Vratislave</b> <b>Boženo</b> <b>Bořivoji</b></p>
        <h3>Pravidla</h3>
        <div><p>Jméno, které ve slovníku není, skloní podle pravidel češtiny. Pozná rod, titul i&nbsp;firmu.</p></div>
      </article>
      <article class="step" data-c="6">
        <p class="caught" aria-hidden="true"><b>Nguyen?</b> <b>Li&nbsp;Wei?</b></p>
        <h3>Model</h3>
        <div><p>Když pravidla nestačí, může se zeptat jazykového modelu. Odpověď ověří a&nbsp;označí ke kontrole. Bez zapnutí se tenhle krok přeskočí.</p></div>
      </article>
      <article class="step" data-c="4">
        <p class="caught" aria-hidden="true"><b>Dobrý&nbsp;den</b></p>
        <h3>Radši nic</h3>
        <div><p>Když si pořád není jistý, tvar si nevymyslí. Trapné oslovení je horší než žádné.</p></div>
      </article>
    </div>
  </section>

  <section id="api" class="block">
    <div class="wrap">
      <div class="block-head">
        <h2>Napojte ho, kam potřebujete</h2>
        <p>Hotové ukázky ke zkopírování. Místo VAS_KLIC doplňte svůj klíč k&nbsp;API.</p>
      </div>
      <div class="api-tabs" role="group" aria-label="Kam napojit">
        <button class="api-tab" type="button" data-api-tab="sheets" aria-pressed="true">Google Tabulky</button>
        <button class="api-tab" type="button" data-api-tab="make" aria-pressed="false">Make</button>
        <button class="api-tab" type="button" data-api-tab="zapier" aria-pressed="false">Zapier</button>
        <button class="api-tab" type="button" data-api-tab="get" aria-pressed="false">Odkaz GET</button>
        <button class="api-tab" type="button" data-api-tab="json" aria-pressed="false">JSON</button>
        <button class="api-tab" type="button" data-api-tab="curl" aria-pressed="false">curl</button>
        <button class="api-tab" type="button" data-api-tab="ps" aria-pressed="false">PowerShell</button>
      </div>
      <div class="api-box">
        <p id="apiNote"></p>
        <pre id="apiCodePreview" class="api-pre"></pre>
        <button id="copyApiBtn" class="btn" type="button">Kopírovat kód</button>
      </div>

      <table class="params">
        <caption>Co se dá nastavit</caption>
        <thead>
          <tr><th>Volba</th><th>GET /api</th><th>POST /v1/decline</th><th>Co udělá</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Rod</th>
            <td data-label="GET /api">pohlavi=0 | 1 | 2 (nebo m | f)</td>
            <td data-label="POST /v1/decline">gender: null | "f" | "m"</td>
            <td data-label="Chování">Auto / žena / muž (přepíše detekci u&nbsp;cizích a&nbsp;obourodých jmen)</td>
          </tr>
          <tr>
            <th scope="row">Titul</th>
            <td data-label="GET /api">pouzit-titul=bez-jmena | ano | zkratka | ne</td>
            <td data-label="POST /v1/decline">use_title: "standalone" | "yes" | "abbr" | "no"</td>
            <td data-label="Chování">„pane inženýre“, „pane inženýre Beneši“, „pane Ing. Beneši“, „pane Beneši“</td>
          </tr>
          <tr>
            <th scope="row">Oslovení</th>
            <td data-label="GET /api">pouzit-osloveni=ano | s-titulem | ne</td>
            <td data-label="POST /v1/decline">use_greeting: "yes" | "with-title" | "no"</td>
            <td data-label="Chování">Vždy „pane/paní“, jen s&nbsp;titulem, nebo bez „pane/paní“</td>
          </tr>
          <tr>
            <th scope="row">Křestní / Příjmení</th>
            <td data-label="GET /api">pouzit-krestni=ne|ano, pouzit-prijmeni=ano|ne</td>
            <td data-label="POST /v1/decline">use_first: false|true, use_last: true|false</td>
            <td data-label="Chování">Zda ve výstupu zobrazit křestní jméno a&nbsp;příjmení</td>
          </tr>
          <tr>
            <th scope="row">Přivlastňovací</th>
            <td data-label="GET /api">privlastnovaci-rod=muzsky-n | zensky | …</td>
            <td data-label="POST /v1/decline">possessive: "muzsky-n" | "zensky" | …</td>
            <td data-label="Chování">„Dvořákův“, „Dvořákova“, „Dvořákovy“ (ignoruje oslovení)</td>
          </tr>
                </tbody>
      </table>
    </div>
  </section>

  <footer class="foot">
    <div class="wrap foot-links">
      <nav aria-label="Odkazy">
        <a href="${DOCS_URL}" target="_blank" rel="noopener">Dokumentace API</a>
        <a href="${REPO_URL}" target="_blank" rel="noopener">Zdrojový kód (MIT)</a>${
          opts.review ? '\n        <a href="kontrola">Kontrola nejistých jmen</a>' : ''
        }
        <a href="healthz">Stav služby, verze ${version}</a>
      </nav>
      <p>${
        opts.publicPlayground
          ? 'Jména zadaná bez klíče se neukládají ani neposílají jazykovému modelu.'
          : 'Bez zapnutého jazykového modelu zůstávají jména na tomto serveru.'
      }</p>
    </div>
    <span class="foot-word" aria-hidden="true">pádoma<i>t</i></span>
  </footer>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script nonce="${nonce}">
    const PUBLIC_PLAYGROUND = ${opts.publicPlayground ? 'true' : 'false'};
${THEME_JS}${CSV_JS}${STAGE_JS}${PLAYGROUND_JS}  </script>
</body>
</html>`;
}
