/** Fonts, colour tokens and base elements shared by the playground and the review page (DESIGN.md). */
export const THEME_CSS = String.raw`
    @font-face { font-family: 'Titan One'; src: url('fonts/titan-one-latin.woff2') format('woff2'); font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122; }
    @font-face { font-family: 'Titan One'; src: url('fonts/titan-one-latin-ext.woff2') format('woff2'); font-display: swap; unicode-range: U+0100-02BA, U+1E00-1E9F, U+1EF2-1EFF; }
    @font-face { font-family: 'DM Sans'; src: url('fonts/dm-sans-latin.woff2') format('woff2'); font-weight: 100 1000; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212; }
    @font-face { font-family: 'DM Sans'; src: url('fonts/dm-sans-latin-ext.woff2') format('woff2'); font-weight: 100 1000; font-display: swap; unicode-range: U+0100-02BA, U+1E00-1E9F, U+1EF2-1EFF; }

    :root {
      color-scheme: light;
      /* One colour per grammatical case, the same in both themes */
      --c1: #FFD84D; --c2: #7FD1FF; --c3: #86E3A1; --c4: #FFA6CF; --c5: #FF7A5C; --c6: #C3AEFF; --c7: #4FD9C8;
      --plum: #1B0F3B;
      --bg: #FFFFFF;
      --surface: #F4F1FB;
      --ink: var(--plum);
      --muted: #645A80;
      --line: #DCD5EC;
      --control: #8A7FA8;
      --ok: #117A48; --warn: #9A5B00; --danger: #C22A2A;
      --display: 'Titan One', 'DM Sans', sans-serif;
      --text: 'DM Sans', system-ui, sans-serif;
      --gutter: clamp(16px, 4vw, 56px);
    }
    .dark {
      color-scheme: dark;
      --bg: #140A2E;
      --surface: #22163F;
      --ink: #FFFFFF;
      --muted: #B4A9D2;
      --line: #3A2C5E;
      --control: #8172AB;
      --ok: #6FE0A2; --warn: #FFC861; --danger: #FF8F8F;
    }

    * { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--text); font-size: 17px; line-height: 1.55; -webkit-font-smoothing: antialiased; }
    a { color: inherit; text-underline-offset: 4px; text-decoration-thickness: 1.5px; }
    button, select, input, textarea { font: inherit; color: inherit; }
    button, select { cursor: pointer; }
    button:disabled { cursor: default; opacity: 0.5; }
    :focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
    [hidden] { display: none !important; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .wrap { max-width: 1440px; margin: 0 auto; padding-left: var(--gutter); padding-right: var(--gutter); }
    h1, h2, h3, p { margin: 0; }
    h2 { font-family: var(--display); font-weight: 400; font-size: clamp(36px, 6vw, 84px); line-height: 1; letter-spacing: -0.01em; text-wrap: balance; }
    h3 { font-size: 20px; font-weight: 700; line-height: 1.3; }

    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border: 2px solid var(--ink); border-radius: 99px; background: transparent; color: var(--ink); font-size: 16px; font-weight: 600; text-decoration: none; transition: background-color 140ms ease-out, color 140ms ease-out; }
    .btn:hover:not(:disabled), .btn.primary { background: var(--ink); color: var(--bg); }
    .btn.primary:hover:not(:disabled) { background: transparent; color: var(--ink); }
    .btn.quiet { border-color: transparent; padding: 0 12px; }
    .btn.quiet:hover { border-color: var(--ink); background: transparent; color: var(--ink); }
    .field { display: grid; gap: 4px; font-size: 14px; font-weight: 600; color: var(--muted); min-width: 0; }
    .field select, .field input { width: 100%; min-width: 0; height: 44px; padding: 0 12px; border: 2px solid var(--control); border-radius: 12px; background: var(--bg); color: var(--ink); font-size: 16px; font-weight: 500; }
    .field input::placeholder { color: var(--muted); opacity: 1; font-weight: 400; }
    .note { color: var(--muted); font-size: 15px; }
    .problem { padding: 16px 20px; border: 2px solid var(--danger); border-radius: 16px; }
    .problem strong { color: var(--danger); }

    .toast { position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 24px); max-width: calc(100vw - 32px); z-index: 50; border-radius: 99px; padding: 12px 24px; background: var(--ink); color: var(--bg); font-weight: 600; opacity: 0; pointer-events: none; transition: opacity 160ms ease-out, transform 160ms ease-out; }
    .toast.show { opacity: 1; transform: translate(-50%, 0); }
`;

/** Applied before first paint so a saved theme does not flash. */
export const THEME_JS = String.raw`
    const root = document.documentElement;
    const themeBtn = document.getElementById('themeToggle');
    function readTheme() {
      try { return localStorage.getItem('padomat-theme'); } catch { return null; }
    }
    function applyTheme(dark) {
      root.classList.toggle('dark', dark);
      themeBtn.textContent = dark ? 'Světlý režim' : 'Tmavý režim';
    }
    const savedTheme = readTheme();
    applyTheme(savedTheme ? savedTheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
    themeBtn.addEventListener('click', () => {
      const next = !root.classList.contains('dark');
      try { localStorage.setItem('padomat-theme', next ? 'dark' : 'light'); } catch { /* private mode */ }
      applyTheme(next);
    });

    const toastEl = document.getElementById('toast');
    let toastTimer = null;
    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
    }
`;
