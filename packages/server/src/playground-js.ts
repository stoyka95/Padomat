/** Playground behaviour: shared case state, live hero, list of names, CSV and API samples. */
export const PLAYGROUND_JS = String.raw`
    const PRESETS = {
      mix: 'Tomáš Dvořák\nJana Nováková\nIng. Pavel Beneš\nMykola Kovalenko\nBeta Trade, s.r.o.',
      cz: 'Petr Svoboda\nZdeněk Kučera\nMarek Novotný\nKateřina Procházková\nEva Veselá',
      intl: 'Mykola Kovalenko\nOlena Melnyk\nJohn Moore\nKarl Hoffmann\nMarco Rossi\nElena Garcia',
      titles: 'Ing. Pavel Beneš\nMUDr. Jana Nováková\nprof. Petr Svoboda\nMgr. Eva Králová\nPavel Beneš, MBA',
      companies: 'Beta Trade, s.r.o.\nAlfa Invest a.s.\nAlex Novák\nNikola Dvořáková\ninfo@example.com'
    };
    const QUESTIONS = { 1: 'kdo? co?', 2: 'bez koho? čeho?', 3: 'komu? čemu?', 4: 'vidím koho? co?', 5: 'oslovujeme', 6: 'o kom? o čem?', 7: 's kým? čím?' };
    const GENDER_LABELS = { m: 'muž', f: 'žena', fm: 'rod nejistý' };
    const SOURCE_LABELS = { store: 'ze slovníku', rules: 'podle pravidel', llm: 'z jazykového modelu', neutral: 'nejisté, proto neutrálně' };
    const $ = (id) => document.getElementById(id);

    const namesInput = $('namesInput');
    const optGreeting = $('optGreeting');
    const optTitle = $('optTitle');
    const optGender = $('optGender');
    const optFirst = $('optFirst');
    const optLast = $('optLast');
    const apiKeyInput = $('apiKeyInput');
    const outputList = $('outputList');
    const formsList = $('formsList');
    const formsTitle = $('formsTitle');
    const apiCode = $('apiCodePreview');

    let currentCase = 1;
    let selectedIndex = 0;
    let lastResults = [];
    let apiTab = 'sheets';
    let samples = {};
    let debounceTimer = null;

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label || 'Zkopírováno');
      } catch {
        showToast('Kopírování se nepovedlo. Označte text ručně.');
      }
    }

    try { apiKeyInput.value = sessionStorage.getItem('padomat-api-key') || ''; } catch { /* private mode */ }

    // Without a key the public playground uses the key-less endpoint (rules and dictionary, no LLM)
    const usesPublicEndpoint = () => PUBLIC_PLAYGROUND && !apiKeyInput.value.trim();
    async function requestDecline(body, signal) {
      const headers = { 'content-type': 'application/json' };
      const key = apiKeyInput.value.trim();
      if (key) headers.authorization = 'Bearer ' + key;
      const res = await fetch(usesPublicEndpoint() ? 'playground/decline' : 'v1/decline', {
        method: 'POST', headers, body: JSON.stringify(body), signal
      });
      const data = await res.json().catch(() => null);
      return { res, data };
    }

    function getOptions() {
      return { use_greeting: optGreeting.value, use_first: optFirst.checked, use_last: optLast.checked, use_title: optTitle.value };
    }
    const plural = (n, one, few, many) => n.toLocaleString('cs-CZ') + '\u00a0' + (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

    /* ---- Hero ---- */
    let heroForms = { 1: 'Tomáš Dvořák', 2: 'Tomáše Dvořáka', 3: 'Tomášovi Dvořákovi', 4: 'Tomáše Dvořáka', 5: 'Tomáši Dvořáku', 6: 'Tomášovi Dvořákovi', 7: 'Tomášem Dvořákem' };
    const heroInput = $('heroName');
    const heroNote = $('heroNote');
    let heroTimer = null;
    let heroAbort = null;

    // The name falls only once the person has stopped typing, never between two keystrokes
    const TYPING_PAUSE_MS = 1100;
    const heroName = () => heroInput.value.trim().replace(/\s+/g, ' ');
    let heroShown = '';

    async function declineHero() {
      clearTimeout(heroTimer);
      const name = heroName();
      if (heroAbort) heroAbort.abort();
      if (!name || name === heroShown) return;
      const abort = heroAbort = new AbortController();
      try {
        const { res, data } = await requestDecline({
          names: [{ name }], case: 5, all_cases: true,
          options: { use_first: true, use_greeting: 'no', use_title: 'no' }
        }, abort.signal);
        if (abort.signal.aborted) return;
        const item = res.ok && data && data.results && data.results[0];
        if (!item) {
          heroNote.textContent = res.status === 401 ? 'Tenhle server chce klíč. Vyplňte ho níž u seznamu jmen.' : (data && data.error) || 'Server neodpověděl správně. Zkuste to znovu.';
          return;
        }
        const plain = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((c) => [c, name]));
        if (item.type === 'company') {
          heroForms = plain;
          heroNote.textContent = 'To je firma. Neskloňuje se, v\u00a0oslovení bude „Vážení“.';
        } else if (item.source === 'neutral') {
          heroForms = plain;
          heroNote.textContent = 'Tady si Pádomat není jistý. Tvar si nevymyslí a\u00a0osloví „Dobrý den“.';
        } else {
          heroForms = item.cases;
          heroNote.textContent = GENDER_LABELS[item.gender] + ', ' + SOURCE_LABELS[item.source] + ', jistota ' + Math.round(item.confidence * 100) + '\u00a0%';
        }
        heroShown = name;
        showForm(heroForms, currentCase, currentCase);
      } catch (err) {
        if (err.name !== 'AbortError') heroNote.textContent = 'Server neodpovídá. Zkontrolujte připojení.';
      }
    }
    heroInput.addEventListener('input', () => {
      clearTimeout(heroTimer);
      // An answer to the unfinished name must not start the animation either
      if (heroAbort) heroAbort.abort();
      if (heroName() !== heroShown) heroNote.textContent = '';
      heroTimer = setTimeout(declineHero, TYPING_PAUSE_MS);
    });
    heroInput.addEventListener('focus', () => holdStage(true));
    heroInput.addEventListener('blur', () => { holdStage(false); declineHero(); });
    $('heroForm').addEventListener('submit', (e) => {
      e.preventDefault();
      // Enter first shows the name just typed, only then it goes through the cases
      if (heroName() && heroName() !== heroShown) { declineHero(); return; }
      if (currentCase === 7) setCase(1, null);
      else setCase(currentCase + 1, null);
    });

    function setCase(next, origin) {
      const prev = currentCase;
      currentCase = next;
      document.querySelectorAll('.case-btn').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.case) === next)));
      floodTo(next, origin);
      showForm(heroForms, next, prev);
      if (prev !== next) runList();
    }
    let touched = false;
    document.querySelectorAll('.case-btn').forEach((btn) => {
      btn.addEventListener('click', () => { touched = true; setCase(Number(btn.dataset.case), btn); });
    });
    heroInput.addEventListener('focus', () => { touched = true; });

    /* ---- List of names ---- */
    function problem(title, message, hint) {
      const box = document.createElement('div');
      box.className = 'problem';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const text = document.createElement('p');
      text.textContent = message;
      box.append(strong, text);
      if (hint) {
        const p = document.createElement('p');
        p.className = 'problem-hint';
        p.textContent = hint;
        box.append(p);
      }
      return box;
    }

    function renderError(status, message) {
      const li = document.createElement('li');
      const hint = status !== 401 ? '' : PUBLIC_PLAYGROUND
        ? 'Smažte klíč z\u00a0pole a\u00a0hřiště poběží bez něj, jen se slovníkem a\u00a0pravidly.'
        : 'Server běží s\u00a0AUTH_MODE=static-key. Do pole Klíč zadejte hodnotu PADOMAT_API_KEY.';
      li.append(problem(status ? 'Server požadavek odmítl (' + status + ')' : 'Server neodpovídá', message, hint));
      outputList.replaceChildren(li);
    }

    function clearForms() {
      formsKey = '';
      formsList.replaceChildren();
      formsTitle.hidden = true;
    }

    let formsKey = '';
    let formsAbort = null;
    async function loadForms(name) {
      updateSamples(name);
      const gender = optGender.value || null;
      const key = JSON.stringify([name, gender, apiKeyInput.value]);
      if (key === formsKey) return;
      formsKey = key;
      if (formsAbort) formsAbort.abort();
      formsAbort = new AbortController();
      try {
        const { res, data } = await requestDecline({
          names: [{ name, gender }], case: 5, all_cases: true,
          options: { use_first: true, use_greeting: 'no', use_title: 'no' }
        }, formsAbort.signal);
        if (formsKey !== key) return;
        const item = res.ok && data && data.results && data.results[0];
        if (!item) { clearForms(); return; }
        formsTitle.hidden = false;
        formsTitle.textContent = item.type === 'company' ? name + ' je firma, skloňuje se jen oslovení'
          : item.source === 'neutral' ? name + ': nejisté jméno, proto neutrální oslovení'
          : name + ' ve všech pádech';
        const cases = item.type === 'company' || item.source === 'neutral' ? [5] : [1, 2, 3, 4, 5, 6, 7];
        formsList.replaceChildren(...cases.map((c) => {
          const li = document.createElement('li');
          li.dataset.c = c;
          const label = document.createElement('span');
          label.textContent = c + '. pád, ' + QUESTIONS[c];
          const form = document.createElement('strong');
          form.textContent = item.cases[c];
          li.append(label, form);
          return li;
        }));
      } catch (err) {
        if (err.name !== 'AbortError' && formsKey === key) clearForms();
      }
    }

    function markSelected() {
      outputList.querySelectorAll('.output-pick').forEach((el, i) => el.setAttribute('aria-pressed', String(i === selectedIndex)));
    }

    function renderRow(item, idx) {
      const li = document.createElement('li');
      li.className = 'output-row';
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'output-pick';
      pick.title = 'Ukázat všech sedm pádů';
      const out = document.createElement('span');
      out.className = 'output-text';
      out.textContent = item.output;
      const meta = document.createElement('span');
      meta.className = 'output-meta';
      meta.textContent = item.input + ', ' + (item.type === 'company' ? 'firma' : GENDER_LABELS[item.gender]) + ', ' + SOURCE_LABELS[item.source];
      if (item.needs_review && item.source !== 'neutral') {
        const flag = document.createElement('span');
        flag.className = 'flag';
        flag.textContent = ', zkontrolujte (' + Math.round(item.confidence * 100) + '\u00a0%)';
        meta.append(flag);
      }
      pick.append(out, meta);
      pick.addEventListener('click', () => {
        selectedIndex = idx;
        markSelected();
        loadForms(item.input);
      });
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn quiet';
      copy.textContent = 'Kopírovat';
      copy.setAttribute('aria-label', 'Kopírovat ' + item.output);
      copy.addEventListener('click', () => copyText(item.output, 'Zkopírováno: ' + item.output));
      li.append(pick, copy);
      return li;
    }

    let listAbort = null;
    async function runList() {
      clearTimeout(debounceTimer);
      // Only the newest request may render, otherwise a slow older answer overwrites it
      if (listAbort) listAbort.abort();
      const abort = listAbort = new AbortController();
      const names = namesInput.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      $('countLabel').textContent = plural(names.length, 'jméno', 'jména', 'jmen');
      if (names.length === 0) {
        lastResults = [];
        const li = document.createElement('li');
        li.className = 'note';
        li.textContent = 'Napište vlevo aspoň jedno jméno, nebo nahrajte CSV.';
        outputList.replaceChildren(li);
        clearForms();
        updateSamples('');
        return;
      }
      if (selectedIndex >= names.length) selectedIndex = 0;
      try {
        const gender = optGender.value || null;
        const { res, data } = await requestDecline({ names: names.map((name) => ({ name, gender })), case: currentCase, options: getOptions() }, abort.signal);
        if (abort.signal.aborted) return;
        if (!res.ok || !data || !data.results) {
          lastResults = [];
          renderError(res.status, (data && data.error) || 'Odpověď nešlo přečíst. Zkuste to znovu.');
          clearForms();
          updateSamples(names[selectedIndex]);
          return;
        }
        lastResults = data.results;
        outputList.replaceChildren(...lastResults.map(renderRow));
        markSelected();
        loadForms(names[selectedIndex]);
      } catch {
        if (abort.signal.aborted) return;
        lastResults = [];
        clearForms();
        renderError(0, 'Zkontrolujte připojení a\u00a0zkuste to znovu.');
      }
    }
    function schedule() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runList, 250);
    }
    namesInput.addEventListener('input', schedule);
    apiKeyInput.addEventListener('input', () => {
      try { sessionStorage.setItem('padomat-api-key', apiKeyInput.value); } catch { /* private mode */ }
      schedule();
    });
    [optGreeting, optTitle, optGender, optFirst, optLast].forEach((el) => el.addEventListener('change', runList));
    document.querySelectorAll('[data-preset]').forEach((btn) => btn.addEventListener('click', () => {
      namesInput.value = PRESETS[btn.dataset.preset];
      selectedIndex = 0;
      runList();
    }));
    $('copyAllBtn').addEventListener('click', () => {
      if (lastResults.length) copyText(lastResults.map((r) => r.output).join('\n'), 'Zkopírováno ' + plural(lastResults.length, 'oslovení', 'oslovení', 'oslovení'));
    });

    /* ---- CSV ---- */
    const csvBox = $('csvBox');
    const csvFile = $('csvFile');
    const csvFirst = $('csvFirst');
    const csvLast = $('csvLast');
    const csvRun = $('csvRun');
    const csvStatus = $('csvStatus');
    const csvProgress = $('csvProgress');
    let table = null;
    let csvAbort = null;

    async function openCsv(file) {
      if (!file) return;
      csvBox.hidden = false;
      csvProgress.hidden = true;
      csvRun.disabled = true;
      table = null;
      $('csvName').textContent = file.name;
      if (file.size > 20e6 || /\.(xlsx?|ods|numbers)$/i.test(file.name)) {
        csvStatus.textContent = file.size > 20e6 ? 'Soubor je větší než 20\u00a0MB. Rozdělte ho na menší.' : 'Tohle je sešit, ne CSV. V\u00a0Excelu zvolte Uložit jako a\u00a0typ CSV UTF-8.';
        return;
      }
      const parsed = parseCsv(decodeCsv(await file.arrayBuffer()));
      const guess = guessColumns(parsed.rows);
      const body = guess.header ? parsed.rows.slice(1) : parsed.rows;
      if (body.length === 0) {
        csvStatus.textContent = 'V\u00a0souboru není žádný řádek se jménem.';
        return;
      }
      const width = Math.max(...parsed.rows.map((r) => r.length));
      const labels = Array.from({ length: width }, (_, i) => (guess.header && parsed.rows[0][i]) || (i + 1) + '. sloupec (' + ((body[0][i] || '').slice(0, 24) || 'prázdný') + ')');
      const option = (value, text) => new Option(text, value);
      csvFirst.replaceChildren(...labels.map((l, i) => option(i, l)));
      csvLast.replaceChildren(option(-1, 'není, jméno je celé v\u00a0jednom'), ...labels.map((l, i) => option(i, l)));
      csvFirst.value = guess.first;
      csvLast.value = guess.last;
      table = { ...parsed, header: guess.header, body, labels, file: file.name };
      csvRun.disabled = false;
      csvStatus.textContent = plural(body.length, 'řádek', 'řádky', 'řádků') + '. Zkontrolujte sloupce a\u00a0spusťte doplnění.';
    }

    const wait = (ms, signal) => new Promise((resolve, reject) => {
      const t = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('', 'AbortError')); }, { once: true });
    });

    async function declineAll(names, signal, onProgress) {
      const found = new Map();
      const size = usesPublicEndpoint() ? 20 : 200;
      const maxLength = usesPublicEndpoint() ? 100 : 200;
      const unique = [...new Set(names)].filter((n) => n && n.length <= maxLength);
      for (let i = 0; i < unique.length;) {
        const chunk = unique.slice(i, i + size);
        const { res, data } = await requestDecline({ names: chunk.map((name) => ({ name })), case: 5, options: getOptions() }, signal);
        if (res.status === 429) {
          onProgress(i / unique.length, 'Server teď přibrzdil, za chvíli pokračuji…');
          await wait((Number(res.headers.get('retry-after')) || 15) * 1000, signal);
          continue;
        }
        if (!res.ok || !data || !data.results) throw new Error((data && data.error) || 'Server vrátil chybu ' + res.status + '.');
        data.results.forEach((r, k) => found.set(chunk[k], r));
        i += chunk.length;
        onProgress(i / unique.length, 'Hotovo ' + i.toLocaleString('cs-CZ') + '\u00a0z\u00a0' + plural(unique.length, 'jména', 'jmen', 'jmen'));
      }
      return found;
    }

    csvRun.addEventListener('click', async () => {
      if (csvAbort) { csvAbort.abort(); return; }
      if (!table) return;
      const abort = csvAbort = new AbortController();
      csvRun.textContent = 'Zastavit';
      csvProgress.hidden = false;
      csvProgress.value = 0;
      const first = Number(csvFirst.value);
      const last = Number(csvLast.value);
      const nameOf = (r) => [r[first], last >= 0 && last !== first ? r[last] : ''].map((v) => (v || '').trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
      try {
        const names = table.body.map(nameOf);
        const found = await declineAll(names, abort.signal, (part, text) => {
          csvProgress.value = part;
          csvStatus.textContent = text;
        });
        // A cell starting with =, +, - or @ would run as a formula in a spreadsheet
        const safe = (v) => (/^[=+\-@]/.test(v) ? "'" + v : v);
        const width = table.labels.length;
        const pad = (r) => Array.from({ length: width }, (_, i) => r[i] || '');
        let check = 0;
        const rows = table.body.map((r, i) => {
          const item = found.get(names[i]);
          const unsure = !item || item.needs_review || item.source === 'neutral';
          if (unsure) check++;
          return [...pad(r), item ? safe(item.output) : '', item && item.type !== 'company' ? GENDER_LABELS[item.gender] : item ? 'firma' : '', unsure ? 'ano' : 'ne'];
        });
        const head = [...(table.header ? pad(table.rows[0]) : table.labels.map((_, i) => 'sloupec ' + (i + 1))), 'oslovení', 'rod', 'ke kontrole'];
        const url = URL.createObjectURL(new Blob([toCsv([head, ...rows], table.delimiter)], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = table.file.replace(/\.[^.]*$/, '') + '-osloveni.csv';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        csvStatus.textContent = 'Staženo: ' + a.download + '. ' + (check ? plural(check, 'řádek je označený', 'řádky jsou označené', 'řádků je označených') + ' ke kontrole.' : 'Ke kontrole není nic.');
      } catch (err) {
        csvStatus.textContent = err.name === 'AbortError' ? 'Zastaveno. Nic se nestáhlo.' : err.message === 'Failed to fetch' ? 'Spojení se přerušilo. Spusťte doplnění znovu.' : err.message;
        csvProgress.hidden = true;
      }
      csvAbort = null;
      csvRun.textContent = 'Doplnit a\u00a0stáhnout';
    });
    $('csvBtn').addEventListener('click', () => csvFile.click());
    csvFile.addEventListener('change', () => { openCsv(csvFile.files[0]); csvFile.value = ''; });
    $('csvClose').addEventListener('click', () => { if (csvAbort) csvAbort.abort(); csvBox.hidden = true; table = null; });
    namesInput.addEventListener('dragover', (e) => { e.preventDefault(); namesInput.classList.add('over'); });
    namesInput.addEventListener('dragleave', () => namesInput.classList.remove('over'));
    namesInput.addEventListener('drop', (e) => {
      namesInput.classList.remove('over');
      if (e.dataTransfer.files.length) { e.preventDefault(); openCsv(e.dataTransfer.files[0]); }
    });

    /* ---- API samples ---- */
    const TAB_NOTES = {
      sheets: 'V\u00a0tabulce otevřete Rozšíření, Apps Script, vložte kód a\u00a0v\u00a0nastavení projektu přidejte vlastnost skriptu PADOMAT_KLIC. Pak stačí do buňky napsat =OSLOVENI(A2:A100).',
      make: 'Přidejte modul HTTP, Make a\u00a0request, a\u00a0zapněte Parse response. Oslovení najdete v\u00a0data.results[1].output.',
      zapier: 'Přidejte akci Webhooks by Zapier, Custom Request. Oslovení vrátí pole results output.',
      get: 'Jednoduché volání přes adresu, kompatibilní se zavedeným rozhraním. Klíč je v\u00a0adrese, proto ho nepoužívejte ve veřejném odkazu.',
      json: 'Tělo požadavku POST /v1/decline. Nastavení odpovídá tomu, co máte zvolené v\u00a0seznamu nahoře.',
      curl: 'Stejný požadavek z\u00a0terminálu v\u00a0Linuxu a\u00a0na Macu.',
      ps: 'Stejný požadavek z\u00a0PowerShellu ve Windows.'
    };

    function updateSamples(name) {
      const origin = location.origin + location.pathname.replace(/\/$/, '');
      const sample = name || 'Tomáš Dvořák';
      const gender = optGender.value || null;
      const params = new URLSearchParams({ pad: String(currentCase), format: 'json', jmeno: sample, klic: 'VAS_KLIC' });
      if (gender) params.set('pohlavi', gender === 'f' ? '1' : '2');
      if (optFirst.checked) params.set('pouzit-krestni', 'ano');
      if (!optLast.checked) params.set('pouzit-prijmeni', 'ne');
      if (optGreeting.value !== 'yes') params.set('pouzit-osloveni', optGreeting.value === 'no' ? 'ne' : 's-titulem');
      if (optTitle.value !== 'standalone') params.set('pouzit-titul', { yes: 'ano', no: 'ne', abbr: 'zkratka' }[optTitle.value]);
      const payload = { names: [{ name: sample, gender }], case: currentCase, options: getOptions() };
      const compact = JSON.stringify(payload);
      const url = origin + '/v1/decline';
      const tick = String.fromCharCode(96);
      const steps = (field) => 'URL: ' + url + '\nMetoda: POST\nHlavička Authorization: Bearer VAS_KLIC\nHlavička Content-Type: application/json\n\nTělo:\n{"names":[{"name":"' + field + '"}],"case":5}';
      samples = {
        sheets: [
          'function OSLOVENI(jmena) {',
          '  const bunky = (Array.isArray(jmena) ? jmena.map((r) => r[0]) : [jmena]).map((b) => String(b).trim());',
          '  const vyplnene = bunky.filter(Boolean);',
          "  if (!vyplnene.length) return '';",
          "  const klic = PropertiesService.getScriptProperties().getProperty('PADOMAT_KLIC');",
          "  const odpoved = UrlFetchApp.fetch('" + url + "', {",
          "    method: 'post',",
          "    contentType: 'application/json',",
          "    headers: { Authorization: 'Bearer ' + klic },",
          '    payload: JSON.stringify({ names: vyplnene.map((name) => ({ name })), case: 5 }),',
          '  });',
          '  const vysledky = JSON.parse(odpoved.getContentText()).results;',
          '  let i = 0;',
          "  return bunky.map((b) => [b ? vysledky[i++].output : '']);",
          '}'
        ].join('\n'),
        make: steps('{{1.jmeno}}'),
        zapier: steps('sem vložte pole se jménem'),
        get: origin + '/api?' + params.toString(),
        json: JSON.stringify(payload, null, 2),
        curl: 'curl -s -X POST "' + url + '" \\\n  -H "Authorization: Bearer VAS_KLIC" \\\n  -H "content-type: application/json" \\\n  -d \'' + compact.replace(/'/g, "'\\''") + "'",
        ps: 'Invoke-RestMethod -Method Post -Uri "' + url + '" ' + tick + '\n  -Headers @{ Authorization = "Bearer VAS_KLIC" } ' + tick + '\n  -ContentType "application/json; charset=utf-8" ' + tick + "\n  -Body '" + compact.replace(/'/g, "''") + "' | ConvertTo-Json -Depth 4"
      };
      showSample();
    }
    function showSample() {
      $('apiNote').textContent = TAB_NOTES[apiTab];
      apiCode.textContent = samples[apiTab];
      document.querySelectorAll('.api-tab').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.apiTab === apiTab)));
    }
    document.querySelectorAll('.api-tab').forEach((t) => t.addEventListener('click', () => { apiTab = t.dataset.apiTab; showSample(); }));
    $('copyApiBtn').addEventListener('click', () => copyText(samples[apiTab]));

    /* ---- Names drop into the step that caught them, once ---- */
    const caught = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      caught.unobserve(entry.target);
      if (calm.matches) return;
      [...entry.target.children].forEach((el, i) => el.animate(
        [
          { transform: 'translateY(-60vh) rotate(' + (i % 2 ? 40 : -40) + 'deg)', opacity: 0, easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: 'translateY(0) scale(1.08, .86)', opacity: 1, offset: 0.65, easing: 'ease-out' },
          { transform: 'translateY(-14%)', offset: 0.82, easing: 'ease-in' },
          { transform: 'none' }
        ],
        { duration: 700, delay: 120 + i * 110, fill: 'backwards' }
      ));
    }), { rootMargin: '0px 0px -25% 0px' });
    document.querySelectorAll('.caught').forEach((el) => caught.observe(el));

    /* ---- Start: the name stands in the nominative, then its ending falls once ---- */
    updateSamples('');
    document.fonts.load('100px "Titan One"', 'Dvořáku').catch(() => {}).then(() => {
      sizeCanvas();
      showForm(heroForms, 1, 1);
      seedPile();
      if (calm.matches) { setCase(5, null); return; }
      runList();
      setTimeout(() => { if (!touched) setCase(5, null); }, 1500);
    });
`;
