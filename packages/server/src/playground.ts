/**
 * Local Playground HTML UI served on GET / by @padomat/server.
 * Styled strictly according to DESIGN.md (technical minimalism, hairline grid,
 * Geist/Inter + JetBrains Mono, signal orange #FF5A1F, dark terminal).
 */
export function renderPlaygroundHtml(version: string): string {
  return `<!doctype html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>pádomat — lokální hřiště</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #F5F5F2;
      --surface: #FFFFFF;
      --ink: #0F0F10;
      --muted: #6B6B70;
      --line: #D9D9D4;
      --line-strong: #0F0F10;
      --accent: #FF5A1F;
      --accent-ink: #C2410C;
      --on-accent: #0F0F10;
      --ok: #1F9D55;
      --warn: #D99100;
      --danger: #D93636;
      --term-bg: #0B0B0C;
      --term-surface: #111113;
      --term-ink: #EDEDEE;
      --term-muted: #8A8A92;
      --term-line: #25252A;
      --term-accent: #FF6A33;
      --term-accent-ink: #FF8A5C;
      --font-sans: 'Geist Sans', 'Inter', system-ui, -apple-system, sans-serif;
      --font-mono: 'Geist Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
    }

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

    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }

    a {
      color: var(--accent-ink);
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, a:focus-visible {
      outline: 2px solid var(--accent-ink);
      outline-offset: 2px;
    }

    .wrap {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 24px;
    }

    /* Header */
    header {
      border-bottom: 1px solid var(--line-strong);
    }
    .header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 56px;
      gap: 16px;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: var(--font-mono);
      font-weight: 600;
      font-size: 16px;
      color: var(--ink);
      text-decoration: none;
    }
    .logo-mark {
      width: 8px;
      height: 8px;
      background: var(--accent);
      display: inline-block;
      flex-shrink: 0;
    }
    nav {
      display: flex;
      align-items: center;
      gap: 20px;
      font-size: 14px;
    }
    nav a {
      color: var(--ink);
      text-decoration: none;
    }
    nav a:hover {
      color: var(--accent-ink);
    }
    .btn-ghost {
      background: transparent;
      color: var(--ink);
      border: 1px solid var(--line);
      border-radius: 2px;
      height: 36px;
      min-width: 40px;
      padding: 0 12px;
      font-family: var(--font-mono);
      font-size: 12px;
      cursor: pointer;
      transition: background 120ms ease-out, color 120ms ease-out, border-color 120ms ease-out;
    }
    .btn-ghost:hover {
      border-color: var(--ink);
      background: var(--ink);
      color: var(--bg);
    }

    /* Hero */
    .section {
      border-bottom: 1px solid var(--line-strong);
      padding: 40px 0;
    }
    .section-tag {
      font-family: var(--font-mono);
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 16px;
    }
    .hero-title {
      font-size: clamp(32px, 5vw, 56px);
      line-height: 1.05;
      font-weight: 500;
      letter-spacing: -0.025em;
      margin: 0 0 16px 0;
      max-width: 18ch;
    }
    .hero-sub {
      color: var(--muted);
      margin: 0 0 24px 0;
      max-width: 62ch;
    }
    .cmd-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 2px;
      padding: 6px 6px 6px 14px;
      max-width: 620px;
      font-family: var(--font-mono);
      font-size: 14px;
    }
    .cmd-box code {
      overflow-x: auto;
      white-space: nowrap;
    }
    .cmd-prompt {
      color: var(--muted);
      margin-right: 8px;
      user-select: none;
    }
    .meta-row {
      margin-top: 16px;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }

    /* Terminal Playground (always dark per DESIGN.md) */
    .terminal {
      background: var(--term-bg);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 2px;
      font-family: var(--font-mono);
    }
    .term-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: var(--term-surface);
      border-bottom: 1px solid var(--term-line);
    }
    .case-group {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .case-label {
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--term-muted);
      margin-right: 8px;
    }
    .case-btn {
      width: 36px;
      height: 36px;
      border: 1px solid var(--term-line);
      border-radius: 2px;
      background: transparent;
      color: var(--term-ink);
      font-family: var(--font-mono);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition: background 120ms ease-out, color 120ms ease-out;
    }
    .case-btn:hover {
      border-color: var(--term-ink);
    }
    .case-btn[aria-pressed="true"] {
      background: var(--term-accent);
      border-color: var(--term-accent);
      color: #0B0B0C;
      font-weight: 600;
    }

    .term-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      font-size: 12px;
      color: var(--term-muted);
    }
    .term-controls label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    .term-controls select {
      background: var(--term-bg);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 2px;
      height: 32px;
      padding: 0 8px;
      font-family: var(--font-mono);
      font-size: 12px;
    }

    .term-grid {
      display: grid;
      grid-template-columns: 1fr 1.25fr;
      min-height: 260px;
    }
    @media (max-width: 820px) {
      .term-grid { grid-template-columns: 1fr; }
    }
    .term-input-pane {
      border-right: 1px solid var(--term-line);
      display: flex;
      flex-direction: column;
    }
    @media (max-width: 820px) {
      .term-input-pane { border-right: none; border-bottom: 1px solid var(--term-line); }
    }
    .pane-head {
      padding: 8px 14px;
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--term-muted);
      border-bottom: 1px solid var(--term-line);
      display: flex;
      justify-content: space-between;
    }
    .term-textarea {
      flex: 1;
      width: 100%;
      min-height: 220px;
      background: transparent;
      color: var(--term-ink);
      border: none;
      padding: 14px;
      font-family: var(--font-mono);
      font-size: 14px;
      line-height: 1.7;
      resize: vertical;
    }
    .term-output-pane {
      display: flex;
      flex-direction: column;
    }
    .output-list {
      padding: 8px 0;
      margin: 0;
      list-style: none;
      font-size: 14px;
    }
    .output-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      padding: 8px 14px;
      border-bottom: 1px solid var(--term-line);
      cursor: pointer;
    }
    .output-row:last-child { border-bottom: none; }
    .output-row:hover { background: var(--term-surface); }
    .output-row.selected {
      background: var(--term-surface);
      box-shadow: inset 2px 0 0 var(--term-accent);
    }
    .output-text {
      color: var(--term-accent-ink);
      font-weight: 500;
    }
    .output-in {
      color: var(--term-muted);
      font-size: 12px;
      display: block;
    }
    .output-meta {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 11px;
      color: var(--term-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .status-sq {
      width: 8px;
      height: 8px;
      display: inline-block;
    }
    .st-ok { background: #3DBE7A; }
    .st-warn { background: #F2B230; }

    /* 7-case table */
    .cases-panel {
      margin-top: 24px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 2px;
    }
    .cases-head {
      padding: 10px 14px;
      border-bottom: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--muted);
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    table.data-table th, table.data-table td {
      text-align: left;
      padding: 8px 14px;
      border-bottom: 1px solid var(--line);
      font-size: 14px;
    }
    table.data-table tr:last-child td { border-bottom: none; }
    table.data-table th {
      font-family: var(--font-mono);
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 500;
    }
    .col-num {
      font-family: var(--font-mono);
      color: var(--muted);
      width: 48px;
    }
    .col-case {
      color: var(--muted);
      width: 160px;
    }
    .col-form {
      font-family: var(--font-mono);
    }
    tr.row-vocative {
      box-shadow: inset 3px 0 0 var(--accent);
    }
    tr.row-vocative .col-form {
      font-weight: 600;
      color: var(--accent-ink);
    }

    footer {
      padding: 24px 0 40px;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
    }
  </style>
</head>
<body>
  <header>
    <div class="wrap header-inner">
      <a class="logo" href="/">
        <span class="logo-mark" aria-hidden="true"></span>
        <span>pádomat</span>
      </a>
      <nav aria-label="Hlavní navigace">
        <a href="#hriste">Hřiště</a>
        <a href="#api">API</a>
        <a href="https://github.com/stoyka95/Padomat" target="_blank" rel="noopener">GitHub ↗</a>
        <button id="themeToggle" class="btn-ghost" type="button">Tmavé</button>
      </nav>
    </div>
  </header>

  <main>
    <section class="section">
      <div class="wrap">
        <h1 class="hero-title">Skloňování českých jmen. Lokálně, bez účtu.</h1>
        <p class="hero-sub">Napište jméno a&nbsp;uvidíte pátý pád pro oslovení i&nbsp;všech sedm pádů. Běží lokálně na vašem stroji přes API na tomto serveru.</p>
        <div class="cmd-box">
          <code><span class="cmd-prompt">$</span>padomat "Tomáš Dvořák" --pad 5</code>
          <button class="btn-ghost" type="button" data-copy='padomat "Tomáš Dvořák" --pad 5'>Kopírovat</button>
        </div>
        <div class="meta-row">v${version} · MIT · 7 pádů · SQLite · LLM volitelný</div>
      </div>
    </section>

    <section id="hriste" class="section">
      <div class="wrap">
        <div class="section-tag">01 / HŘIŠTĚ</div>

        <div class="terminal">
          <div class="term-bar">
            <div class="case-group" role="group" aria-label="Volba pádu">
              <span class="case-label">Pád</span>
              <button class="case-btn" type="button" data-case="1" aria-pressed="false">1</button>
              <button class="case-btn" type="button" data-case="2" aria-pressed="false">2</button>
              <button class="case-btn" type="button" data-case="3" aria-pressed="false">3</button>
              <button class="case-btn" type="button" data-case="4" aria-pressed="false">4</button>
              <button class="case-btn" type="button" data-case="5" aria-pressed="true">5</button>
              <button class="case-btn" type="button" data-case="6" aria-pressed="false">6</button>
              <button class="case-btn" type="button" data-case="7" aria-pressed="false">7</button>
            </div>
            <div class="term-controls">
              <label><input id="optGreeting" type="checkbox" checked /> oslovení</label>
              <label><input id="optFirst" type="checkbox" /> křestní</label>
              <label>
                titul
                <select id="optTitle">
                  <option value="standalone" selected>bez jména</option>
                  <option value="yes">slovy</option>
                  <option value="abbr">zkratka</option>
                  <option value="no">vynechat</option>
                </select>
              </label>
            </div>
          </div>

          <div class="term-grid">
            <div class="term-input-pane">
              <div class="pane-head">
                <span>› Vstup (jedno jméno na řádek)</span>
                <span id="countLabel">5 jmen</span>
              </div>
              <textarea id="namesInput" class="term-textarea" spellcheck="false" aria-label="Seznam jmen">Tomáš Dvořák
Jana Nováková
Ing. Pavel Beneš
Petr Svoboda
Beta Trade, s.r.o.</textarea>
            </div>

            <div class="term-output-pane">
              <div class="pane-head">
                <span>Výstup</span>
                <span id="latencyLabel">—</span>
              </div>
              <ul id="outputList" class="output-list" aria-live="polite"></ul>
            </div>
          </div>
        </div>

        <div class="cases-panel">
          <div class="cases-head">
            <span>TABULKA PÁDŮ (1–7) · <strong id="selectedNameLabel">Tomáš Dvořák</strong></span>
            <span id="selectedMetaLabel">—</span>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-num">#</th>
                <th class="col-case">Pád</th>
                <th>Tvar</th>
              </tr>
            </thead>
            <tbody id="casesBody"></tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="api" class="section">
      <div class="wrap">
        <div class="section-tag">02 / API KONCOVÉ BODY</div>
        <div class="cases-panel" style="margin-top: 0;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Metoda</th>
                <th>Cesta</th>
                <th>Ukázka</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="col-form">GET</td>
                <td class="col-form">/api</td>
                <td><a href="/api?pad=5&amp;format=json&amp;jmeno=Tom%C3%A1%C5%A1%20Dvo%C5%99%C3%A1k" target="_blank">/api?pad=5&amp;format=json&amp;jmeno=Tomáš Dvořák ↗</a></td>
              </tr>
              <tr>
                <td class="col-form">POST</td>
                <td class="col-form">/v1/decline</td>
                <td class="col-form">{"names":[{"name":"Ing. Pavel Beneš"}],"case":5}</td>
              </tr>
              <tr>
                <td class="col-form">GET</td>
                <td class="col-form">/healthz</td>
                <td><a href="/healthz" target="_blank">/healthz ↗</a></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </main>

  <footer class="wrap">
    <span>pádomat v${version} · MIT</span>
    <span>Všechna data zůstávají lokálně.</span>
  </footer>

  <script>
    const CASE_NAMES = {
      1: 'nominativ',
      2: 'genitiv',
      3: 'dativ',
      4: 'akuzativ',
      5: 'vokativ',
      6: 'lokál',
      7: 'instrumentál'
    };

    let currentCase = 5;
    let selectedIndex = 0;
    let lastNames = [];
    let debounceTimer = null;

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

    // Copy buttons
    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = btn.getAttribute('data-copy') || '';
        try {
          await navigator.clipboard.writeText(text);
          const orig = btn.textContent;
          btn.textContent = 'Zkopírováno';
          setTimeout(() => { btn.textContent = orig; }, 1400);
        } catch {}
      });
    });

    // Case buttons
    document.querySelectorAll('.case-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentCase = Number(btn.getAttribute('data-case'));
        document.querySelectorAll('.case-btn').forEach((b) => {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        runDecline();
      });
    });

    const namesInput = document.getElementById('namesInput');
    const optGreeting = document.getElementById('optGreeting');
    const optFirst = document.getElementById('optFirst');
    const optTitle = document.getElementById('optTitle');
    const outputList = document.getElementById('outputList');
    const countLabel = document.getElementById('countLabel');
    const latencyLabel = document.getElementById('latencyLabel');
    const selectedNameLabel = document.getElementById('selectedNameLabel');
    const selectedMetaLabel = document.getElementById('selectedMetaLabel');
    const casesBody = document.getElementById('casesBody');

    function getOptions() {
      return {
        use_greeting: optGreeting.checked ? 'yes' : 'no',
        use_first: optFirst.checked,
        use_title: optTitle.value
      };
    }

    async function loadAllCases(name) {
      if (!name) {
        casesBody.innerHTML = '';
        return;
      }
      selectedNameLabel.textContent = name;
      const rows = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(async (c) => {
        const res = await fetch('/v1/decline', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            names: [{ name }],
            case: c,
            options: { use_first: true, use_greeting: 'no', use_title: 'no' }
          })
        });
        const data = await res.json();
        return { c, item: data.results && data.results[0] };
      }));

      const fifth = rows[4] && rows[4].item;
      if (fifth) {
        selectedMetaLabel.textContent = 'rod: ' + fifth.gender + ' · typ: ' + fifth.type + ' · jistota: ' + Math.round(fifth.confidence * 100) + ' %';
      }

      casesBody.innerHTML = '';
      for (const { c, item } of rows) {
        const tr = document.createElement('tr');
        if (c === 5) tr.className = 'row-vocative';
        const tdNum = document.createElement('td');
        tdNum.className = 'col-num';
        tdNum.textContent = String(c);
        const tdCase = document.createElement('td');
        tdCase.className = 'col-case';
        tdCase.textContent = CASE_NAMES[c];
        const tdForm = document.createElement('td');
        tdForm.className = 'col-form';
        tdForm.textContent = item ? item.output : '—';
        tr.append(tdNum, tdCase, tdForm);
        casesBody.appendChild(tr);
      }
    }

    async function runDecline() {
      const names = namesInput.value.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
      lastNames = names;
      countLabel.textContent = names.length + (names.length === 1 ? ' jméno' : names.length >= 2 && names.length <= 4 ? ' jména' : ' jmen');
      if (names.length === 0) {
        outputList.innerHTML = '';
        casesBody.innerHTML = '';
        return;
      }
      if (selectedIndex >= names.length) selectedIndex = 0;

      const t0 = performance.now();
      const res = await fetch('/v1/decline', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          names: names.map((name) => ({ name })),
          case: currentCase,
          options: getOptions()
        })
      });
      const data = await res.json();
      const ms = Math.max(1, Math.round(performance.now() - t0));
      latencyLabel.textContent = ms + ' ms';

      outputList.innerHTML = '';
      (data.results || []).forEach((item, idx) => {
        const li = document.createElement('li');
        li.className = 'output-row' + (idx === selectedIndex ? ' selected' : '');
        li.addEventListener('click', () => {
          selectedIndex = idx;
          document.querySelectorAll('.output-row').forEach((el, i) => {
            el.classList.toggle('selected', i === idx);
          });
          loadAllCases(item.input);
        });

        const left = document.createElement('div');
        const outSpan = document.createElement('span');
        outSpan.className = 'output-text';
        outSpan.textContent = item.output;
        const inSpan = document.createElement('span');
        inSpan.className = 'output-in';
        inSpan.textContent = item.input;
        left.append(outSpan, inSpan);

        const meta = document.createElement('div');
        meta.className = 'output-meta';
        const sq = document.createElement('span');
        sq.className = 'status-sq ' + (item.source === 'neutral' ? 'st-warn' : 'st-ok');
        const txt = document.createElement('span');
        txt.textContent = (item.source === 'neutral' ? 'neutrální' : item.source) + ' · ' + Math.round(item.confidence * 100) + ' %';
        meta.append(sq, txt);

        li.append(left, meta);
        outputList.appendChild(li);
      });

      loadAllCases(names[selectedIndex]);
    }

    function schedule() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runDecline, 120);
    }

    namesInput.addEventListener('input', schedule);
    optGreeting.addEventListener('change', runDecline);
    optFirst.addEventListener('change', runDecline);
    optTitle.addEventListener('change', runDecline);

    runDecline();
  </script>
</body>
</html>`;
}
