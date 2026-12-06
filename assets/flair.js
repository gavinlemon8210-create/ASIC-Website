/*
  AZSIC — flair.js: the finance-themed motion layer (styles in flair.css). Loads after interact.js.

  - market line: a gold price line plots itself across every hero, a dot riding its head; on a
    mouse, a crosshair follows the pointer along the line
  - bar-chart reveal: a photograph opens as a row of navy bars rises into a chart and falls away
  - ticker board: small labels and numbers flip through characters and settle on their own text
  - peek wipe: the program's photograph wipes across to the next one instead of cutting
  - gold foil: a glint crosses buttons and photographs on hover; the hero's button glints once
  - graph paper: a faint ledger grid lights up around the pointer on every section and the footer
  - the hero photograph drifts a few pixels with the pointer; the qualifier's steps join with a gold line

  Text is never changed: the ticker shows its flipping characters in an aria-hidden copy, keeps the
  real words in a screen-reader span, and puts the original text node back when it settles.
  Nothing moves under prefers-reduced-motion, <html data-motion="off">, or in a headless check;
  under reduced motion the market line is drawn whole and stays still.
*/
const html = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const headless = /HeadlessChrome/.test(navigator.userAgent) && html.dataset.motion !== 'live';
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const off = headless || html.dataset.motion === 'off';
const live = !off && !reduced;

/* ---------------------------------------------------------------- helpers */
function rng(seed) {                       // mulberry32: the same line on every visit to a page
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const inOutCubic = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function onView(els, fn, opts = { threshold: 0.3 }) {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); }
  }, opts);
  els.forEach(el => io.observe(el));
}
const onScreen = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };

