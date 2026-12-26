/**
 * Renders the web playground as a single HTML page: no build step, no external requests.
 * Look and tokens follow DESIGN.md (flat surfaces, hairlines, one accent colour).
 */
export function renderPlaygroundHtml(version: string, opts: { publicPlayground?: boolean; nonce?: string } = {}): string {
  const nonce = opts.nonce ?? '';
  return `<!doctype html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>pádomat — skloňování českých i cizích jmen (hřiště a&nbsp;API)</title>
  <meta name="description" content="Otevřený lokální nástroj a REST API pro skloňování českých i cizích osobních jmen do všech 7 pádů, 5. pád pro oslovení, tituly, rod a rozpoznání firem." />
  <meta name="keywords" content="skloňování jmen, 5. pád, vokativ, oslovení, české jméno API, Czech declension, vocative API, Pádomat" />
  <meta name="theme-color" content="#F5F5F2" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0B0B0C" media="(prefers-color-scheme: dark)" />
  <meta property="og:title" content="pádomat — skloňování českých i cizích jmen" />
  <meta property="og:description" content="Lokální knihovna, CLI a HTTP API pro 7 českých pádů, oslovení, tituly a firmy. Open-source pod licencí MIT." />
  <meta property="og:type" content="website" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%230B0B0C'/%3E%3Crect x='9' y='9' width='14' height='14' rx='2' fill='%23FF5A1F'/%3E%3C/svg%3E" />
  <style nonce="${nonce}">
    @font-face { font-family: 'Geist Sans'; src: url('fonts/geist-latin.woff2') format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
    @font-face { font-family: 'Geist Sans'; src: url('fonts/geist-latin-ext.woff2') format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: U+0100-02BA, U+1E00-1E9F, U+1EF2-1EFF, U+2C60-2C7F; }
    @font-face { font-family: 'Geist Mono'; src: url('fonts/geist-mono-latin.woff2') format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
    @font-face { font-family: 'Geist Mono'; src: url('fonts/geist-mono-latin-ext.woff2') format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: U+0100-02BA, U+1E00-1E9F, U+1EF2-1EFF, U+2C60-2C7F; }

    /* Tokens from DESIGN.md */
    :root {
      color-scheme: light;
      --bg: #F5F5F2;
      --surface: #FFFFFF;
      --ink: #0F0F10;
      --muted: #6B6B70;
      --line: #D9D9D4;
      --line-strong: #0F0F10;
      --accent: #FF5A1F;
      --accent-ink: #C2410C;
      --font-sans: 'Geist Sans', 'Inter', system-ui, -apple-system, sans-serif;
      --font-mono: 'Geist Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
      --gutter: 24px;
    }
    .dark {
      color-scheme: dark;
      --bg: #0B0B0C;
      --surface: #111113;
      --ink: #EDEDEE;
      --muted: #8A8A92;
      --line: #25252A;
      --line-strong: #EDEDEE;
      --accent: #FF6A33;
      --accent-ink: #FF8A5C;
    }
    /* Terminal and code blocks stay dark in both themes */
    .terminal, .api-pre, .toast {
      color-scheme: dark;
      --bg: #0B0B0C;
      --surface: #111113;
      --ink: #EDEDEE;
      --muted: #8A8A92;
      --line: #25252A;
      --accent: #FF6A33;
      --accent-ink: #FF8A5C;
      --on-accent: #0B0B0C;
      --ok: #3DBE7A;
      --warn: #F2B230;
      --danger: #FF5A5A;
      background: var(--bg);
      color: var(--ink);
    }

    * { box-sizing: border-box; }
    html { scroll-padding-top: 72px; -webkit-text-size-adjust: 100%; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: var(--accent-ink); text-decoration: underline; text-underline-offset: 3px; }
    button, select, input, textarea { font-family: var(--font-mono); color: inherit; }
    button, select { cursor: pointer; }
    :focus-visible { outline: 2px solid var(--accent-ink); outline-offset: 2px; }
    .wrap { max-width: 1248px; margin: 0 auto; padding: 0 var(--gutter); }

    /* Header */
    header { position: sticky; top: 0; z-index: 20; background: var(--bg); border-bottom: 1px solid var(--line-strong); }
    .header-inner { display: flex; align-items: center; gap: 8px 24px; min-height: 56px; }
    .logo { display: inline-flex; align-items: center; gap: 10px; min-height: 40px; margin-right: auto; font-family: var(--font-mono); font-weight: 600; color: var(--ink); text-decoration: none; }
    .logo-mark { width: 8px; height: 8px; background: var(--accent); }
    nav { display: flex; align-items: center; gap: 0 20px; font-size: 14px; }
    nav a { display: inline-flex; align-items: center; min-height: 40px; color: var(--ink); text-decoration: none; }
    nav a:hover { color: var(--accent-ink); }

    /* Buttons */
    .btn { min-height: 40px; padding: 0 12px; flex-shrink: 0; background: transparent; color: var(--ink); border: 1px solid var(--line); border-radius: 2px; font-size: 12px; transition: background-color 120ms ease-out, color 120ms ease-out, border-color 120ms ease-out; }
    .btn:hover { background: var(--ink); border-color: var(--ink); color: var(--bg); }

    /* Sections */
    .section { border-bottom: 1px solid var(--line); padding: 40px 0; }
    .label { font-family: var(--font-mono); font-size: 12px; font-weight: 400; line-height: 1.5; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
    h2.label { margin: 0 0 16px; }
    .hero-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 24px; align-items: end; }
    .hero-title { font-size: clamp(40px, 5vw, 64px); line-height: 1; font-weight: 500; letter-spacing: -0.03em; margin: 0 0 16px; }
    .hero-sub { color: var(--muted); margin: 0; max-width: 58ch; }
    .cmd-box { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 2px; padding: 4px 4px 4px 14px; font-size: 14px; }
    .cmd-box code { min-width: 0; overflow-x: auto; white-space: nowrap; font-family: var(--font-mono); }
    .cmd-prompt { color: var(--accent-ink); margin-right: 8px; user-select: none; }
    .meta-row { margin-top: 8px; font-family: var(--font-mono); font-size: 12px; color: var(--muted); }
    .preset-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; }

    /* Terminal */
    .terminal { border: 1px solid var(--line); border-radius: 2px; font-family: var(--font-mono); }
    .term-bar-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 16px; padding: 12px 16px; background: var(--surface); border-bottom: 1px solid var(--line); }
    .case-group { display: flex; align-items: center; gap: 4px; }
    .case-group .label { margin-right: 8px; }
    .case-btn { width: 40px; height: 40px; padding: 0; border: 1px solid var(--line); border-radius: 2px; background: transparent; font-size: 14px; transition: border-color 120ms ease-out; }
    .case-btn:hover { border-color: var(--ink); }
    .case-btn[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
    .term-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; font-size: 13px; color: var(--muted); }
    .term-controls label { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; }
    .term-controls input[type="checkbox"] { width: 18px; height: 18px; margin: 0; accent-color: var(--accent); }
    .term-controls select, .key-input { height: 40px; min-width: 0; padding: 0 8px; background: var(--bg); color: var(--ink); border: 1px solid var(--line); border-radius: 2px; font-size: 13px; }
    .key-input { width: 190px; }
    .key-input::placeholder { color: var(--muted); opacity: 1; }
    .key-input.needs-key { border-color: var(--danger); }
    .gender-group { display: flex; border: 1px solid var(--line); border-radius: 2px; }
    .gender-btn { min-height: 40px; padding: 0 12px; border: 0; border-right: 1px solid var(--line); background: transparent; color: var(--muted); font-size: 12px; }
    .gender-btn:last-child { border-right: 0; }
    .gender-btn:hover { color: var(--ink); }
    .gender-btn[aria-pressed="true"] { background: var(--ink); color: var(--bg); }
    .term-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); }
    .term-pane { display: flex; flex-direction: column; min-width: 0; }
    .term-pane + .term-pane { border-left: 1px solid var(--line); }
    .pane-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; padding: 8px 16px; border-bottom: 1px solid var(--line); font-variant-numeric: tabular-nums; }
    .term-textarea { flex: 1; width: 100%; min-height: 240px; padding: 16px; background: transparent; border: 0; border-radius: 0; font-size: 16px; line-height: 1.75; resize: vertical; }
    .term-textarea:focus-visible, .output-pick:focus-visible { outline-offset: -2px; }

    .output-list { margin: 0; padding: 0; list-style: none; }
    .output-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; border-bottom: 1px solid var(--line); border-left: 2px solid transparent; }
    .output-row:hover { background: var(--surface); }
    .output-row.selected { background: var(--surface); border-left-color: var(--accent); }
    .output-pick { min-height: 56px; padding: 8px 14px; background: transparent; border: 0; text-align: left; font-size: 12px; line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
    .output-text { display: block; font-size: 16px; color: var(--accent-ink); }
    .output-meta { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .output-row .btn { margin: 0 8px 0 12px; border-color: transparent; color: var(--muted); }
    .output-row .btn:hover { color: var(--bg); }
    .status-sq { width: 8px; height: 8px; flex-shrink: 0; }
    .st-ok { background: var(--ok); }
    .st-warn { background: var(--warn); }
    .st-err { background: var(--danger); }
    .error-banner { margin: 16px; padding: 12px 16px; border: 1px solid var(--danger); border-radius: 2px; font-size: 14px; }
    .error-banner-head { display: flex; align-items: center; gap: 8px; color: var(--danger); font-weight: 600; margin-bottom: 4px; }
    .error-hint { margin-top: 8px; color: var(--muted); }

    /* Panels */
    .panels-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; margin-top: 24px; }
    .panel { background: var(--surface); border: 1px solid var(--line); border-radius: 2px; min-width: 0; }
    .panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; padding: 10px 16px; border-bottom: 1px solid var(--line); font-family: var(--font-mono); font-size: 12px; color: var(--muted); }
    .panel-head strong { color: var(--ink); font-weight: 600; overflow-wrap: anywhere; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
    .data-table th, .data-table td { text-align: left; padding: 8px 16px; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
    .data-table tbody tr:last-child > * { border-bottom: 0; }
    .data-table thead th { font-family: var(--font-mono); font-size: 12px; font-weight: 400; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
    .data-table tbody th { font-weight: 500; overflow-wrap: normal; }
    .data-table code { font-family: var(--font-mono); }
    .cases-table td:nth-child(1) { width: 48px; font-family: var(--font-mono); color: var(--muted); border-left: 2px solid transparent; }
    .cases-table td:nth-child(2) { width: 136px; color: var(--muted); }
    .cases-table td:nth-child(3), .col-form { font-family: var(--font-mono); }
    .cases-table .row-vocative td:nth-child(1) { border-left-color: var(--accent); }
    .cases-table .row-vocative td:nth-child(3) { font-weight: 600; }

    .api-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 8px 16px; border-bottom: 1px solid var(--line); }
    .api-tab { min-height: 40px; padding: 0 10px; background: transparent; border: 1px solid transparent; border-radius: 2px; font-size: 12px; color: var(--muted); }
    .api-tab:hover { color: var(--ink); }
    .api-tab[aria-pressed="true"] { background: var(--ink); color: var(--bg); }
    #copyApiBtn { margin-left: auto; }
    .api-pre { margin: 16px; padding: 12px 16px; border-radius: 2px; font-family: var(--font-mono); font-size: 13px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }

    .toast { position: fixed; right: 16px; bottom: 16px; max-width: calc(100vw - 32px); z-index: 50; border: 1px solid var(--accent); border-radius: 2px; padding: 10px 14px; font-family: var(--font-mono); font-size: 13px; opacity: 0; pointer-events: none; transition: opacity 120ms ease-out; }
    .toast.show { opacity: 1; }
    footer.wrap { padding-top: 24px; padding-bottom: 40px; font-family: var(--font-mono); font-size: 12px; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; }

    @media (max-width: 900px) {
      .hero-grid, .panels-grid, .term-grid { grid-template-columns: minmax(0, 1fr); }
      .term-pane + .term-pane { border-left: 0; border-top: 1px solid var(--line); }
      .term-textarea { min-height: 176px; }
    }
    @media (max-width: 760px) {
      :root { --gutter: 16px; }
      html { scroll-padding-top: 16px; }
      header { position: static; }
      .header-inner { flex-wrap: wrap; padding-top: 8px; padding-bottom: 4px; }
      nav { order: 3; width: 100%; flex-wrap: wrap; gap: 0 12px; }
      .section { padding: 32px 0; }
      .case-group { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); width: 100%; }
      .case-group .label { grid-column: 1 / -1; }
      .case-btn { width: 100%; }
      .term-bar-row > .term-controls { width: 100%; }
      .gender-group { flex: 1 1 auto; }
      .gender-btn { flex: 1; padding: 0 8px; white-space: nowrap; }
      .field { width: 100%; }
      .term-controls .field span { width: 76px; flex-shrink: 0; }
      /* 16px keeps iOS from zooming into the field */
      .term-controls select, .key-input { flex: 1; width: 100%; font-size: 16px; }
      .output-row { grid-template-columns: minmax(0, 1fr) auto; }
      .output-pick { padding-bottom: 0; }
      .output-meta { grid-row: 2; padding: 0 14px 10px; }
      .output-row .btn { grid-row: 1 / 3; grid-column: 2; }
      .cases-table td:nth-child(2) { width: 112px; }
      .cases-table th, .cases-table td { padding-left: 12px; padding-right: 12px; }

      /* Wide parameter table becomes a list of labelled blocks */
      .params-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .params-table tbody, .params-table tr, .params-table td, .params-table tbody th { display: block; }
      .params-table tr { padding: 12px 16px; border-bottom: 1px solid var(--line); }
      .params-table tr:last-child { border-bottom: 0; }
      .params-table td, .params-table tbody th { padding: 0; border: 0; }
      .params-table td { margin-top: 8px; }
      .params-table td::before { content: attr(data-label); display: block; font-family: var(--font-mono); font-size: 12px; color: var(--muted); }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; }
    }
  </style>
</head>
<body>
  <header>
    <div class="wrap header-inner">
      <a class="logo" href="./">
        <span class="logo-mark" aria-hidden="true"></span>
        <span>pádomat</span>
      </a>
      <nav aria-label="Hlavní navigace">
        <a href="#hriste">Hřiště</a>
        <a href="#api">API</a>
        <a href="#parametry">Parametry</a>
        <a href="https://github.com/stoyka95/Padomat/blob/main/docs/API.md" target="_blank" rel="noopener">Dokumentace ↗</a>
        <a href="https://github.com/stoyka95/Padomat" target="_blank" rel="noopener">GitHub ↗</a>
      </nav>
      <button id="themeToggle" class="btn" type="button" aria-label="Přepnout barevné téma">Tmavé</button>
    </div>
  </header>

  <main>
    <section class="section">
      <div class="wrap hero-grid">
        <div>
          <h1 class="hero-title">Skloňování českých i&nbsp;cizích jmen. Lokálně.</h1>
          <p class="hero-sub">Napište jména a&nbsp;okamžitě uvidíte 5. pád pro oslovení, tabulku všech 7 pádů i&nbsp;připravené API volání pro integraci do CRM nebo automatizací.</p>
        </div>
        <div>
          <div class="cmd-box">
            <code><span class="cmd-prompt">$</span>padomat "Tomáš Dvořák" --pad 5</code>
            <button class="btn" type="button" data-copy='padomat "Tomáš Dvořák" --pad 5'>Kopírovat</button>
          </div>
          <div class="meta-row">v${version} · MIT · 7 pádů · pravidla + slovník · LLM volitelný</div>
        </div>
      </div>
    </section>

    <section id="hriste" class="section">
      <div class="wrap">
        <h2 class="label">01 / HŘIŠTĚ</h2>

        <div class="preset-strip" role="group" aria-label="Rychlé ukázky">
          <span class="label">Ukázky:</span>
          <button class="btn" type="button" data-preset="mix">Mix (výchozí)</button>
          <button class="btn" type="button" data-preset="cz">Česká jména</button>
          <button class="btn" type="button" data-preset="intl">Zahraniční jména</button>
          <button class="btn" type="button" data-preset="titles">Tituly a hodnosti</button>
          <button class="btn" type="button" data-preset="companies">Firmy a nejasná</button>
        </div>

        <div class="terminal">
          <div class="term-bar">
            <div class="term-bar-row">
              <div class="case-group" role="group" aria-label="Volba pádu">
                <span class="label">Pád</span>
                <button class="case-btn" type="button" data-case="1" aria-pressed="false">1</button>
                <button class="case-btn" type="button" data-case="2" aria-pressed="false">2</button>
                <button class="case-btn" type="button" data-case="3" aria-pressed="false">3</button>
                <button class="case-btn" type="button" data-case="4" aria-pressed="false">4</button>
                <button class="case-btn" type="button" data-case="5" aria-pressed="true">5</button>
                <button class="case-btn" type="button" data-case="6" aria-pressed="false">6</button>
                <button class="case-btn" type="button" data-case="7" aria-pressed="false">7</button>
              </div>

              <div class="term-controls">
                <div class="gender-group" role="group" aria-label="Určení rodu">
                  <button class="gender-btn" type="button" data-gender="" aria-pressed="true">rod: auto</button>
                  <button class="gender-btn" type="button" data-gender="m" aria-pressed="false">muž (m)</button>
                  <button class="gender-btn" type="button" data-gender="f" aria-pressed="false">žena (f)</button>
                </div>
                <button id="copyAllBtn" class="btn" type="button">Kopírovat vše</button>
              </div>
            </div>

            <div class="term-bar-row">
              <div class="term-controls">
                <label class="field">
                  <span>oslovení</span>
                  <select id="optGreeting" title="pouzit-osloveni / use_greeting">
                    <option value="yes" selected>ano (pane/paní)</option>
                    <option value="with-title">jen s titulem</option>
                    <option value="no">ne</option>
                  </select>
                </label>
                <label class="field">
                  <span>titul</span>
                  <select id="optTitle" title="pouzit-titul / use_title">
                    <option value="standalone" selected>bez jména (pane inženýre)</option>
                    <option value="yes">slovy (pane inženýre Beneši)</option>
                    <option value="abbr">zkratka (pane Ing. Beneši)</option>
                    <option value="no">vynechat (pane Beneši)</option>
                  </select>
                </label>
                <label title="pouzit-krestni / use_first"><input id="optFirst" type="checkbox" /> křestní</label>
                <label title="pouzit-prijmeni / use_last"><input id="optLast" type="checkbox" checked /> příjmení</label>
                <label class="field" title="Posílá se jako Authorization: Bearer">
                  <span>klíč</span>
                  <input id="apiKeyInput" class="key-input" type="password" autocomplete="off" placeholder="volitelný API klíč" />
                </label>
              </div>
            </div>
          </div>

          <div class="term-grid">
            <div class="term-pane">
              <div class="pane-head label">
                <span>› Vstup (jedno jméno na řádek)</span>
                <span id="countLabel">5 jmen</span>
              </div>
              <textarea id="namesInput" class="term-textarea" spellcheck="false" aria-label="Seznam jmen">Tomáš Dvořák
Jana Nováková
Ing. Pavel Beneš
Mykola Kovalenko
Beta Trade, s.r.o.</textarea>
            </div>

            <div class="term-pane">
              <div class="pane-head label">
                <span>Výstup</span>
                <span id="latencyLabel">—</span>
              </div>
              <ul id="outputList" class="output-list" aria-live="polite"></ul>
            </div>
          </div>
        </div>

        <div class="panels-grid">
          <div class="panel">
            <div class="panel-head">
              <span>TABULKA PÁDŮ (1–7) · <strong id="selectedNameLabel">Tomáš Dvořák</strong></span>
              <span id="selectedMetaLabel">—</span>
            </div>
            <table class="data-table cases-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Pád</th>
                  <th>Tvar</th>
                </tr>
              </thead>
              <tbody id="casesBody"></tbody>
            </table>
          </div>

          <div class="panel" id="api">
            <div class="panel-head">
              <span>ŽIVÉ API VOLÁNÍ</span>
              <span>GET /api · POST /v1/decline</span>
            </div>
            <div class="api-tabs" role="group" aria-label="Formát ukázky API">
              <button class="api-tab" type="button" data-api-tab="legacy" aria-pressed="true">GET /api</button>
              <button class="api-tab" type="button" data-api-tab="v1" aria-pressed="false">POST /v1</button>
              <button class="api-tab" type="button" data-api-tab="curl" aria-pressed="false">curl</button>
              <button class="api-tab" type="button" data-api-tab="ps" aria-pressed="false">PowerShell</button>
              <button id="copyApiBtn" class="btn" type="button">Kopírovat</button>
            </div>
            <pre id="apiCodePreview" class="api-pre"></pre>
          </div>
        </div>
      </div>
    </section>

    <section id="parametry" class="section">
      <div class="wrap">
        <h2 class="label">02 / PŘEHLED PARAMETRŮ API</h2>
        <div class="panel">
          <table class="data-table params-table">
            <thead>
              <tr>
                <th>Volba</th>
                <th>Legacy GET /api</th>
                <th>API v1 (JSON options)</th>
                <th>Chování (příklad: Ing. Pavel Beneš)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Rod</th>
                <td class="col-form" data-label="Legacy GET /api">pohlavi=0 | 1 | 2 (nebo m | f)</td>
                <td class="col-form" data-label="API v1 (options)">gender: null | "f" | "m"</td>
                <td data-label="Chování">Auto / žena / muž (přepíše detekci u&nbsp;cizích a&nbsp;obourodých jmen)</td>
              </tr>
              <tr>
                <th scope="row">Titul</th>
                <td class="col-form" data-label="Legacy GET /api">pouzit-titul=bez-jmena | ano | zkratka | ne</td>
                <td class="col-form" data-label="API v1 (options)">use_title: "standalone" | "yes" | "abbr" | "no"</td>
                <td data-label="Chování"><code>pane inženýre</code> · <code>pane inženýre Beneši</code> · <code>pane Ing. Beneši</code> · <code>pane Beneši</code></td>
              </tr>
              <tr>
                <th scope="row">Oslovení</th>
                <td class="col-form" data-label="Legacy GET /api">pouzit-osloveni=ano | s-titulem | ne</td>
                <td class="col-form" data-label="API v1 (options)">use_greeting: "yes" | "with-title" | "no"</td>
                <td data-label="Chování">Vždy „pane/paní“ · jen s&nbsp;titulem · bez „pane/paní“</td>
              </tr>
              <tr>
                <th scope="row">Křestní / Příjmení</th>
                <td class="col-form" data-label="Legacy GET /api">pouzit-krestni=ne|ano · pouzit-prijmeni=ano|ne</td>
                <td class="col-form" data-label="API v1 (options)">use_first: false|true · use_last: true|false</td>
                <td data-label="Chování">Zda ve výstupu zobrazit křestní jméno a&nbsp;příjmení</td>
              </tr>
              <tr>
                <th scope="row">Přivlastňovací</th>
                <td class="col-form" data-label="Legacy GET /api">privlastnovaci-rod=muzsky-n | zensky | …</td>
                <td class="col-form" data-label="API v1 (options)">possessive: "muzsky-n" | "zensky" | …</td>
                <td data-label="Chování"><code>Dvořákův</code>, <code>Dvořákova</code>, <code>Dvořákovy</code> (ignoruje oslovení)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </main>

  <footer class="wrap">
    <span>pádomat v${version} · MIT · <a href="https://github.com/stoyka95/Padomat/blob/main/docs/API.md" target="_blank" rel="noopener">Úplná API dokumentace ↗</a></span>
    <span><a href="healthz" target="_blank" rel="noopener">/healthz ↗</a> · ${
      opts.publicPlayground
        ? 'Jména zadaná bez klíče se neukládají ani neposílají do LLM.'
        : 'Bez zapnutého LLM zůstávají jména na tomto serveru.'
    }</span>
  </footer>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script nonce="${nonce}">
    const CASE_NAMES = {
      1: 'nominativ',
      2: 'genitiv',
      3: 'dativ',
      4: 'akuzativ',
      5: 'vokativ',
      6: 'lokál',
      7: 'instrumentál'
    };

    const PRESETS = {
      mix: 'Tomáš Dvořák\\nJana Nováková\\nIng. Pavel Beneš\\nMykola Kovalenko\\nBeta Trade, s.r.o.',
      cz: 'Petr Svoboda\\nZdeněk Kučera\\nMarek Novotný\\nKateřina Procházková\\nEva Veselá',
      intl: 'Mykola Kovalenko\\nOlena Melnyk\\nJohn Moore\\nKarl Hoffmann\\nMarco Rossi\\nElena Garcia',
      titles: 'Ing. Pavel Beneš\\nMUDr. Jana Nováková\\nprof. Petr Svoboda\\nMgr. Eva Králová\\nPavel Beneš, MBA',
      companies: 'Beta Trade, s.r.o.\\nAlfa Invest a.s.\\nAlex Novák\\nNikola Dvořáková\\ninfo@example.com'
    };

    let currentCase = 5;
    let currentGender = null;
    let currentApiTab = 'legacy';
    let selectedIndex = 0;
    let lastResults = [];
    let currentApiSnippets = { legacy: '', v1: '', curl: '', ps: '' };
    let debounceTimer = null;
    let toastTimer = null;

    const toastEl = document.getElementById('toast');
    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
    }

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label || 'Zkopírováno do schránky ✓');
      } catch {
        showToast('Kopírování selhalo');
      }
    }

    // Theme handling
    const root = document.documentElement;
    const themeBtn = document.getElementById('themeToggle');
    function applyTheme(dark) {
      root.classList.toggle('dark', dark);
      themeBtn.textContent = dark ? 'Světlé' : 'Tmavé';
    }
    const savedTheme = localStorage.getItem('padomat-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme ? savedTheme === 'dark' : prefersDark);
    themeBtn.addEventListener('click', () => {
      const next = !root.classList.contains('dark');
      localStorage.setItem('padomat-theme', next ? 'dark' : 'light');
      applyTheme(next);
    });

    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy') || ''));
    });

    const namesInput = document.getElementById('namesInput');
    const optGreeting = document.getElementById('optGreeting');
    const optFirst = document.getElementById('optFirst');
    const optLast = document.getElementById('optLast');
    const optTitle = document.getElementById('optTitle');
    const apiKeyInput = document.getElementById('apiKeyInput');
    const outputList = document.getElementById('outputList');
    const countLabel = document.getElementById('countLabel');
    const latencyLabel = document.getElementById('latencyLabel');
    const selectedNameLabel = document.getElementById('selectedNameLabel');
    const selectedMetaLabel = document.getElementById('selectedMetaLabel');
    const casesBody = document.getElementById('casesBody');
    const apiCodePreview = document.getElementById('apiCodePreview');

    const savedKey = sessionStorage.getItem('padomat-api-key');
    if (savedKey) apiKeyInput.value = savedKey;

    // Public mode: without a key the playground uses the key-less, rules-only endpoint.
    // With a key it calls the real API (including the LLM fallback, if configured).
    const PUBLIC_PLAYGROUND = ${opts.publicPlayground ? 'true' : 'false'};
    function declineUrl() {
      return PUBLIC_PLAYGROUND && !apiKeyInput.value.trim() ? 'playground/decline' : 'v1/decline';
    }

    function buildHeaders() {
      const headers = { 'content-type': 'application/json' };
      const key = apiKeyInput.value.trim();
      if (key) headers['authorization'] = 'Bearer ' + key;
      return headers;
    }

    function renderError(status, message) {
      outputList.innerHTML = '';
      const li = document.createElement('li');
      li.className = 'error-banner';
      const head = document.createElement('div');
      head.className = 'error-banner-head';
      const sq = document.createElement('span');
      sq.className = 'status-sq st-err';
      const title = document.createElement('span');
      title.textContent = status ? 'Chyba API (HTTP ' + status + ')' : 'Chyba spojení s API';
      head.append(sq, title);

      const body = document.createElement('div');
      body.textContent = message;
      li.append(head, body);

      if (status === 401) {
        apiKeyInput.classList.add('needs-key');
        const hint = document.createElement('div');
        hint.className = 'error-hint';
        hint.textContent = PUBLIC_PLAYGROUND
          ? 'Zadaný klíč není platný. Smažte ho z pole „klíč“ a hřiště poběží bez klíče (jen pravidla a slovník, bez LLM).'
          : 'Server vyžaduje klíč (AUTH_MODE=static-key). Zadejte PADOMAT_API_KEY do pole „klíč“ výše.';
        li.appendChild(hint);
      }
      outputList.appendChild(li);
    }

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-preset');
        if (key && PRESETS[key]) {
          namesInput.value = PRESETS[key];
          selectedIndex = 0;
          runDecline();
        }
      });
    });

    document.getElementById('copyAllBtn').addEventListener('click', () => {
      const text = lastResults.map((r) => r.output).join('\\n');
      if (text) copyText(text, 'Zkopírováno všech ' + lastResults.length + ' výsledků ✓');
    });

    document.getElementById('copyApiBtn').addEventListener('click', () => {
      copyText(currentApiSnippets[currentApiTab] || '');
    });

    document.querySelectorAll('.api-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        currentApiTab = tab.getAttribute('data-api-tab') || 'legacy';
        document.querySelectorAll('.api-tab').forEach((t) => {
          t.setAttribute('aria-pressed', t === tab ? 'true' : 'false');
        });
        apiCodePreview.textContent = currentApiSnippets[currentApiTab] || '';
      });
    });

    document.querySelectorAll('.case-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentCase = Number(btn.getAttribute('data-case'));
        document.querySelectorAll('.case-btn').forEach((b) => {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        runDecline();
      });
    });

    document.querySelectorAll('.gender-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-gender');
        currentGender = val ? val : null;
        document.querySelectorAll('.gender-btn').forEach((b) => {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        runDecline();
      });
    });

    function getOptions() {
      return {
        use_greeting: optGreeting.value,
        use_first: optFirst.checked,
        use_last: optLast.checked,
        use_title: optTitle.value
      };
    }

    function updateApiPreview(name) {
      const origin = window.location.origin + window.location.pathname.replace(/\\/$/, '');
      const sample = name || 'Tomáš Dvořák';
      const hasKey = PUBLIC_PLAYGROUND || Boolean(apiKeyInput.value.trim());
      const params = new URLSearchParams({
        pad: String(currentCase),
        format: 'json',
        jmeno: sample
      });
      if (hasKey) params.set('klic', 'VAS_KLIC');
      if (currentGender === 'f') params.set('pohlavi', '1');
      if (currentGender === 'm') params.set('pohlavi', '2');
      if (optFirst.checked) params.set('pouzit-krestni', 'ano');
      if (!optLast.checked) params.set('pouzit-prijmeni', 'ne');
      if (optGreeting.value === 'no') params.set('pouzit-osloveni', 'ne');
      if (optGreeting.value === 'with-title') params.set('pouzit-osloveni', 's-titulem');
      if (optTitle.value === 'yes') params.set('pouzit-titul', 'ano');
      if (optTitle.value === 'no') params.set('pouzit-titul', 'ne');
      if (optTitle.value === 'abbr') params.set('pouzit-titul', 'zkratka');

      const legacyUrl = origin + '/api?' + params.toString();
      const payload = {
        names: [{ name: sample, gender: currentGender }],
        case: currentCase,
        options: getOptions()
      };
      const payloadJson = JSON.stringify(payload, null, 2);
      const payloadCompact = JSON.stringify(payload);
      const curlAuth = hasKey ? '  -H "Authorization: Bearer VAS_KLIC" \\\\\\n' : '';
      const psAuth = hasKey ? '  -Headers @{ Authorization = "Bearer VAS_KLIC" } \`\\n' : '';

      currentApiSnippets = {
        legacy: legacyUrl,
        v1: payloadJson,
        curl: "curl -s -X POST \\"" + origin + "/v1/decline\\" \\\\\\n" + curlAuth + "  -H \\"content-type: application/json\\" \\\\\\n  -d '" + payloadCompact.replace(/'/g, "'\\\\''") + "'",
        ps: "Invoke-RestMethod -Method Post -Uri \\"" + origin + "/v1/decline\\" \`\\n" + psAuth + "  -ContentType \\"application/json; charset=utf-8\\" \`\\n  -Body '" + payloadCompact.replace(/'/g, "''") + "' | ConvertTo-Json -Depth 4"
      };
      apiCodePreview.textContent = currentApiSnippets[currentApiTab] || '';
    }

    const GENDER_LABELS = { m: 'muž', f: 'žena', fm: 'rod nejistý' };
    const SOURCE_LABELS = { store: 'slovník', rules: 'pravidla', llm: 'LLM', neutral: 'neutrální' };

    async function requestDecline(body, signal) {
      const res = await fetch(declineUrl(), {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(body),
        signal
      });
      const data = await res.json().catch(() => null);
      return { res, data };
    }

    function clearCases() {
      casesKey = '';
      casesBody.replaceChildren();
      selectedNameLabel.textContent = '';
      selectedMetaLabel.textContent = '—';
    }

    let casesKey = '';
    let casesAbort = null;
    async function loadAllCases(name) {
      updateApiPreview(name);
      // The table depends only on the name, gender and key, so other options do not reload it
      const key = JSON.stringify([name, currentGender, apiKeyInput.value]);
      if (key === casesKey) return;
      casesKey = key;
      if (casesAbort) casesAbort.abort();
      casesAbort = new AbortController();
      try {
        const { res, data } = await requestDecline({
          names: [{ name, gender: currentGender }],
          case: 5,
          all_cases: true,
          options: { use_first: true, use_greeting: 'no', use_title: 'no' }
        }, casesAbort.signal);
        if (casesKey !== key) return;
        const item = res.ok && data && data.results && data.results[0];
        if (!item) {
          clearCases();
          return;
        }
        selectedNameLabel.textContent = name;
        selectedMetaLabel.textContent = item.type === 'company'
          ? 'firma · mimo 5. pád se neskloňuje'
          : GENDER_LABELS[item.gender] + ' · jistota ' + Math.round(item.confidence * 100) + ' %';
        casesBody.replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map((c) => {
          const tr = document.createElement('tr');
          if (c === 5) tr.className = 'row-vocative';
          const form = item.type === 'company' && c !== 5 ? '—' : item.cases[c];
          [String(c), CASE_NAMES[c], form].forEach((text) => {
            const td = document.createElement('td');
            td.textContent = text;
            tr.appendChild(td);
          });
          return tr;
        }));
      } catch (err) {
        if (err.name !== 'AbortError' && casesKey === key) clearCases();
      }
    }

    function markSelected() {
      outputList.querySelectorAll('.output-row').forEach((el, i) => {
        el.classList.toggle('selected', i === selectedIndex);
        el.firstChild.setAttribute('aria-pressed', i === selectedIndex ? 'true' : 'false');
      });
    }

    function renderRow(item, idx) {
      const li = document.createElement('li');
      li.className = 'output-row';

      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'output-pick';
      pick.title = 'Zobrazit všech 7 pádů';
      const out = document.createElement('span');
      out.className = 'output-text';
      out.textContent = item.output;
      const original = document.createElement('span');
      original.textContent = item.input;
      pick.append(out, original);
      pick.addEventListener('click', () => {
        selectedIndex = idx;
        markSelected();
        loadAllCases(item.input);
      });

      const meta = document.createElement('div');
      meta.className = 'output-meta';
      const sq = document.createElement('span');
      const unsure = item.source === 'neutral' || item.needs_review;
      sq.className = 'status-sq ' + (unsure ? 'st-warn' : 'st-ok');
      const txt = document.createElement('span');
      txt.textContent = [
        item.type === 'company' ? 'firma' : GENDER_LABELS[item.gender],
        SOURCE_LABELS[item.source],
        item.needs_review && item.source !== 'neutral' ? 'ke kontrole' : '',
        Math.round(item.confidence * 100) + ' %'
      ].filter(Boolean).join(' · ');
      meta.append(sq, txt);

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn';
      copy.textContent = 'Kopírovat';
      copy.setAttribute('aria-label', 'Kopírovat ' + item.output);
      copy.addEventListener('click', () => copyText(item.output, 'Zkopírováno: ' + item.output));

      li.append(pick, meta, copy);
      return li;
    }

    let listAbort = null;
    async function runDecline() {
      clearTimeout(debounceTimer);
      // Only the newest request may render, otherwise a slow older answer overwrites it
      if (listAbort) listAbort.abort();
      const abort = listAbort = new AbortController();

      const names = namesInput.value.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
      countLabel.textContent = names.length + (names.length === 1 ? ' jméno' : names.length >= 2 && names.length <= 4 ? ' jména' : ' jmen');
      if (names.length === 0) {
        lastResults = [];
        outputList.replaceChildren();
        latencyLabel.textContent = '—';
        clearCases();
        updateApiPreview('');
        return;
      }
      if (selectedIndex >= names.length) selectedIndex = 0;

      const t0 = performance.now();
      try {
        const { res, data } = await requestDecline({
          names: names.map((name) => ({ name, gender: currentGender })),
          case: currentCase,
          options: getOptions()
        }, abort.signal);
        if (abort.signal.aborted) return;
        latencyLabel.textContent = Math.max(1, Math.round(performance.now() - t0)) + ' ms';

        if (!res.ok || !data || !data.results) {
          lastResults = [];
          renderError(res.status, (data && data.error) || 'Server vrátil neočekávanou odpověď.');
          clearCases();
          updateApiPreview(names[selectedIndex]);
          return;
        }

        apiKeyInput.classList.remove('needs-key');
        lastResults = data.results;
        outputList.replaceChildren(...lastResults.map(renderRow));
        markSelected();
        loadAllCases(names[selectedIndex]);
      } catch {
        if (abort.signal.aborted) return;
        lastResults = [];
        latencyLabel.textContent = '—';
        clearCases();
        renderError(0, 'Nepodařilo se spojit se serverem. Zkontrolujte připojení a\u00a0zkuste to znovu.');
      }
    }

    function schedule() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runDecline, 250);
    }

    namesInput.addEventListener('input', schedule);
    apiKeyInput.addEventListener('input', () => {
      sessionStorage.setItem('padomat-api-key', apiKeyInput.value);
      schedule();
    });
    optGreeting.addEventListener('change', runDecline);
    optFirst.addEventListener('change', runDecline);
    optLast.addEventListener('change', runDecline);
    optTitle.addEventListener('change', runDecline);

    runDecline();
  </script>
</body>
</html>`;
}
