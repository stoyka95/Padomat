/** Hero of the playground: the giant name, the colour flood and the pile of fallen endings. */
export const STAGE_JS = String.raw`
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();
    const CASE_COLORS = [1, 2, 3, 4, 5, 6, 7].map((c) => cssVar('--c' + c));
    const PLUM = cssVar('--plum');

    const stage = document.getElementById('stage');
    const flood = document.getElementById('flood');
    const giant = document.getElementById('giant');
    const frame = document.getElementById('frame');
    const spoken = document.getElementById('spoken');
    const canvas = document.getElementById('pile');
    const ctx = canvas.getContext('2d');

    /* ---- Pile: every letter is a rolling circle, which is enough for a font this round ---- */
    // About three rows of letters, more would climb over the buttons
    const maxLetters = () => Math.round(Math.max(26, Math.min(64, box.w / 17)));
    const letters = [];
    const pointer = { x: -999, y: -999, vx: 0, vy: 0 };
    let box = { w: 0, h: 0 };
    let stageVisible = true;
    let ticking = false;
    let stillFrames = 0;

    const restSize = () => Math.max(40, Math.min(92, box.w * 0.06));

    function sizeCanvas() {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      box = { w: rect.width, h: rect.height };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake();
    }

    function dropLetter(ch, x, y, size, color) {
      if (calm.matches || !stageVisible) return;
      ctx.font = '100px "Titan One"';
      const m = ctx.measureText(ch);
      letters.push({
        ch, x, y, size, color,
        vx: (Math.random() - 0.4) * 14, vy: -2 - Math.random() * 3,
        angle: 0, spin: (Math.random() - 0.5) * 0.16,
        // Offset from the text origin to the middle of the drawn glyph, and its radius, per 1px of font size
        ox: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 200,
        oy: (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 200,
        k: Math.max(0.24, (m.actualBoundingBoxRight + m.actualBoundingBoxLeft + m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 420)
      });
      if (letters.length > maxLetters()) letters.shift();
      wake();
    }

    function step() {
      const rest = restSize();
      for (const l of letters) {
        l.size += (rest - l.size) * 0.07;
        l.r = l.size * l.k;
        l.vy += 0.55;
        l.vx *= 0.995;
        const dx = l.x - pointer.x;
        const dy = l.y - pointer.y;
        const reach = l.r + 34;
        const d = Math.hypot(dx, dy);
        if (d < reach && d > 0.01) {
          l.vx += (dx / d) * 1.6 + pointer.vx * 0.22;
          l.vy += (dy / d) * 1.6 + pointer.vy * 0.22 - 0.6;
        }
        l.vx = Math.max(-26, Math.min(26, l.vx));
        l.vy = Math.max(-26, Math.min(30, l.vy));
        l.x += l.vx;
        l.y += l.vy;
        l.angle += l.spin;
      }
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < letters.length; i++) {
          const a = letters[i];
          for (let j = i + 1; j < letters.length; j++) {
            const b = letters[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const min = a.r + b.r;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d >= min) continue;
            const nx = dx / d;
            const ny = dy / d;
            const push = (min - d) * 0.5;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
            const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (approach < 0) {
              const impulse = approach * 0.58;
              a.vx += nx * impulse; a.vy += ny * impulse;
              b.vx -= nx * impulse; b.vy -= ny * impulse;
              a.spin *= 0.9; b.spin *= 0.9;
            }
          }
          if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx) * 0.4; }
          if (a.x > box.w - a.r) { a.x = box.w - a.r; a.vx = -Math.abs(a.vx) * 0.4; }
          if (a.y > box.h - a.r) {
            a.y = box.h - a.r;
            a.vy = a.vy > 2 ? -a.vy * 0.34 : 0;
            a.vx *= 0.9;
            a.spin += (a.vx / a.r - a.spin) * 0.4;
          }
        }
      }
      pointer.vx *= 0.8;
      pointer.vy *= 0.8;
    }

    function draw() {
      ctx.clearRect(0, 0, box.w, box.h);
      ctx.lineJoin = 'round';
      for (const l of letters) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angle);
        ctx.font = l.size.toFixed(1) + 'px "Titan One"';
        const x = -l.ox * l.size;
        const y = l.oy * l.size;
        ctx.lineWidth = Math.max(5, l.size * 0.11);
        ctx.strokeStyle = PLUM;
        ctx.strokeText(l.ch, x, y);
        ctx.fillStyle = l.color;
        ctx.fillText(l.ch, x, y);
        ctx.restore();
      }
    }

    let lastTime = 0;
    function tick(now) {
      if (!stageVisible) { ticking = false; return; }
      // Fixed 60 Hz steps, so the fall is equally fast on 60 and 120 Hz displays
      let steps = Math.min(3, Math.round((now - lastTime) / 16.7));
      if (steps > 0) {
        lastTime = now;
        const before = letters.map((l) => [l.x, l.y]);
        while (steps-- > 0) step();
        draw();
        const moving = letters.some((l, i) => Math.hypot(l.x - before[i][0], l.y - before[i][1]) > 0.35);
        stillFrames = moving ? 0 : stillFrames + 1;
      }
      if (stillFrames > 30) { ticking = false; return; }
      requestAnimationFrame(tick);
    }

    function wake() {
      stillFrames = 0;
      if (ticking || !stageVisible || calm.matches) return;
      ticking = true;
      lastTime = performance.now() - 17;
      requestAnimationFrame(tick);
    }

    stage.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (pointer.x > -900) { pointer.vx = x - pointer.x; pointer.vy = y - pointer.y; }
      pointer.x = x;
      pointer.y = y;
      if (letters.some((l) => Math.hypot(l.x - x, l.y - y) < 140)) wake();
    });
    stage.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
    stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = -999; });
    new IntersectionObserver(([entry]) => {
      stageVisible = entry.isIntersecting;
      if (stageVisible) wake();
    }).observe(stage);

    /* ---- Colour flood ---- */
    let floodColor = CASE_COLORS[0];
    function floodTo(caseNo, origin) {
      const next = CASE_COLORS[caseNo - 1];
      if (next === floodColor) return;
      stage.style.backgroundColor = floodColor;
      flood.style.backgroundColor = floodColor = next;
      if (calm.matches || !stageVisible || !flood.animate) return;
      const rect = stage.getBoundingClientRect();
      const from = origin ? origin.getBoundingClientRect() : null;
      const at = from && from.top < rect.bottom
        ? (from.left + from.width / 2 - rect.left) + 'px ' + (from.top + from.height / 2 - rect.top) + 'px'
        : '50% 40%';
      flood.animate(
        [{ clipPath: 'circle(0 at ' + at + ')' }, { clipPath: 'circle(' + Math.hypot(rect.width, rect.height) + 'px at ' + at + ')' }],
        { duration: 700, easing: 'cubic-bezier(.3, 0, .2, 1)' }
      );
    }

    /* ---- Giant name ---- */
    // Everyday sentences instead of grammar terms; none of the prepositions changes before a consonant
    const FRAMES = {
      1: ['Volá', ''], 2: ['Dneska bez', ''], 3: ['Píšu', ''], 4: ['Zdravím', ''],
      5: ['Dobrý den,', ''], 6: ['Mluvíme o', ''], 7: ['Chlubím se', '']
    };
    let shown = { forms: null, lines: [] };

    /** Splits the words into at most two lines so that the longer one is as short as possible. */
    function splitLines(forms) {
      const words = forms[1].split(' ');
      if (words.length < 2) return [[0, words.length]];
      let best = 1;
      let bestLen = Infinity;
      for (let i = 1; i < words.length; i++) {
        const len = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
        if (len < bestLen) { bestLen = len; best = i; }
      }
      return [[0, best], [best, words.length]];
    }

    const lineTexts = (form, lines) => {
      const words = form.split(' ');
      return lines.map(([from, to], i) => words.slice(from, i === lines.length - 1 ? undefined : to).join(' '));
    };

    // The on-screen keyboard shrinks the window in some browsers: keep the stage and the name as they were
    let fullHeight = window.innerHeight;
    let fullWidth = window.innerWidth;
    let held = false;
    function holdStage(on) {
      held = on;
      stage.style.minHeight = on ? stage.offsetHeight + 'px' : '';
    }
    function viewHeight() {
      if (!held || window.innerWidth !== fullWidth) {
        fullHeight = window.innerHeight;
        fullWidth = window.innerWidth;
      }
      return fullHeight;
    }

    /** One size for all seven forms, so the stem does not move when the ending changes. */
    function fitGiant() {
      if (!shown.forms) return;
      ctx.font = '100px "Titan One"';
      let widest = 1;
      for (const form of Object.values(shown.forms)) {
        for (const text of lineTexts(form, shown.lines)) widest = Math.max(widest, ctx.measureText(text).width);
      }
      const byWidth = (giant.clientWidth / widest) * 98;
      // Everything on the stage except the name itself, so the pile stays above the fold
      const main = giant.parentElement;
      let rest = main.previousElementSibling.offsetHeight + parseFloat(getComputedStyle(stage).paddingBottom) + parseFloat(getComputedStyle(main).paddingTop);
      for (const el of main.children) {
        const css = getComputedStyle(el);
        if (css.position !== 'absolute') rest += (el === giant ? 0 : el.offsetHeight) + parseFloat(css.marginTop) + parseFloat(css.marginBottom);
      }
      const byHeight = Math.max(64, (viewHeight() - rest) / shown.lines.length / 1.03);
      giant.style.fontSize = Math.max(26, Math.min(byWidth, byHeight, 300)).toFixed(1) + 'px';
    }

    function makeLetter(ch, delay) {
      const el = document.createElement('b');
      el.textContent = ch === ' ' ? '\u00a0' : ch;
      if (delay !== null && !calm.matches && el.animate) {
        const tilt = Math.random() * 60 - 30;
        el.animate(
          [
            { transform: 'translateY(-90vh) rotate(' + tilt + 'deg)', easing: 'cubic-bezier(.5, 0, .9, .6)' },
            { transform: 'translateY(0) rotate(0) scale(1.12, .84)', offset: 0.62, easing: 'ease-out' },
            { transform: 'translateY(-9%) rotate(' + tilt / 8 + 'deg) scale(.97, 1.04)', offset: 0.8, easing: 'ease-in' },
            { transform: 'none' }
          ],
          { duration: 620, delay, fill: 'backwards' }
        );
      }
      return el;
    }

    function fall(el, color) {
      const rect = el.getBoundingClientRect();
      const at = stage.getBoundingClientRect();
      if (el.textContent.trim()) {
        dropLetter(el.textContent, rect.left - at.left + rect.width / 2, rect.top - at.top + rect.height / 2, parseFloat(giant.style.fontSize), color);
      }
      el.remove();
    }

    /** Shows one form. Letters shared with the previous form stay, the old ending falls and the new one lands. */
    function showForm(forms, caseNo, prevCase) {
      const color = CASE_COLORS[(prevCase || caseNo) - 1];
      if (forms !== shown.forms) {
        giant.querySelectorAll('b').forEach((el, i) => fall(el, CASE_COLORS[(caseNo + i) % 7]));
        shown = { forms, lines: splitLines(forms) };
        giant.replaceChildren(...shown.lines.map(() => {
          const line = document.createElement('span');
          line.className = 'giant-line';
          return line;
        }));
        fitGiant();
      }
      let delay = 0;
      lineTexts(forms[caseNo], shown.lines).forEach((text, i) => {
        const line = giant.children[i];
        const now = [...line.children];
        const chars = [...text];
        let keep = 0;
        while (keep < now.length && keep < chars.length && now[keep].textContent === (chars[keep] === ' ' ? '\u00a0' : chars[keep])) keep++;
        now.slice(keep).reverse().forEach((el) => fall(el, color));
        chars.slice(keep).forEach((ch) => {
          line.append(makeLetter(ch, delay));
          delay += 45;
        });
      });
      frame.textContent = FRAMES[caseNo][0];
      spoken.textContent = FRAMES[caseNo][0] + ' ' + forms[caseNo];
    }

    /** A few endings on the floor right after load. */
    function seedPile() {
      ['u', 'ovi', 'em', 'e', 'ou', 'y', 'ě', 'i', 'o', 'a', 'ů', 'ým', 'é'].join('').split('').forEach((ch, i) => {
        setTimeout(() => dropLetter(ch, box.w * (0.06 + Math.random() * 0.88), -40, restSize(), CASE_COLORS[i % 7]), i * 55);
      });
    }

    new ResizeObserver(() => { sizeCanvas(); fitGiant(); }).observe(stage);
`;
