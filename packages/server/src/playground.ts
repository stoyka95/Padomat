/**
 * Local Playground HTML UI served on GET / by @padomat/server.
 * Technical-minimalist base with refined glassmorphism, subtle warm mini-gradients,
 * preset chips, tabbed live API snippets, per-row copy, and smooth micro-animations.
 */
export function renderPlaygroundHtml(version: string, opts: { publicPlayground?: boolean } = {}): string {
  return `<!doctype html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>pádomat — skloňování českých i cizích jmen (lokální hřiště &amp; API)</title>
  <meta name="description" content="Otevřený lokální nástroj a REST API pro skloňování českých i cizích osobních jmen do všech 7 pádů, 5. pád pro oslovení, tituly, rod a rozpoznání firem." />
  <meta name="keywords" content="skloňování jmen, 5. pád, vokativ, oslovení, české jméno API, Czech declension, vocative API, Pádomat" />
  <meta property="og:title" content="pádomat — skloňování českých i cizích jmen" />
  <meta property="og:description" content="Lokální knihovna, CLI a HTTP API pro 7 českých pádů, oslovení, tituly a firmy. Open-source pod licencí MIT." />
  <meta property="og:type" content="website" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%230B0B0C'/%3E%3Crect x='9' y='9' width='14' height='14' rx='2' fill='%23FF5A1F'/%3E%3C/svg%3E" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #F5F5F2;
      --surface: rgba(255, 255, 255, 0.8);
      --header-bg: rgba(245, 245, 242, 0.8);
      --ink: #0F0F10;
      --muted: #64646A;
      --line: rgba(15, 15, 16, 0.12);
      --line-strong: rgba(15, 15, 16, 0.85);
      --accent: #FF5A1F;
      --accent-2: #FF8A4C;
      --accent-ink: #C2410C;
      --ok: #1F9D55;
      --warn: #D99100;
      --glow: rgba(255, 90, 31, 0.08);
      --term-bg: rgba(11, 11, 12, 0.94);
      --term-surface: rgba(22, 22, 26, 0.82);
      --term-ink: #EDEDEE;
      --term-muted: #8E8E98;
      --term-line: rgba(255, 255, 255, 0.1);
      --term-accent: #FF6A33;
      --term-accent-2: #FF945E;
      --term-accent-ink: #FF8A5C;
      --font-sans: 'Geist Sans', 'Inter', system-ui, -apple-system, sans-serif;
      --font-mono: 'Geist Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
    }

    .dark {
      --bg: #0B0B0C;
      --surface: rgba(20, 20, 24, 0.74);
      --header-bg: rgba(11, 11, 12, 0.78);
      --ink: #EDEDEE;
      --muted: #8E8E98;
      --line: rgba(255, 255, 255, 0.11);
      --line-strong: rgba(237, 237, 238, 0.82);
      --accent: #FF6A33;
      --accent-2: #FF945E;
      --accent-ink: #FF8A5C;
      --ok: #3DBE7A;
      --warn: #F2B230;
      --glow: rgba(255, 106, 51, 0.12);
    }

    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    html, body {
      margin: 0;
      padding: 0;
      background-color: var(--bg);
      background-image:
        radial-gradient(640px 320px at 14% -6%, var(--glow), transparent 70%),
        radial-gradient(520px 280px at 88% 12%, var(--glow), transparent 72%);
      background-attachment: fixed;
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
      transition: background-color 180ms ease-out, color 180ms ease-out;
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

    /* Sticky glass header */
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: var(--header-bg);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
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
      width: 9px;
      height: 9px;
      border-radius: 1px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: inline-block;
      flex-shrink: 0;
      transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .logo:hover .logo-mark {
      transform: scale(1.22) rotate(12deg);
    }
    nav {
      display: flex;
      align-items: center;
      gap: 18px;
      font-size: 14px;
    }
    nav a {
      color: var(--ink);
      text-decoration: none;
      transition: color 140ms ease-out;
    }
    nav a:hover {
      color: var(--accent-ink);
    }
    .btn-ghost {
      background: var(--surface);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: var(--ink);
      border: 1px solid var(--line);
      border-radius: 3px;
      height: 36px;
      min-width: 40px;
      padding: 0 12px;
      font-family: var(--font-mono);
      font-size: 12px;
      cursor: pointer;
      transition: background 140ms ease-out, color 140ms ease-out, border-color 140ms ease-out, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .btn-ghost:hover {
      border-color: var(--ink);
      background: var(--ink);
      color: var(--bg);
    }
    .btn-ghost:active {
      transform: scale(0.96);
    }

    /* Sections */
    .section {
      border-bottom: 1px solid var(--line);
      padding: 34px 0;
      animation: fadeUp 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .section-tag {
      font-family: var(--font-mono);
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .section-tag::before {
      content: '';
      width: 14px;
      height: 1px;
      background: linear-gradient(90deg, var(--accent), transparent);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 28px;
      align-items: end;
    }
    @media (max-width: 860px) {
      .hero-grid { grid-template-columns: 1fr; }
    }
    .hero-title {
      font-size: clamp(32px, 4.6vw, 52px);
      line-height: 1.05;
      font-weight: 500;
      letter-spacing: -0.025em;
      margin: 0 0 12px 0;
    }
    .hero-accent {
      background: linear-gradient(90deg, var(--accent-ink), var(--accent-2));
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .hero-sub {
      color: var(--muted);
      margin: 0;
      max-width: 58ch;
      font-size: 15px;
    }
    .cmd-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--surface);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--line);
      border-radius: 4px;
      padding: 6px 6px 6px 14px;
      font-family: var(--font-mono);
      font-size: 13px;
      transition: border-color 160ms ease-out;
    }
    .cmd-box:hover { border-color: var(--accent); }
    .cmd-box code {
      overflow-x: auto;
      white-space: nowrap;
    }
    .cmd-prompt {
      color: var(--accent-ink);
      margin-right: 8px;
      user-select: none;
      font-weight: 600;
    }
    .meta-row {
      margin-top: 10px;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }

    /* Preset strip */
    .preset-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
    }
    .preset-label {
      font-family: var(--font-mono);
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
      margin-right: 4px;
    }
    .preset-btn {
      background: var(--surface);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: var(--ink);
      border: 1px solid var(--line);
      border-radius: 3px;
      height: 30px;
      padding: 0 10px;
      font-family: var(--font-mono);
      font-size: 11px;
      cursor: pointer;
      transition: border-color 140ms ease-out, background 140ms ease-out, color 140ms ease-out, transform 120ms ease-out;
    }
    .preset-btn:hover {
      border-color: var(--accent);
      color: var(--accent-ink);
      transform: translateY(-1px);
    }
    .preset-btn:active { transform: scale(0.96); }

    /* Glassy Dark Terminal Playground */
    .terminal {
      background: var(--term-bg);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 4px;
      font-family: var(--font-mono);
      overflow: hidden;
      position: relative;
    }
    .terminal::before {
      content: '';
      position: absolute;
      inset: 0 0 auto 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255, 106, 51, 0.58), transparent);
      pointer-events: none;
    }
    .term-bar {
      display: flex;
      flex-direction: column;
      background: var(--term-surface);
      border-bottom: 1px solid var(--term-line);
    }
    .term-bar-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
    }
    .term-bar-row + .term-bar-row {
      border-top: 1px solid var(--term-line);
      padding: 8px 14px;
      background: rgba(11, 11, 12, 0.35);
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
      margin-right: 6px;
    }
    .case-btn {
      width: 34px;
      height: 34px;
      border: 1px solid var(--term-line);
      border-radius: 3px;
      background: rgba(255, 255, 255, 0.02);
      color: var(--term-ink);
      font-family: var(--font-mono);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition: background 140ms ease-out, color 140ms ease-out, border-color 140ms ease-out, transform 130ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .case-btn:hover {
      border-color: rgba(255, 255, 255, 0.45);
      transform: translateY(-1px);
    }
    .case-btn:active { transform: scale(0.92); }
    .case-btn[aria-pressed="true"] {
      background: linear-gradient(135deg, var(--term-accent), var(--term-accent-2));
      border-color: var(--term-accent);
      color: #0B0B0C;
      font-weight: 600;
      animation: popIn 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .gender-group {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--term-line);
      border-radius: 3px;
      overflow: hidden;
    }
    .gender-btn {
      height: 32px;
      padding: 0 10px;
      border: none;
      border-right: 1px solid var(--term-line);
      background: transparent;
      color: var(--term-muted);
      font-family: var(--font-mono);
      font-size: 11px;
      cursor: pointer;
      transition: background 140ms ease-out, color 140ms ease-out;
    }
    .gender-btn:last-child { border-right: none; }
    .gender-btn:hover { color: var(--term-ink); background: rgba(255, 255, 255, 0.05); }
    .gender-btn[aria-pressed="true"] {
      background: rgba(255, 106, 51, 0.2);
      color: var(--term-accent-ink);
      font-weight: 600;
    }

    .term-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px;
      font-size: 12px;
      color: var(--term-muted);
    }
    .term-controls label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      user-select: none;
    }
    .term-controls input[type="checkbox"] {
      accent-color: var(--term-accent);
    }
    .term-controls select {
      background: rgba(11, 11, 12, 0.92);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 3px;
      height: 30px;
      padding: 0 8px;
      font-family: var(--font-mono);
      font-size: 11px;
      cursor: pointer;
    }

    .term-btn {
      background: rgba(255, 255, 255, 0.04);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 3px;
      height: 30px;
      padding: 0 10px;
      font-family: var(--font-mono);
      font-size: 11px;
      cursor: pointer;
      transition: border-color 140ms ease-out, background 140ms ease-out, color 140ms ease-out;
    }
    .term-btn:hover {
      border-color: var(--term-accent);
      color: var(--term-accent-ink);
    }

    .term-grid {
      display: grid;
      grid-template-columns: 1fr 1.3fr;
      min-height: 272px;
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
      align-items: center;
    }
    .term-textarea {
      flex: 1;
      width: 100%;
      min-height: 224px;
      background: transparent;
      color: var(--term-ink);
      border: none;
      padding: 14px;
      font-family: var(--font-mono);
      font-size: 14px;
      line-height: 1.75;
      resize: vertical;
    }
    .term-output-pane {
      display: flex;
      flex-direction: column;
    }
    .output-list {
      padding: 4px 0;
      margin: 0;
      list-style: none;
      font-size: 14px;
    }
    .output-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      padding: 9px 14px;
      border-bottom: 1px solid var(--term-line);
      cursor: pointer;
      transition: background 140ms ease-out, padding-left 140ms ease-out;
      animation: rowIn 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .output-row:last-child { border-bottom: none; }
    .output-row:hover {
      background: rgba(255, 255, 255, 0.04);
      padding-left: 18px;
    }
    .output-row.selected {
      background: linear-gradient(90deg, rgba(255, 106, 51, 0.13), rgba(255, 255, 255, 0.02));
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
      gap: 8px;
      font-size: 11px;
      color: var(--term-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .row-copy-btn {
      background: transparent;
      color: var(--term-muted);
      border: 1px solid transparent;
      border-radius: 2px;
      padding: 2px 6px;
      font-family: var(--font-mono);
      font-size: 10px;
      cursor: pointer;
      opacity: 0.65;
      transition: opacity 120ms ease-out, border-color 120ms ease-out, color 120ms ease-out;
    }
    .output-row:hover .row-copy-btn, .row-copy-btn:focus-visible {
      opacity: 1;
      border-color: var(--term-line);
      color: var(--term-ink);
    }
    .row-copy-btn:hover {
      border-color: var(--term-accent);
      color: var(--term-accent-ink);
    }
    .gender-tag {
      border: 1px solid var(--term-line);
      border-radius: 2px;
      padding: 1px 5px;
      font-size: 10px;
      text-transform: uppercase;
      color: var(--term-ink);
    }
    .status-sq {
      width: 8px;
      height: 8px;
      border-radius: 1px;
      display: inline-block;
    }
    .st-ok { background: #3DBE7A; }
    .st-warn { background: #F2B230; }

    .live-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #3DBE7A;
      margin-right: 6px;
      vertical-align: middle;
      transition: transform 160ms ease-out, background 160ms ease-out;
    }
    .live-dot.busy {
      background: var(--term-accent);
      transform: scale(1.4);
    }
    .key-input {
      background: rgba(11, 11, 12, 0.92);
      color: var(--term-ink);
      border: 1px solid var(--term-line);
      border-radius: 3px;
      height: 30px;
      padding: 0 9px;
      width: 170px;
      font-family: var(--font-mono);
      font-size: 11px;
      transition: border-color 140ms ease-out;
    }
    .key-input.needs-key {
      border-color: #FF5A5A;
    }
    .error-banner {
      margin: 14px;
      padding: 12px 14px;
      border: 1px solid rgba(255, 90, 90, 0.45);
      background: rgba(255, 90, 90, 0.08);
      border-radius: 3px;
      color: var(--term-ink);
      font-size: 12px;
      line-height: 1.6;
    }
    .error-banner-head {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #FF7A7A;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .st-err { background: #FF5A5A; }

    /* Glassy 7-case & Tabbed API panels */
    .panels-grid {
      display: grid;
      grid-template-columns: 1.05fr 1.15fr;
      gap: 20px;
      margin-top: 20px;
    }
    @media (max-width: 900px) {
      .panels-grid { grid-template-columns: 1fr; }
    }
    .glass-panel {
      background: var(--surface);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--line);
      border-radius: 4px;
      overflow: hidden;
      transition: border-color 160ms ease-out;
    }
    .glass-panel:hover { border-color: rgba(255, 90, 31, 0.35); }
    .cases-head {
      padding: 10px 14px;
      border-bottom: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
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
    .case-row { animation: fadeRow 180ms ease-out both; }
    .col-num { font-family: var(--font-mono); color: var(--muted); width: 42px; }
    .col-case { color: var(--muted); width: 136px; }
    .col-form { font-family: var(--font-mono); }
    tr.row-vocative {
      background: linear-gradient(90deg, var(--glow), transparent);
      box-shadow: inset 3px 0 0 var(--accent);
    }
    tr.row-vocative .col-form {
      font-weight: 600;
      color: var(--accent-ink);
    }

    /* API preview tabs */
    .api-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 8px 14px;
      border-bottom: 1px solid var(--line);
    }
    .api-tab {
      background: transparent;
      border: 1px solid transparent;
      border-radius: 3px;
      height: 28px;
      padding: 0 10px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--muted);
      cursor: pointer;
      transition: background 130ms ease-out, color 130ms ease-out, border-color 130ms ease-out;
    }
    .api-tab:hover { color: var(--ink); }
    .api-tab[aria-selected="true"] {
      background: var(--ink);
      color: var(--bg);
      font-weight: 500;
    }
    .api-tab-spacer { flex: 1; }
    .api-preview {
      padding: 14px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.65;
    }
    .api-pre {
      margin: 0;
      padding: 12px 14px;
      background: #0B0B0C;
      color: #EDEDEE;
      border: 1px solid var(--term-line);
      border-radius: 3px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
      min-height: 158px;
    }

    /* Toast */
    .toast {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 50;
      background: rgba(15, 15, 16, 0.94);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      color: #EDEDEE;
      border: 1px solid rgba(255, 106, 51, 0.55);
      border-radius: 4px;
      padding: 10px 14px;
      font-family: var(--font-mono);
      font-size: 12px;
      opacity: 0;
      transform: translateY(10px) scale(0.96);
      pointer-events: none;
      transition: opacity 160ms ease-out, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .toast.show {
      opacity: 1;
      transform: translateY(0) scale(1);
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

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes rowIn {
      from { opacity: 0; transform: translateY(5px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeRow {
      from { opacity: 0; transform: translateX(-4px); }
      to { opacity: 1; transform: translateX(0); }
    }
    @keyframes popIn {
      0% { transform: scale(0.9); }
      65% { transform: scale(1.06); }
      100% { transform: scale(1); }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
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
        <a href="#parametry">Parametry</a>
        <a href="https://github.com/stoyka95/Padomat/blob/main/docs/API.md" target="_blank" rel="noopener">Dokumentace ↗</a>
        <a href="https://github.com/stoyka95/Padomat" target="_blank" rel="noopener">GitHub ↗</a>
        <button id="themeToggle" class="btn-ghost" type="button">Tmavé</button>
      </nav>
    </div>
  </header>

  <main>
    <section class="section">
      <div class="wrap hero-grid">
        <div>
          <h1 class="hero-title">Skloňování českých i&nbsp;cizích jmen. <span class="hero-accent">Lokálně.</span></h1>
          <p class="hero-sub">Napište jména a&nbsp;okamžitě uvidíte 5. pád pro oslovení, tabulku všech 7 pádů i&nbsp;připravené API volání pro integraci do CRM nebo automatizací.</p>
        </div>
        <div>
          <div class="cmd-box">
            <code><span class="cmd-prompt">$</span>padomat "Tomáš Dvořák" --pad 5</code>
            <button class="btn-ghost" type="button" data-copy='padomat "Tomáš Dvořák" --pad 5'>Kopírovat</button>
          </div>
          <div class="meta-row">v${version} · MIT · 7 pádů · pravidla + slovník · bez limitu jmen · LLM volitelný</div>
        </div>
      </div>
    </section>

    <section id="hriste" class="section">
      <div class="wrap">
        <div class="section-tag">01 / HŘIŠTĚ</div>

        <div class="preset-strip" role="group" aria-label="Rychlé ukázky">
          <span class="preset-label">Ukázky:</span>
          <button class="preset-btn" type="button" data-preset="mix">Mix (výchozí)</button>
          <button class="preset-btn" type="button" data-preset="cz">Česká jména</button>
          <button class="preset-btn" type="button" data-preset="intl">Zahraniční jména</button>
          <button class="preset-btn" type="button" data-preset="titles">Tituly a hodnosti</button>
          <button class="preset-btn" type="button" data-preset="companies">Firmy a nejasná</button>
        </div>

        <div class="terminal">
          <div class="term-bar">
            <div class="term-bar-row">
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
                <div class="gender-group" role="group" aria-label="Určení rodu">
                  <button class="gender-btn" type="button" data-gender="" aria-pressed="true">rod: auto</button>
                  <button class="gender-btn" type="button" data-gender="m" aria-pressed="false">muž (m)</button>
                  <button class="gender-btn" type="button" data-gender="f" aria-pressed="false">žena (f)</button>
                </div>
                <button id="copyAllBtn" class="term-btn" type="button">Kopírovat vše</button>
              </div>
            </div>

            <div class="term-bar-row">
              <div class="term-controls">
                <label>
                  oslovení
                  <select id="optGreeting" title="pouzit-osloveni / use_greeting">
                    <option value="yes" selected>ano (pane/paní)</option>
                    <option value="with-title">jen s titulem</option>
                    <option value="no">ne</option>
                  </select>
                </label>
                <label>
                  titul
                  <select id="optTitle" title="pouzit-titul / use_title">
                    <option value="standalone" selected>bez jména (pane inženýre)</option>
                    <option value="yes">slovy (pane inženýre Beneši)</option>
                    <option value="abbr">zkratka (pane Ing. Beneši)</option>
                    <option value="no">vynechat (pane Beneši)</option>
                  </select>
                </label>
                <label title="pouzit-krestni / use_first"><input id="optFirst" type="checkbox" /> křestní</label>
                <label title="pouzit-prijmeni / use_last"><input id="optLast" type="checkbox" checked /> příjmení</label>
                <label title="Authorization: Bearer (potřebné při AUTH_MODE=static-key)">
                  klíč
                  <input id="apiKeyInput" class="key-input" type="password" autocomplete="off" placeholder="volitelný API klíč" />
                </label>
              </div>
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
Mykola Kovalenko
Beta Trade, s.r.o.</textarea>
            </div>

            <div class="term-output-pane">
              <div class="pane-head">
                <span><span id="liveDot" class="live-dot" aria-hidden="true"></span>Výstup (kliknutím zobrazíte 7 pádů)</span>
                <span id="latencyLabel">—</span>
              </div>
              <ul id="outputList" class="output-list" aria-live="polite"></ul>
            </div>
          </div>
        </div>

        <div class="panels-grid">
          <div class="glass-panel">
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

          <div class="glass-panel" id="api">
            <div class="cases-head">
              <span>ŽIVÉ API VOLÁNÍ</span>
              <span>GET /api · POST /v1/decline</span>
            </div>
            <div class="api-tabs" role="tablist" aria-label="Formát ukázky API">
              <button class="api-tab" type="button" role="tab" data-api-tab="legacy" aria-selected="true">GET /api</button>
              <button class="api-tab" type="button" role="tab" data-api-tab="v1" aria-selected="false">POST /v1</button>
              <button class="api-tab" type="button" role="tab" data-api-tab="curl" aria-selected="false">curl</button>
              <button class="api-tab" type="button" role="tab" data-api-tab="ps" aria-selected="false">PowerShell</button>
              <span class="api-tab-spacer"></span>
              <button id="copyApiBtn" class="btn-ghost" type="button" style="height:28px;font-size:11px;">Kopírovat</button>
            </div>
            <div class="api-preview">
              <pre id="apiCodePreview" class="api-pre"></pre>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="parametry" class="section">
      <div class="wrap">
        <div class="section-tag">02 / PŘEHLED PARAMETRŮ API</div>
        <div class="glass-panel">
          <table class="data-table">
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
                <td>Rod</td>
                <td class="col-form">pohlavi=0 | 1 | 2 (nebo m | f)</td>
                <td class="col-form">gender: null | "f" | "m"</td>
                <td>Auto / žena / muž (přepíše detekci u&nbsp;cizích a&nbsp;obourodých jmen)</td>
              </tr>
              <tr>
                <td>Titul</td>
                <td class="col-form">pouzit-titul=bez-jmena | ano | zkratka | ne</td>
                <td class="col-form">use_title: "standalone" | "yes" | "abbr" | "no"</td>
                <td><code>pane inženýre</code> · <code>pane inženýre Beneši</code> · <code>pane Ing. Beneši</code> · <code>pane Beneši</code></td>
              </tr>
              <tr>
                <td>Oslovení</td>
                <td class="col-form">pouzit-osloveni=ano | s-titulem | ne</td>
                <td class="col-form">use_greeting: "yes" | "with-title" | "no"</td>
                <td>Vždy „pane/paní“ · jen s&nbsp;titulem · bez „pane/paní“</td>
              </tr>
              <tr>
                <td>Křestní / Příjmení</td>
                <td class="col-form">pouzit-krestni=ne|ano · pouzit-prijmeni=ano|ne</td>
                <td class="col-form">use_first: false|true · use_last: true|false</td>
                <td>Zda ve výstupu zobrazit křestní jméno a&nbsp;příjmení</td>
              </tr>
              <tr>
                <td>Přivlastňovací</td>
                <td class="col-form">privlastnovaci-rod=muzsky-n | zensky | …</td>
                <td class="col-form">possessive: "muzsky-n" | "zensky" | …</td>
                <td><code>Dvořákův</code>, <code>Dvořákova</code>, <code>Dvořákovy</code> (ignoruje oslovení)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </main>

  <footer class="wrap">
    <span>pádomat v${version} · MIT · <a href="https://github.com/stoyka95/Padomat/blob/main/docs/API.md" target="_blank" rel="noopener">Úplná API dokumentace ↗</a></span>
    <span><a href="/healthz" target="_blank">/healthz ↗</a> · Všechna data zůstávají lokálně.</span>
  </footer>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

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
    const liveDot = document.getElementById('liveDot');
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
      return PUBLIC_PLAYGROUND && !apiKeyInput.value.trim() ? '/playground/decline' : '/v1/decline';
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
        hint.style.marginTop = '6px';
        hint.style.color = '#8E8E98';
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
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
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
      const origin = window.location.origin;
      const sample = name || 'Tomáš Dvořák';
      const hasKey = Boolean(apiKeyInput.value.trim());
      const params = new URLSearchParams({
        pad: String(currentCase),
        format: 'json',
        jmeno: sample
      });
      if (hasKey) params.set('klic', '<VAS_KLIC>');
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
      const curlAuth = hasKey ? '  -H "Authorization: Bearer <VAS_KLIC>" \\\\\\n' : '';
      const psAuth = hasKey ? '  -Headers @{ Authorization = "Bearer <VAS_KLIC>" } \`\\n' : '';

      currentApiSnippets = {
        legacy: legacyUrl,
        v1: payloadJson,
        curl: "curl -s -X POST \\"" + origin + "/v1/decline\\" \\\\\\n" + curlAuth + "  -H \\"content-type: application/json\\" \\\\\\n  -d '" + payloadCompact.replace(/'/g, "'\\\\''") + "'",
        ps: "Invoke-RestMethod -Method Post -Uri \\"" + origin + "/v1/decline\\" \`\\n" + psAuth + "  -ContentType \\"application/json; charset=utf-8\\" \`\\n  -Body '" + payloadCompact.replace(/'/g, "''") + "' | ConvertTo-Json -Depth 4"
      };
      apiCodePreview.textContent = currentApiSnippets[currentApiTab] || '';
    }

    async function loadAllCases(name) {
      updateApiPreview(name);
      if (!name) {
        casesBody.innerHTML = '';
        return;
      }
      selectedNameLabel.textContent = name;
      try {
        const rows = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(async (c) => {
          const res = await fetch(declineUrl(), {
            method: 'POST',
            headers: buildHeaders(),
            body: JSON.stringify({
              names: [{ name, gender: currentGender }],
              case: c,
              options: { use_first: true, use_greeting: 'no', use_title: 'no' }
            })
          });
          if (!res.ok) return { c, item: null };
          const data = await res.json();
          return { c, item: data.results && data.results[0] };
        }));

        const fifth = rows[4] && rows[4].item;
        selectedMetaLabel.textContent = fifth
          ? 'rod: ' + fifth.gender + ' · typ: ' + fifth.type + ' · jistota: ' + Math.round(fifth.confidence * 100) + ' %'
          : '—';

        casesBody.innerHTML = '';
        rows.forEach(({ c, item }, i) => {
          const tr = document.createElement('tr');
          tr.className = 'case-row' + (c === 5 ? ' row-vocative' : '');
          tr.style.animationDelay = (i * 22) + 'ms';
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
        });
      } catch {
        selectedMetaLabel.textContent = '—';
      }
    }

    async function runDecline() {
      const names = namesInput.value.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
      countLabel.textContent = names.length + (names.length === 1 ? ' jméno' : names.length >= 2 && names.length <= 4 ? ' jména' : ' jmen');
      if (names.length === 0) {
        lastResults = [];
        outputList.innerHTML = '';
        casesBody.innerHTML = '';
        updateApiPreview('');
        return;
      }
      if (selectedIndex >= names.length) selectedIndex = 0;

      liveDot.classList.add('busy');
      const t0 = performance.now();
      try {
        const res = await fetch(declineUrl(), {
          method: 'POST',
          headers: buildHeaders(),
          body: JSON.stringify({
            names: names.map((name) => ({ name, gender: currentGender })),
            case: currentCase,
            options: getOptions()
          })
        });
        const ms = Math.max(1, Math.round(performance.now() - t0));
        latencyLabel.textContent = ms + ' ms';
        setTimeout(() => liveDot.classList.remove('busy'), 120);

        let data = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok) {
          lastResults = [];
          const errMsg = (data && data.error) ? data.error : ('Server vrátil HTTP ' + res.status);
          renderError(res.status, errMsg);
          updateApiPreview(names[selectedIndex]);
          casesBody.innerHTML = '';
          selectedMetaLabel.textContent = 'HTTP ' + res.status;
          return;
        }

        apiKeyInput.classList.remove('needs-key');
        lastResults = (data && data.results) ? data.results : [];
        outputList.innerHTML = '';
        lastResults.forEach((item, idx) => {
          const li = document.createElement('li');
          li.className = 'output-row' + (idx === selectedIndex ? ' selected' : '');
          li.style.animationDelay = (idx * 26) + 'ms';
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
          const copyOne = document.createElement('button');
          copyOne.type = 'button';
          copyOne.className = 'row-copy-btn';
          copyOne.textContent = 'Kopírovat';
          copyOne.addEventListener('click', (e) => {
            e.stopPropagation();
            copyText(item.output, 'Zkopírováno: ' + item.output);
          });
          const gTag = document.createElement('span');
          gTag.className = 'gender-tag';
          gTag.textContent = item.gender;
          const sq = document.createElement('span');
          sq.className = 'status-sq ' + (item.source === 'neutral' ? 'st-warn' : 'st-ok');
          const txt = document.createElement('span');
          txt.textContent = (item.source === 'neutral' ? 'neutrální' : item.source) + ' · ' + Math.round(item.confidence * 100) + ' %';
          meta.append(copyOne, gTag, sq, txt);

          li.append(left, meta);
          outputList.appendChild(li);
        });

        loadAllCases(names[selectedIndex]);
      } catch (err) {
        setTimeout(() => liveDot.classList.remove('busy'), 120);
        lastResults = [];
        renderError(0, err instanceof Error ? err.message : 'Nepodařilo se spojit se serverem.');
      }
    }

    function schedule() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runDecline, 120);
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