/* ---------------------------------------------------------------- the market line */
function marketLine(animate) {
  const hero = document.querySelector('main > .hero');
  if (!hero) return;
  const media = hero.querySelector('.hero__media');
  const host = media || hero;
  const before = media ? media.querySelector(':scope > .hero__over') : hero.querySelector(':scope > .wrap');

  // a random walk that trends up, seeded by the page so it is the same chart every visit
  const rand = rng(hash(location.pathname + hero.className));
  const W = 1000, H = 300, N = host.getBoundingClientRect().width < 640 ? 34 : 72;   // fewer moves on a phone: it reads as a line, not noise
  const pts = [];
  let y = 0.74;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const trend = 0.76 - 0.52 * t;
    y += (rand() - 0.5) * 0.12 + (trend - y) * 0.2;
    if (rand() < 0.06) y += (rand() - 0.5) * 0.18;     // the odd sharp move
    y = clamp(y, 0.1, 0.94);
    pts.push([t * W * 0.965, y * H]);                  // ends short of the edge: the dot stays whole
  }
  pts[N][1] = Math.min(pts[N][1], 0.24 * H);           // it closes near its high
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const area = `${line}L${pts[N][0]} ${H}L0 ${H}Z`;
  const ns = 'http://www.w3.org/2000/svg';

  const wrap = document.createElement('div');
  wrap.className = 'fx-market';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="fx-market__plot">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="${ns}">
        <defs><linearGradient id="fx-market-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#C39A29" stop-opacity=".34"/><stop offset="1" stop-color="#C39A29" stop-opacity="0"/>
        </linearGradient></defs>
        <path class="fx-market__area" d="${area}" fill="url(#fx-market-fill)"/>
        <path class="fx-market__shadow" d="${line}" vector-effect="non-scaling-stroke"/>
        <path class="fx-market__line" d="${line}" vector-effect="non-scaling-stroke"/>
      </svg>
    </div>
    <span class="fx-market__cross"></span>
    <span class="fx-market__dot"></span>`;
  host.insertBefore(wrap, before || null);
  if (!media) hero.classList.add('fx-market-host');

  const plot = wrap.querySelector('.fx-market__plot');
  const dot = wrap.querySelector('.fx-market__dot');
  const cross = wrap.querySelector('.fx-market__cross');
  const yAt = x => {                                    // the line's height at x (0..1)
    const f = clamp(x, 0, 1) * N, i = Math.floor(f), k = f - i;
    const a = pts[i], b = pts[Math.min(N, i + 1)];
    return (a[1] + (b[1] - a[1]) * k) / H;
  };
  const place = (el, x) => { el.style.left = `${x * 96.5}%`; el.style.top = `${yAt(x) * 100}%`; };

  if (!animate) { place(dot, 1); wrap.classList.add('is-drawn'); return; }

  // plot left to right once, the dot riding the head
  const start = () => {
    const t0 = performance.now(), dur = 2600;
    wrap.classList.add('is-drawing');
    const tick = now => {
      const p = inOutCubic(Math.min(1, (now - t0) / dur));
      plot.style.clipPath = `inset(-10% ${100 - p * 96.5}% -10% 0)`;
      place(dot, p);
      if (p < 1) requestAnimationFrame(tick);
      else { plot.style.clipPath = ''; wrap.classList.remove('is-drawing'); wrap.classList.add('is-drawn'); }
    };
    requestAnimationFrame(tick);
  };
  place(dot, 0);
  plot.style.clipPath = 'inset(-10% 100% -10% 0)';
  setTimeout(start, 450);

  // the crosshair: a mouse over the hero reads the line
  if (!fine) return;
  let raf = 0, px = 0;
  hero.addEventListener('pointermove', e => {
    if (!wrap.classList.contains('is-drawn')) return;
    const r = wrap.getBoundingClientRect();
    px = (e.clientX - r.left) / (r.width * 0.965);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      const inside = px >= 0 && px <= 1;
      wrap.classList.toggle('is-reading', inside);
      if (inside) { place(cross, px); place(dot, px); }
    });
  });
  hero.addEventListener('pointerleave', () => { wrap.classList.remove('is-reading'); place(dot, 1); });
}

/* ---------------------------------------------------------------- ticker board */
function tickers() {
  const sel = '.eyebrow, .rows__value, .step__n, .comp__label, .question > span';
  const els = [...document.querySelectorAll(sel)].filter(el =>
    !el.children.length && el.textContent.trim() && !el.closest('.nav, .sheet, [popover], [data-moment]'));
  const heroOnes = els.filter(el => el.closest('.hero'));
  heroOnes.forEach(el => setTimeout(() => flip(el), 380));
  const rest = els.filter(el => !el.closest('.hero'));
  // on screen at load: flip after the hero entrance; the rest as they come into view
  rest.filter(onScreen).forEach((el, i) => setTimeout(() => flip(el), 600 + i * 90));
  onView(rest.filter(el => !onScreen(el)), el => flip(el), { threshold: 0.8 });
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
function flip(el) {
  if (el.dataset.fxFlipped) return;
  el.dataset.fxFlipped = '1';
  const text = el.textContent;
  const chars = [...text];
  const w = el.getBoundingClientRect().width;
  const prevMin = el.style.minWidth;
  el.style.minWidth = `${Math.ceil(w)}px`;

  const vis = document.createElement('span');
  vis.className = 'fx-flip'; vis.setAttribute('aria-hidden', 'true');
  const sr = document.createElement('span');
  sr.className = 'sr-only'; sr.textContent = text;
  el.textContent = '';
  el.append(vis, sr);

  const step = 26, settleBase = 160, t0 = performance.now();
  const pool = c => (/\d/.test(c) ? DIGITS : /\p{L}/u.test(c) ? LETTERS : null);
  let last = 0;
  const tick = now => {
    const t = now - t0;
    if (now - last > 42 || t === 0) {
      last = now;
      let out = '', settled = 0;
      chars.forEach((c, i) => {
        const p = pool(c);
        if (!p || t > settleBase + i * step) { out += c; settled++; }
        else out += p[Math.floor(Math.random() * p.length)];
      });
      vis.textContent = out;
      if (settled === chars.length) { el.textContent = text; el.style.minWidth = prevMin; return; }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------------------------------------------------------------- bar-chart photo reveal */
function bars() {
  const sel = '.split-photo, .frame--photo, .portrait, .pair-photo, .officer .tile__media, .advisor .portrait';
  const hosts = [...new Set(document.querySelectorAll(sel))].filter(el =>
    !el.closest('.hero, [data-moment], .sheet, [popover]') && !el.matches('[data-moment]') &&
    el.getClientRects().length && el.querySelector('img') && !onScreen(el));
  for (const host of hosts) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const w = host.getBoundingClientRect().width;
    const n = clamp(Math.round(w / 52), 5, 16);
    const b = document.createElement('div');
    b.className = 'fx-bars'; b.setAttribute('aria-hidden', 'true');
    const rand = rng(hash(host.querySelector('img').getAttribute('src') || ''));
    let h = 0.5;
    for (let i = 0; i < n; i++) {
      h = clamp(h + (rand() - 0.42) * 0.36, 0.16, 0.92);   // the bars climb, like a chart
      const s = document.createElement('i');
      s.style.setProperty('--h', h.toFixed(3));
      s.style.setProperty('--d', `${Math.round(i * 34 + rand() * 60)}ms`);
      b.append(s);
    }
    host.append(b);
    host.classList.add('fx-bars-host');
  }
  onView(hosts, host => {
    host.classList.add('fx-bars-go');
    setTimeout(() => {
      host.querySelector(':scope > .fx-bars')?.remove();
      host.classList.remove('fx-bars-host', 'fx-bars-go');
    }, 1900);
  }, { threshold: 0.15 });
}

/* ---------------------------------------------------------------- the program's photograph wipes */
function peekWipe() {
  for (const root of document.querySelectorAll('[data-peek]')) {
    const pics = [...root.querySelectorAll('[data-peek-for]')];
    let current = pics.find(p => !p.hidden), timer = 0;
    new MutationObserver(() => {
      const now = pics.find(p => !p.hidden);
      if (!now || now === current) return;
      const prev = current; current = now;
      pics.forEach(p => p !== prev && p.classList.remove('fx-under'));
      if (prev) prev.classList.add('fx-under');
      now.classList.remove('fx-wipe'); void now.offsetWidth; now.classList.add('fx-wipe');
      clearTimeout(timer);
      timer = setTimeout(() => { pics.forEach(p => p.classList.remove('fx-under')); }, 760);
    }).observe(root, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  }
}

/* ---------------------------------------------------------------- the qualifier's steps join up */
function steps() {
  const lists = [...document.querySelectorAll('.steps')];
  lists.forEach(l => l.classList.add('fx-steps'));
  onView(lists, l => l.classList.add('fx-steps-in'), { threshold: 0.35 });
}

/* ---------------------------------------------------------------- gold foil */
function addGlint(host) {
  if (host.querySelector(':scope > .fx-glint')) return;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const g = document.createElement('span');
  g.className = 'fx-glint'; g.setAttribute('aria-hidden', 'true');
  host.append(g); host.classList.add('fx-glint-host');
}
function glints() {
  document.querySelectorAll('main .btn, .nav .btn, .officer .tile__media, .portrait, .split-photo:not([data-moment]), .pair-photo, .frame--photo')
    .forEach(addGlint);
}
function heroGlint() {
  const btn = document.querySelector('main > .hero .btn--primary');
  if (!btn) return;
  addGlint(btn);
  setTimeout(() => btn.classList.add('fx-glint-once'), 1500);
  setTimeout(() => btn.classList.remove('fx-glint-once'), 2700);
}

/* ---------------------------------------------------------------- graph paper under the pointer */
function grids() {
  const hosts = [...document.querySelectorAll('main > section:not(.hero), .site-foot, .hero--film .hero__over > :first-child')];
  for (const host of hosts) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.classList.add('fx-grid-host');
    const g = document.createElement('div');
    g.className = 'fx-grid'; g.setAttribute('aria-hidden', 'true');
    host.prepend(g);
    let raf = 0, x = 0, y = 0;
    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect();
      x = e.clientX - r.left; y = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        g.style.setProperty('--mx', `${x}px`);
        g.style.setProperty('--my', `${y}px`);
      });
    });
  }
}

/* ---------------------------------------------------------------- the hero photograph drifts with the pointer */
function heroPan() {
  const hero = document.querySelector('main > .hero');
  if (!hero) return;
  let raf = 0, dx = 0, dy = 0;
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    dx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    dy = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      hero.style.setProperty('--fx-px', `${(-dx * 8).toFixed(2)}px`);
      hero.style.setProperty('--fx-py', `${(-dy * 6).toFixed(2)}px`);
    });
  });
  hero.addEventListener('pointerleave', () => {
    hero.style.setProperty('--fx-px', '0px');
    hero.style.setProperty('--fx-py', '0px');
  });
}

/* ---------------------------------------------------------------- start (last, so every helper above is defined) */
const safe = (name, fn) => { try { fn(); } catch (e) { console.warn(`flair.js: ${name}`, e); } };

if (!off) safe('market', () => marketLine(live));
if (live) {
  html.classList.add('fx');
  safe('ticker', tickers);
  safe('bars', bars);
  safe('peek', peekWipe);
  safe('steps', steps);
  safe('glint-once', heroGlint);
  if (fine) {
    safe('glints', glints);
    safe('grids', grids);
    safe('pan', heroPan);
  }
}
