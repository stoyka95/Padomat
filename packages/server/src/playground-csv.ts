/**
 * CSV helpers of the playground, run in the browser: the file itself never leaves the device,
 * only the names are sent for declension. Kept as a separate string so tests can evaluate it.
 */
export const CSV_JS = String.raw`
    /** Czech Excel saves CSV in windows-1250, everything else in UTF-8. */
    function decodeCsv(buffer) {
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      } catch {
        return new TextDecoder('windows-1250').decode(buffer);
      }
    }

    function detectDelimiter(text) {
      const counts = { ';': 0, ',': 0, '\t': 0 };
      let quoted = false;
      for (const ch of text) {
        if (ch === '"') quoted = !quoted;
        else if (!quoted && ch === '\n') break;
        else if (!quoted && ch in counts) counts[ch] += 1;
      }
      return Object.keys(counts).reduce((best, d) => (counts[d] > counts[best] ? d : best), ';');
    }

    function parseCsv(text) {
      const src = text.replace(/^\uFEFF/, '');
      const delimiter = detectDelimiter(src);
      const rows = [];
      let row = [];
      let cell = '';
      let quoted = false;
      const endRow = () => {
        row.push(cell);
        if (row.some((v) => v.trim() !== '')) rows.push(row);
        row = [];
        cell = '';
      };
      for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (quoted) {
          if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') quoted = false;
          else cell += ch;
        } else if (ch === '"' && cell === '') quoted = true;
        else if (ch === delimiter) { row.push(cell); cell = ''; }
        else if (ch === '\n') endRow();
        else if (ch !== '\r') cell += ch;
      }
      if (cell !== '' || row.length > 0) endRow();
      return { rows, delimiter };
    }

    function toCsv(rows, delimiter) {
      const quote = (v) => (/["\r\n]/.test(v) || v.includes(delimiter) ? '"' + v.replace(/"/g, '""') + '"' : v);
      // The BOM makes Excel read the file as UTF-8
      return '\uFEFF' + rows.map((r) => r.map((v) => quote(String(v))).join(delimiter)).join('\r\n') + '\r\n';
    }

    /** Guesses which columns hold the name. A single column of names has no header. */
    function guessColumns(rows) {
      const plain = (rows[0] || []).map((h) => h.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim());
      const last = plain.findIndex((h) => /^(prijmeni|surname|last[ _-]?name|lastname)$/.test(h));
      let first = plain.findIndex((h) => /^(cele jmeno|jmeno a prijmeni|full[ _-]?name|kontakt|contact)$/.test(h));
      const whole = first >= 0;
      if (!whole) first = plain.findIndex((h) => /^(krestni( jmeno)?|jmeno|first[ _-]?name|firstname|name|klient|zakaznik)$/.test(h));
      if (first < 0 && last < 0) return { header: false, first: 0, last: -1 };
      if (first < 0) return { header: true, first: last, last: -1 };
      return { header: true, first, last: whole ? -1 : last };
    }
`;
