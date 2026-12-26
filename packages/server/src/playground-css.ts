export const PLAYGROUND_CSS = String.raw`
    /* Stage: the name, its case and the pile of fallen endings */
    .stage { position: relative; overflow: hidden; isolation: isolate; display: flex; flex-direction: column; min-height: max(640px, 100svh); padding-bottom: clamp(96px, 15vh, 170px); background: var(--c1); color: var(--plum); --ink: var(--plum); --bg: #FFFFFF; --muted: var(--plum); --control: var(--plum); }
    .flood { position: absolute; inset: 0; z-index: -2; }
    .pile { position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%; pointer-events: none; }
    .top { display: flex; align-items: center; gap: 8px 28px; padding-top: 20px; padding-bottom: 12px; width: 100%; }
    .logo { margin-right: auto; font-family: var(--display); font-size: 28px; line-height: 44px; text-decoration: none; }
    .logo i { display: inline-block; font-style: normal; transform: translate(2px, 1px) rotate(15deg); }
    .top nav { display: flex; gap: 0 24px; }
    .top nav a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; text-decoration: none; }
    .top nav a:hover { text-decoration: underline; }
    .stage-body { flex: 1; display: flex; flex-direction: column; justify-content: center; width: 100%; padding-top: 16px; }
    .stage h1 { font-size: clamp(18px, 1.7vw, 24px); font-weight: 600; line-height: 1.35; max-width: 34em; margin-bottom: clamp(16px, 4vh, 44px); }
    .frame { font-family: var(--display); font-size: clamp(24px, 3.4vw, 52px); line-height: 1.1; }
    .giant { font-family: var(--display); line-height: 1.02; letter-spacing: -0.015em; margin: 0 0 clamp(16px, 4vh, 40px) -0.03em; user-select: none; }
    .giant-line { display: block; white-space: nowrap; min-height: 1.02em; }
    .giant b { display: inline-block; font-weight: 400; will-change: transform; }
    .try-row { display: flex; flex-wrap: wrap; align-items: end; gap: 8px 28px; margin-bottom: 16px; }
    .stage-note { flex: 1 1 300px; min-height: 1.55em; font-weight: 600; }
    .stage-note:not(:empty) { padding-bottom: 8px; }

    .cases { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
    .case-btn { display: grid; align-content: center; justify-items: start; min-height: 72px; padding: 8px 16px; border: 3px solid var(--plum); border-radius: 20px; background: var(--case); color: var(--plum); text-align: left; transition: transform 140ms ease-out; }
    .case-btn b { font-family: var(--display); font-weight: 400; font-size: 26px; line-height: 1; }
    .case-btn span { font-size: 15px; font-weight: 600; line-height: 1.25; }
    .case-btn:hover { transform: translateY(-4px); }
    .case-btn[aria-pressed="true"] { background: var(--plum); color: #FFFFFF; }
    .case-btn:focus-visible { outline-color: var(--plum); }
    [data-case="1"], [data-c="1"] { --case: var(--c1); } [data-case="2"], [data-c="2"] { --case: var(--c2); }
    [data-case="3"], [data-c="3"] { --case: var(--c3); } [data-case="4"], [data-c="4"] { --case: var(--c4); }
    [data-case="5"], [data-c="5"] { --case: var(--c5); } [data-case="6"], [data-c="6"] { --case: var(--c6); }
    [data-case="7"], [data-c="7"] { --case: var(--c7); }

    .try { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; flex: 0 1 620px; min-width: min(100%, 300px); }
    .try label { grid-column: 1 / -1; font-weight: 600; }
    .try input { width: 100%; height: 60px; padding: 0 24px; border: 3px solid var(--plum); border-radius: 99px; background: #FFFFFF; color: var(--plum); font-size: 20px; font-weight: 600; }
    .try .btn { min-height: 60px; }

    /* List */
    .block { padding: clamp(64px, 10vw, 136px) 0; }
    .block-head { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 16px 48px; align-items: end; margin-bottom: clamp(24px, 4vw, 56px); }
    .block-head p { max-width: 46ch; }
    .tool { border-radius: 32px; background: var(--surface); padding: clamp(16px, 2.4vw, 36px); }
    .tool .cases { margin-bottom: 24px; }
    .tool .case-btn { min-height: 52px; border-color: transparent; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; }
    .tool .case-btn[aria-pressed="true"] { border-color: var(--ink); }
    .tool .case-btn:focus-visible { outline-color: var(--ink); }
    .options { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; align-items: end; margin-bottom: 24px; }
    .checks { display: flex; flex-wrap: wrap; gap: 0 24px; margin-bottom: 8px; }
    .checks label { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; }
    .checks input { width: 22px; height: 22px; margin: 0; accent-color: var(--ink); }
    .sheet { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: clamp(16px, 2.4vw, 36px); }
    .pane { min-width: 0; display: flex; flex-direction: column; }
    .pane-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; min-height: 52px; }
    .names { flex: 1; width: 100%; min-height: 300px; padding: 18px 22px; border: 2px solid var(--control); border-radius: 20px; background: var(--bg); font-size: 18px; line-height: 1.9; resize: vertical; }
    .names.over { border-style: dashed; border-color: var(--ink); }
    .presets { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 8px; }
    .presets .btn { font-size: 15px; text-decoration: underline; }

    .output-list { margin: 0; padding: 0; list-style: none; }
    .output-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 8px; border-top: 2px solid var(--line); }
    .output-row:last-child { border-bottom: 2px solid var(--line); }
    .output-pick { display: grid; gap: 2px; min-height: 76px; padding: 12px 8px; border: 0; border-radius: 12px; background: transparent; text-align: left; overflow-wrap: anywhere; align-content: center; }
    .output-text { font-family: var(--display); font-size: clamp(22px, 2.1vw, 30px); line-height: 1.15; }
    .output-meta { font-size: 15px; color: var(--muted); }
    .output-pick:hover .output-text { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 5px; }
    .output-pick:focus-visible { outline-offset: -3px; }
    .flag { font-weight: 700; color: var(--warn); }
    .problem-hint { margin-top: 8px; }

    /* Seven forms, one tile per case */
    .forms { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 8px; }
    .forms li { grid-column: span 3; display: flex; flex-direction: column; justify-content: space-between; gap: 20px; min-height: 150px; padding: 18px 20px; border-radius: 20px; background: var(--case); color: var(--plum); }
    .forms li:nth-child(n + 5) { grid-column: span 4; }
    .forms span { font-size: 15px; font-weight: 600; }
    .forms strong { font-family: var(--display); font-weight: 400; font-size: clamp(22px, 2.1vw, 32px); line-height: 1.08; overflow-wrap: anywhere; }
    .forms-title { margin: clamp(24px, 3vw, 40px) 0 16px; }

    /* CSV */
    .csv { margin-top: 24px; padding: 24px; border-radius: 20px; background: var(--bg); display: grid; gap: 16px; }
    .csv-row { display: flex; flex-wrap: wrap; align-items: end; gap: 16px; }
    .csv-row .field { flex: 1 1 200px; }
    .csv progress { width: 100%; height: 16px; accent-color: var(--ink); }

    /* Four sheets sliding over each other */
    .steps { padding: 0 var(--gutter); }
    .step { position: sticky; top: 0; display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); align-items: end; align-content: space-between; gap: 48px; min-height: min(76svh, 600px); margin: 0 auto; max-width: 1328px; padding: clamp(24px, 4vw, 56px); border-radius: 40px; background: var(--case); color: var(--plum); }
    .step + .step { margin-top: 24px; }
    .step h3 { font-family: var(--display); font-weight: 400; font-size: clamp(44px, 9vw, 136px); line-height: 0.95; letter-spacing: -0.015em; }
    .step p { font-size: clamp(18px, 1.6vw, 22px); font-weight: 500; line-height: 1.45; max-width: 32ch; }
    .step .caught { grid-column: 1 / -1; align-self: start; display: flex; flex-wrap: wrap; gap: 18px clamp(24px, 5vw, 80px); max-width: none; font-family: var(--display); font-size: clamp(26px, 3.8vw, 60px); line-height: 1; }
    .caught b { display: inline-block; font-weight: 400; color: #FFFFFF; -webkit-text-stroke: 0.14em var(--plum); paint-order: stroke fill; rotate: -5deg; }
    .caught b:nth-child(2) { rotate: 7deg; translate: 0 0.5em; }
    .caught b:nth-child(3) { rotate: -9deg; translate: 0 0.15em; }
    .caught b:nth-child(4) { rotate: 4deg; translate: 0 0.7em; }

    /* API */
    .api-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .api-tab { min-height: 44px; padding: 0 18px; border: 2px solid transparent; border-radius: 99px; background: var(--surface); font-weight: 600; }
    .api-tab:hover { border-color: var(--ink); }
    .api-tab[aria-pressed="true"] { background: var(--ink); color: var(--bg); }
    .api-box { border-radius: 32px; background: var(--plum); color: #FFFFFF; padding: clamp(20px, 3vw, 44px); }
    .dark .api-box { background: var(--surface); }
    .api-box p { max-width: 62ch; margin-bottom: 20px; }
    .api-pre { margin: 0 0 24px; font-family: var(--text); font-size: 16px; line-height: 1.65; font-variant-ligatures: none; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; }
    .api-box .btn { --ink: #FFFFFF; --bg: var(--plum); }

    .params { width: 100%; margin-top: 48px; border-collapse: collapse; }
    .params caption { text-align: left; font-weight: 700; font-size: 20px; margin-bottom: 12px; }
    .params th, .params td { text-align: left; vertical-align: top; padding: 14px 20px 14px 0; border-top: 2px solid var(--line); overflow-wrap: anywhere; }
    .params thead th { border-top: 0; font-size: 15px; color: var(--muted); }
    .params tbody th { font-weight: 700; overflow-wrap: normal; }

    /* Footer */
    .foot { overflow: hidden; background: var(--plum); color: #FFFFFF; }
    .foot-links { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 32px; padding-top: 56px; }
    .foot-links nav { display: flex; flex-wrap: wrap; gap: 0 28px; }
    .foot-links a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; }
    .foot-links p { max-width: 46ch; }
    .foot-word { display: block; padding: 0.1em var(--gutter) 0; margin-bottom: -0.12em; font-family: var(--display); font-size: 18.4vw; line-height: 1; letter-spacing: -0.02em; white-space: nowrap; }
    .foot-word i { display: inline-block; font-style: normal; color: var(--c5); transform-origin: 80% 85%; transform: translate(0.05em, 0.03em) rotate(24deg); }

    @media (min-width: 1000px) {
      .stage-body { position: relative; }
      .stage h1 { position: absolute; top: 24px; right: var(--gutter); max-width: 13em; margin: 0; font-size: 26px; line-height: 1.25; }
    }
    @media (max-width: 1100px) {
      .cases { grid-template-columns: repeat(12, minmax(0, 1fr)); }
      .case-btn { grid-column: span 3; }
      .case-btn:nth-child(n + 5) { grid-column: span 4; }
      .options { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .forms li, .forms li:nth-child(n + 5) { grid-column: span 6; }
      .forms li:first-child { grid-column: 1 / -1; }
    }
    @media (max-width: 820px) {
      .block-head, .sheet, .step { grid-template-columns: minmax(0, 1fr); }
      .step { gap: 20px; grid-template-rows: 1fr auto auto; border-radius: 28px; min-height: min(70svh, 480px); }
      .names { min-height: 210px; }
      .tool { border-radius: 24px; margin: 0 calc(var(--gutter) * -0.5); }
      .params thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .params, .params tbody, .params tr, .params td, .params tbody th, .params caption { display: block; }
      .params tr { padding: 16px 0; border-top: 2px solid var(--line); }
      .params th, .params td { padding: 0; border: 0; }
      .params td { margin-top: 8px; }
      .params td::before { content: attr(data-label); display: block; font-size: 14px; font-weight: 600; color: var(--muted); }
    }
    @media (max-width: 600px) {
      .top { flex-wrap: wrap; padding-top: 12px; }
      .top nav { order: 3; width: 100%; justify-content: space-between; gap: 0 8px; }
      .stage .cases { gap: 6px; }
      .stage .case-btn { min-height: 60px; padding: 6px 8px; border-radius: 16px; }
      .stage .case-btn b { font-size: 22px; }
      .stage .case-btn span { font-size: 13px; }
      .tool .case-btn { justify-content: center; padding: 6px; }
      .tool .case-btn span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .tool .case-btn { grid-template-columns: auto; justify-items: center; }
      .try input { font-size: 18px; padding: 0 18px; height: 54px; }
      .try .btn { min-height: 54px; }
      .options { grid-template-columns: minmax(0, 1fr); }
      .forms li, .forms li:nth-child(n + 5) { grid-column: 1 / -1; min-height: 0; flex-direction: row; align-items: center; gap: 16px; }
      .forms strong { text-align: right; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after { transition: none !important; }
    }
`;
