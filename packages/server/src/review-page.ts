import { THEME_CSS, THEME_JS } from './web-theme.js';

const REVIEW_CSS = String.raw`
    .top { display: flex; align-items: center; gap: 16px; padding-top: 20px; padding-bottom: 20px; }
    .logo { margin-right: auto; font-family: var(--display); font-size: 28px; line-height: 44px; text-decoration: none; }
    .logo i { display: inline-block; font-style: normal; transform: translate(2px, 1px) rotate(15deg); }
    main { padding-top: 32px; padding-bottom: 96px; }
    .intro { max-width: 60ch; margin: 20px 0 32px; }
    .key { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; margin-bottom: 32px; }
    .key .field { flex: 0 1 360px; }
    .items { display: grid; gap: 24px; margin: 24px 0 0; padding: 0; list-style: none; }
    .item { padding: clamp(16px, 2.4vw, 32px); border-radius: 28px; background: var(--surface); }
    .item-name { font-family: var(--display); font-weight: 400; font-size: clamp(28px, 3.4vw, 48px); line-height: 1.1; overflow-wrap: anywhere; }
    .inputs { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; margin: 20px 0; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
`;

const REVIEW_JS = String.raw`
    const $ = (id) => document.getElementById(id);
    const LABELS = { 1: '1. kdo? co?', 2: '2. bez koho? čeho?', 3: '3. komu? čemu?', 4: '4. vidím koho? co?', 5: '5. oslovujeme', 6: '6. o kom? o čem?', 7: '7. s kým? čím?' };
    const KIND = { first: 'křestní jméno', last: 'příjmení' };
    const GENDER = { m: 'muž', f: 'žena', fm: 'rod nejistý' };
    const keyInput = $('apiKeyInput');
    const list = $('items');
    const state = $('state');
    try { keyInput.value = sessionStorage.getItem('padomat-api-key') || ''; } catch { /* private mode */ }

    function headers() {
      const h = { 'content-type': 'application/json' };
      if (keyInput.value.trim()) h.authorization = 'Bearer ' + keyInput.value.trim();
      return h;
    }

    async function decide(item, li, status) {
      const inputs = [...li.querySelectorAll('input')];
      const forms = Object.fromEntries(inputs.map((i) => [i.dataset.c, i.value.trim()]));
      const buttons = li.querySelectorAll('button');
      buttons.forEach((b) => { b.disabled = true; });
      const body = status === 'verified' ? { status, forms } : { status };
      const res = await fetch('v1/review/' + encodeURIComponent(item.id), { method: 'POST', headers: headers(), body: JSON.stringify(body) }).catch(() => null);
      if (res && res.ok) {
        const next = li.nextElementSibling || li.previousElementSibling;
        li.remove();
        showToast(status === 'verified' ? 'Potvrzeno: ' + forms[1] : 'Zamítnuto: ' + item.token);
        if (next) next.querySelector('button').focus();
        else load();
        return;
      }
      const data = res ? await res.json().catch(() => null) : null;
      showToast((data && data.error) || 'Neuložilo se. Zkontrolujte připojení a\u00a0zkuste to znovu.');
      buttons.forEach((b) => { b.disabled = false; });
    }

    function render(item) {
      const li = document.createElement('li');
      li.className = 'item';
      const name = document.createElement('h3');
      name.className = 'item-name';
      name.textContent = item.token;
      const meta = document.createElement('p');
      meta.className = 'note';
      meta.textContent = KIND[item.kind] + ', ' + GENDER[item.gender] + ', jistota ' + Math.round(item.confidence * 100) + '\u00a0%';
      const inputs = document.createElement('div');
      inputs.className = 'inputs';
      for (let c = 1; c <= 7; c++) {
        const label = document.createElement('label');
        label.className = 'field';
        label.textContent = LABELS[c];
        const input = document.createElement('input');
        input.value = item.forms[c];
        input.dataset.c = c;
        input.maxLength = 60;
        label.append(input);
        inputs.append(label);
      }
      const actions = document.createElement('div');
      actions.className = 'actions';
      const button = (text, cls, status) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = text;
        b.addEventListener('click', () => decide(item, li, status));
        return b;
      };
      actions.append(button('Potvrdit tvary', 'btn primary', 'verified'), button('Zamítnout', 'btn', 'rejected'));
      li.append(name, meta, inputs, actions);
      return li;
    }

    async function load() {
      state.textContent = 'Načítám…';
      const res = await fetch('v1/review', { headers: headers() }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      if (!res || !res.ok || !data) {
        list.replaceChildren();
        state.textContent = res && res.status === 401 ? 'Zadejte platný klíč k\u00a0API a\u00a0načtěte jména.' : 'Jména se nepodařilo načíst. Zkuste to znovu.';
        return;
      }
      list.replaceChildren(...data.items.map(render));
      state.textContent = data.items.length ? 'Opravte tvary, které nesedí, a\u00a0potvrďte. Zamítnuté jméno dostane neutrální oslovení.' : 'Všechno je zkontrolované. Nové nejisté jméno se tu objeví samo.';
    }
    $('keyForm').addEventListener('submit', (e) => {
      e.preventDefault();
      try { sessionStorage.setItem('padomat-api-key', keyInput.value); } catch { /* private mode */ }
      load();
    });
    load();
`;

/** Page for confirming or rejecting unconfirmed forms (TECH.md 4.5). */
export function renderReviewHtml(nonce: string): string {
  return `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>Kontrola nejistých jmen, Pádomat</title>
  <style nonce="${nonce}">${THEME_CSS}${REVIEW_CSS}  </style>
</head>
<body>
  <header class="wrap top">
    <a class="logo" href="./" aria-label="pádomat, úvod">pádoma<i>t</i></a>
    <button id="themeToggle" class="btn quiet" type="button">Tmavý režim</button>
  </header>
  <main class="wrap">
    <h1><span class="item-name">Kontrola nejistých jmen</span></h1>
    <p class="intro">Tvary, které navrhl jazykový model a&nbsp;nikdo je zatím nepotvrdil.</p>
    <form class="key" id="keyForm">
      <label class="field">Klíč k&nbsp;API <input id="apiKeyInput" type="password" autocomplete="off" /></label>
      <button class="btn primary" type="submit">Načíst jména</button>
    </form>
    <p id="state" role="status"></p>
    <ul id="items" class="items"></ul>
  </main>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  <script nonce="${nonce}">${THEME_JS}${REVIEW_JS}  </script>
</body>
</html>`;
}
