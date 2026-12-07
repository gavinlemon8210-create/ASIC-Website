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

/* ---------------------------------------------------------------- the hero's chart: one kind a page
   <section class="hero" data-fx="market|candles|donut|network|volume|shark">; market when unset */
function heroFx(animate) {
  const hero = document.querySelector('main > .hero');
  if (!hero) return;
  const kinds = { market: marketLine, candles, donut, network, volume, shark };
  (kinds[hero.dataset.fx] || marketLine)(animate);
}

/* a decorative layer in the hero: over the photograph, under the words */
function heroLayer(cls) {
  const hero = document.querySelector('main > .hero');
  if (!hero) return null;
  const media = hero.querySelector('.hero__media');
  const host = media || hero;
  const before = media ? media.querySelector(':scope > .hero__over') : hero.querySelector(':scope > .wrap');
  const wrap = document.createElement('div');
  wrap.className = `fx-layer ${cls}`;
  wrap.setAttribute('aria-hidden', 'true');
  if (media) host.insertBefore(wrap, before || null);
  else {
    // a full-bleed photo hero: the chart sits in a frame cut to the photograph itself, which on a
    // phone ends above the words, so the chart never runs under them
    hero.classList.add('fx-market-host');
    const frame = document.createElement('div');
    frame.className = 'fx-frame'; frame.setAttribute('aria-hidden', 'true');
    frame.append(wrap);
    hero.insertBefore(frame, before || null);
    const bg = hero.querySelector(':scope > .hero__bg');
    const fit = () => {
      if (!bg) return;
      // the photograph's layout box (offsets ignore its zoom and drift transforms), within the hero
      let top = bg.offsetTop, left = bg.offsetLeft;
      for (let p = bg.offsetParent; p && p !== hero && hero.contains(p); p = p.offsetParent) { top += p.offsetTop; left += p.offsetLeft; }
      Object.assign(frame.style, { top: `${top}px`, left: `${left}px`, width: `${bg.offsetWidth}px`, height: `${bg.offsetHeight}px` });
    };
    fit();
    new ResizeObserver(fit).observe(hero);
  }
  return { hero, host, wrap, narrow: host.getBoundingClientRect().width < 640 };
}

/* a pointer over the hero, read once a frame: fn(x, y) in the layer's own pixels, or fn(null) on leave */
function readPointer(hero, wrap, fn) {
  if (!fine) return;
  let raf = 0, ev = null;
  hero.addEventListener('pointermove', e => {
    ev = e;
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      const r = wrap.getBoundingClientRect();
      fn(ev.clientX - r.left, ev.clientY - r.top, r);
    });
  });
  hero.addEventListener('pointerleave', () => fn(null));
}

/* three states: is-wait (before), is-live (playing), is-done (resting, hover owns it) */
function play(wrap, animate, ms) {
  if (!animate) { wrap.classList.add('is-done'); return; }
  wrap.classList.add('is-wait');
  setTimeout(() => {
    wrap.classList.replace('is-wait', 'is-live');
    setTimeout(() => wrap.classList.replace('is-live', 'is-done'), ms);
  }, 450);
}

/* ---------------------------------------------------------------- candlesticks (Team) */
function candles(animate) {
  const L = heroLayer('fx-candles');
  if (!L) return;
  const { hero, wrap, narrow } = L;
  const rand = rng(hash(location.pathname + 'candles'));
  const N = narrow ? 18 : 34, SW = 10, H = 100;
  const cs = [];
  let v = 0.3;
  for (let i = 0; i < N; i++) {
    const o = v;
    const c = clamp(o + (rand() - 0.46) * 0.26, 0.04, 0.96);                  // real moves each session, drifting up
    cs.push({ o, c, hi: Math.min(0.99, Math.max(o, c) + rand() * 0.07), lo: Math.max(0.01, Math.min(o, c) - rand() * 0.07) });
    v = c;
  }
  // the session fills the chart's height
  const lo = Math.min(...cs.map(k => k.lo)), hi = Math.max(...cs.map(k => k.hi));
  for (const k of cs) for (const f of ['o', 'c', 'hi', 'lo']) k[f] = 0.04 + ((k[f] - lo) / (hi - lo)) * 0.92;
  const y = val => (1 - val) * H;
  wrap.innerHTML = `<svg viewBox="0 0 ${N * SW} ${H}" preserveAspectRatio="none">${cs.map((k, i) => {
    const top = y(Math.max(k.o, k.c)), h = Math.max(0.9, Math.abs(k.c - k.o) * H), cx = i * SW + SW / 2;
    return `<g class="fx-candle ${k.c >= k.o ? 'is-up' : 'is-down'}" style="--i:${i}">` +
      `<line x1="${cx}" x2="${cx}" y1="${y(k.hi).toFixed(2)}" y2="${y(k.lo).toFixed(2)}" vector-effect="non-scaling-stroke"/>` +
      `<rect x="${(i * SW + SW * 0.2).toFixed(2)}" width="${SW * 0.6}" y="${top.toFixed(2)}" height="${h.toFixed(2)}"/></g>`;
  }).join('')}</svg>`;
  play(wrap, animate, N * 55 + 900);

  const gs = [...wrap.querySelectorAll('.fx-candle')];
  let focus = null;
  readPointer(hero, wrap, (x, _y, r) => {
    const i = x == null ? -1 : Math.floor((x / r.width) * N);
    const g = gs[i] || null;
    if (g === focus) return;
    focus?.classList.remove('is-focus');
    focus = g; g?.classList.add('is-focus');
    wrap.classList.toggle('is-reading', !!g && wrap.classList.contains('is-done'));
  });
}

/* ---------------------------------------------------------------- portfolio ring (About) */
function donut(animate) {
  const L = heroLayer('fx-donut');
  if (!L) return;
  const { hero, wrap } = L;
  const rand = rng(hash(location.pathname + 'donut'));
  const raw = [0, 0, 0, 0, 0].map(() => 0.45 + rand());
  const sum = raw.reduce((a, b) => a + b, 0), GAP = 1.8;
  let at = 0;
  const segs = raw.map(v => { const len = (v / sum) * 100; const s = { start: at, len }; at += len; return s; });
  wrap.innerHTML = `<svg viewBox="0 0 100 100">
    <circle class="fx-donut__track" cx="50" cy="50" r="38"/>
    <g transform="rotate(-90 50 50)">${segs.map((s, i) =>
      `<circle class="fx-donut__seg" style="--d:${i * 170}ms" cx="50" cy="50" r="38" pathLength="100" stroke-dashoffset="${(-s.start).toFixed(2)}"/>`).join('')}</g>
    <circle class="fx-donut__core" cx="50" cy="50" r="25"/>
    <circle class="fx-donut__dot" cx="50" cy="50" r="3.2"/>
  </svg>`;
  const els = [...wrap.querySelectorAll('.fx-donut__seg')];
  const fill = () => els.forEach((el, i) => { const l = segs[i].len - GAP; el.style.strokeDasharray = `${l.toFixed(2)} ${(100 - l).toFixed(2)}`; });
  els.forEach(el => { el.style.strokeDasharray = '0 100'; });
  if (!animate) fill(); else setTimeout(() => requestAnimationFrame(fill), 700);
  play(wrap, animate, 2200);

  // the slice that points at the pointer stands out
  let focus = null;
  readPointer(hero, wrap, (x, y, r) => {
    let el = null;
    if (x != null) {
      const a = Math.atan2(y - r.height / 2, x - r.width / 2) * 180 / Math.PI;
      const f = (((a + 90) % 360) + 360) % 360 / 3.6;
      const i = segs.findIndex(s => f >= s.start && f < s.start + s.len);
      el = els[i] || null;
    }
    if (el === focus) return;
    focus?.classList.remove('is-focus');
    focus = el; el?.classList.add('is-focus');
  });
}

/* ---------------------------------------------------------------- mentor network (Contributors) */
function network(animate) {
  const L = heroLayer('fx-network');
  if (!L) return;
  const { hero, wrap, narrow } = L;
  const r0 = wrap.getBoundingClientRect();
  const W = Math.max(320, Math.round(r0.width)), H = Math.max(240, Math.round(r0.height));
  const rand = rng(hash(location.pathname + 'network'));
  const N = narrow ? 9 : 15;
  const [x0, y0, x1, y1] = narrow ? [0.07, 0.06, 0.93, 0.3] : [0.5, 0.06, 0.97, 0.4];    // above the people, clear of the words
  const min = Math.min(W * (x1 - x0), H * (y1 - y0)) / (narrow ? 4.2 : 4.6);
  const nodes = [];
  for (let t = 0; nodes.length < N && t < 4000; t++) {
    const p = { x: (x0 + rand() * (x1 - x0)) * W, y: (y0 + rand() * (y1 - y0)) * H };
    if (nodes.every(q => Math.hypot(q.x - p.x, q.y - p.y) > min)) nodes.push(p);
  }
  const edges = [], seen = new Set();
  nodes.forEach((p, i) => {
    nodes.map((q, j) => [j, Math.hypot(q.x - p.x, q.y - p.y)]).filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([j]) => {
        const k = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(k)) { seen.add(k); edges.push([i, j]); }
      });
  });
  const hubs = new Set([0, 3, 7].filter(i => i < nodes.length));
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${edges.map(([i, j]) => `<line class="fx-net__edge" pathLength="1" style="--d:${Math.max(i, j) * 70 + 260}ms" x1="${nodes[i].x.toFixed(1)}" y1="${nodes[i].y.toFixed(1)}" x2="${nodes[j].x.toFixed(1)}" y2="${nodes[j].y.toFixed(1)}"/>`).join('')}
    ${nodes.map((p, i) => `<circle class="fx-net__node${hubs.has(i) ? ' is-hub' : ''}" style="--d:${i * 70}ms" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${hubs.has(i) ? 6.5 : 4}"/>`).join('')}
    <g class="fx-net__pulses"></g>
  </svg>`;
  const lineEls = [...wrap.querySelectorAll('.fx-net__edge')];
  const nodeEls = [...wrap.querySelectorAll('.fx-net__node')];
  const drawMs = N * 70 + 1300;
  play(wrap, animate, drawMs);

  // pulses run along the links for a few seconds once it has drawn, then it rests
  if (animate) setTimeout(() => {
    const g = wrap.querySelector('.fx-net__pulses'), ns = 'http://www.w3.org/2000/svg';
    const live = [], end = performance.now() + 4200;
    let next = 0;
    const tick = now => {
      if (now < end && now > next) {
        next = now + 260;
        const [i, j] = edges[Math.floor(Math.random() * edges.length)];
        const [a, b] = Math.random() < 0.5 ? [nodes[i], nodes[j]] : [nodes[j], nodes[i]];
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('class', 'fx-net__pulse'); c.setAttribute('r', '3');
        g.append(c); live.push({ c, a, b, t0: now });
      }
      for (let k = live.length - 1; k >= 0; k--) {
        const p = live[k], t = (now - p.t0) / 900;
        if (t >= 1) { p.c.remove(); live.splice(k, 1); continue; }
        const e = inOutCubic(t);
        p.c.setAttribute('cx', (p.a.x + (p.b.x - p.a.x) * e).toFixed(1));
        p.c.setAttribute('cy', (p.a.y + (p.b.y - p.a.y) * e).toFixed(1));
      }
      if (now < end || live.length) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, drawMs);

  // the node nearest the pointer lights its links
  let focus = -1;
  readPointer(hero, wrap, (x, y, r) => {
    let best = -1;
    if (x != null && wrap.classList.contains('is-done')) {
      const sx = W / r.width, sy = H / r.height;
      let d = 90;
      nodes.forEach((p, i) => { const k = Math.hypot(p.x / sx - x, p.y / sy - y); if (k < d) { d = k; best = i; } });
    }
    if (best === focus) return;
    focus = best;
    nodeEls.forEach((n, i) => n.classList.toggle('is-focus', i === best));
    lineEls.forEach((l, k) => l.classList.toggle('is-lit', edges[k].includes(best)));
    wrap.classList.toggle('is-reading', best >= 0);
  });
}

/* ---------------------------------------------------------------- trading volume (Contact) */
function volume(animate) {
  const L = heroLayer('fx-volume');
  if (!L) return;
  const { hero, wrap, narrow } = L;
  const rand = rng(hash(location.pathname + 'volume'));
  const N = narrow ? 26 : 48;
  const bars = [];
  for (let i = 0; i < N; i++) {
    const wave = 0.55 + 0.45 * Math.sin(i / 4.3 + 1.2);
    bars.push(clamp(0.18 + rand() * 0.42 * wave + (rand() < 0.12 ? 0.25 : 0), 0.12, 0.82));
  }
  wrap.innerHTML = bars.map((b, i) => `<i style="--b:${b.toFixed(3)};--i:${i}"></i>`).join('');
  play(wrap, animate, N * 18 + 900);

  // the bars near the pointer swell, like volume around a price
  const els = [...wrap.children];
  readPointer(hero, wrap, (x, _y, r) => {
    if (!wrap.classList.contains('is-done')) return;
    const at = x == null ? null : (x / r.width) * N;
    els.forEach((el, i) => {
      const s = at == null ? 1 : 1 + 0.85 * Math.exp(-((i + 0.5 - at) ** 2) / (2 * 3.2 ** 2));
      el.style.setProperty('--s', s.toFixed(3));
    });
  });
}

/* ---------------------------------------------------------------- the tank (Wildcat Tank): a fin cuts across
   the water at the photograph's foot, ripples and bubbles in its wake; on a mouse it chases the pointer */
function shark(animate) {
  const L = heroLayer('fx-shark');
  if (!L) return;
  const { hero, wrap, narrow } = L;
  const wave = (amp, len, phase) => {             // 2000 wide, so sliding it 1000 to the left loops seamlessly
    let d = 'M0 200L0 50';
    for (let x = 0; x <= 2000; x += 10) d += `L${x} ${(50 + Math.sin((x / len) * Math.PI * 2 + phase) * amp).toFixed(1)}`;
    return `${d}L2000 200Z`;
  };
  const crest = (amp, len, phase) => wave(amp, len, phase).replace(/^M0 200L0 50/, 'M0 50').replace(/L2000 200Z$/, '');
  wrap.innerHTML = `
    <div class="fx-shark__water">
      <svg class="fx-shark__back" viewBox="0 0 1000 200" preserveAspectRatio="none"><g class="fx-shark__wave"><path d="${wave(10, 250, 0)}"/></g></svg>
      <div class="fx-shark__fin"><svg viewBox="0 0 100 100"><path d="M4 100C30 62 34 30 22 0C52 22 82 58 100 100Z"/></svg></div>
      <svg class="fx-shark__front" viewBox="0 0 1000 200" preserveAspectRatio="none">
        <defs><linearGradient id="fx-shark-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset=".55"/><stop offset="1"/></linearGradient></defs>
        <g class="fx-shark__wave fx-shark__wave--front">
        <path class="fx-shark__body" d="${wave(7, 200, 1.4)}"/><path class="fx-shark__crest" d="${crest(7, 200, 1.4)}" vector-effect="non-scaling-stroke"/></g></svg>
    </div>
    <div class="fx-shark__fizz"></div>`;
  const water = wrap.querySelector('.fx-shark__water');
  const fin = wrap.querySelector('.fx-shark__fin');
  const fizz = wrap.querySelector('.fx-shark__fizz');
  const rest = narrow ? 0.66 : 0.74;

  const surfaceY = () => {                          // the waterline, in the layer's pixels
    const w = wrap.getBoundingClientRect(), r = water.getBoundingClientRect();
    return r.top - w.top + r.height * 0.25;
  };
  let live = 0;
  const bubble = (x, y, size) => {                  // x, y in the layer's pixels
    if (live > 34) return;
    live++;
    const b = document.createElement('i');
    b.className = 'fx-bubble';
    const s = size ?? 5 + Math.random() * 13;
    b.style.cssText = `left:${x}px;top:${y}px;--s:${s.toFixed(1)}px;--w:${((Math.random() - 0.5) * 26).toFixed(1)}px;` +
      `--rise:${(90 + Math.random() * 170).toFixed(0)}px;--t:${(2.1 + Math.random() * 1.6).toFixed(2)}s`;
    b.addEventListener('animationend', () => { b.remove(); live--; }, { once: true });
    fizz.append(b);
  };
  const ripple = x => {
    const r = document.createElement('i');
    r.className = 'fx-ripple';
    r.style.cssText = `left:${x}px;top:${surfaceY()}px`;
    r.addEventListener('animationend', () => r.remove(), { once: true });
    fizz.append(r);
  };
  const finX = () => { const f = fin.getBoundingClientRect(), w = wrap.getBoundingClientRect(); return f.left - w.left + f.width * 0.5; };

  if (!animate) { fin.style.left = `${rest * 100}%`; wrap.classList.add('is-done'); return; }

  // the swim in: from off the left edge to its resting place, a wake of ripples and bubbles
  fin.style.left = '-12%';
  wrap.classList.add('is-wait');
  setTimeout(() => {
    wrap.classList.replace('is-wait', 'is-live');
    fin.style.left = `${rest * 100}%`;
    const t0 = performance.now();
    const wake = setInterval(() => {
      const x = finX(), y = surfaceY();
      if (x > 0) { ripple(x - 10); bubble(x - 16 + Math.random() * 10, y + 4); }
      if (performance.now() - t0 > 3300) {
        clearInterval(wake);
        for (let k = 0; k < 9; k++) setTimeout(() => bubble(x - 50 + Math.random() * 100, y + 6), k * 70);   // a burst where it stops
      }
    }, 170);
    setTimeout(() => wrap.classList.replace('is-live', 'is-done'), 3600);
  }, 450);

  // a mouse: bubbles rise from the pointer, the fin follows along the waterline
  let last = 0, lastX = null, ripT = 0;
  readPointer(hero, wrap, (x, y, r) => {
    if (x == null || !wrap.classList.contains('is-done')) return;
    const now = performance.now();
    if (now - last > 95 && y < r.height) { last = now; bubble(x + (Math.random() - 0.5) * 12, y, 4 + Math.random() * 9); }
    const target = clamp(x / r.width, 0.04, 0.94);
    if (lastX != null && Math.abs(target - lastX) > 0.002) fin.classList.toggle('is-left', target < lastX);
    lastX = target;
    fin.style.left = `${target * 100}%`;
    if (now - ripT > 260) { ripT = now; ripple(finX()); }
  });
}

/* ---------------------------------------------------------------- the market line (Home) */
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
    pts.push([t * W, y * H]);                          // edge to edge across the photograph
  }
  pts[N][1] = Math.min(pts[N][1], 0.24 * H);           // it closes near its high
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const area = `${line}L${W} ${H}L0 ${H}Z`;
  const ns = 'http://www.w3.org/2000/svg';

  const { wrap } = heroLayer('fx-market');
  wrap.innerHTML = `
    <div class="fx-market__plot">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="${ns}">
        <defs><linearGradient id="fx-market-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#C39A29" stop-opacity=".2"/><stop offset="1" stop-color="#C39A29" stop-opacity="0"/>
        </linearGradient></defs>
        <path class="fx-market__area" d="${area}" fill="url(#fx-market-fill)"/>
        <path class="fx-market__shadow" d="${line}" vector-effect="non-scaling-stroke"/>
        <path class="fx-market__line" d="${line}" vector-effect="non-scaling-stroke"/>
      </svg>
    </div>
    <span class="fx-market__cross"></span>
    <span class="fx-market__dot"></span>`;

  const plot = wrap.querySelector('.fx-market__plot');
  const dot = wrap.querySelector('.fx-market__dot');
  const cross = wrap.querySelector('.fx-market__cross');
  const yAt = x => {                                    // the line's height at x (0..1)
    const f = clamp(x, 0, 1) * N, i = Math.floor(f), k = f - i;
    const a = pts[i], b = pts[Math.min(N, i + 1)];
    return (a[1] + (b[1] - a[1]) * k) / H;
  };
  const place = (el, x) => { el.style.left = `${x * 100}%`; el.style.top = `${yAt(x) * 100}%`; };
  // the line runs to the edge; the dot stops just inside it so it stays whole
  const inset = () => 10 / Math.max(1, wrap.getBoundingClientRect().width);
  const placeDot = x => place(dot, clamp(x, inset(), 1 - inset()));

  if (!animate) { placeDot(1); wrap.classList.add('is-drawn'); return; }

  // plot left to right once, the dot riding the head
  const start = () => {
    const t0 = performance.now(), dur = 2600;
    wrap.classList.add('is-drawing');
    const tick = now => {
      const p = inOutCubic(Math.min(1, (now - t0) / dur));
      plot.style.clipPath = `inset(-10% ${(1 - p) * 100}% -10% 0)`;
      placeDot(p);
      if (p < 1) requestAnimationFrame(tick);
      else { plot.style.clipPath = ''; wrap.classList.remove('is-drawing'); wrap.classList.add('is-drawn'); }
    };
    requestAnimationFrame(tick);
  };
  placeDot(0);
  plot.style.clipPath = 'inset(-10% 100% -10% 0)';
  setTimeout(start, 450);

  // the crosshair: a mouse over the hero reads the line
  if (!fine) return;
  // The dot eases toward the pointer along x only and its height is always read off the line at that x,
  // so however fast the pointer moves it glides along the line and never leaves it
  let raf = 0, last = 0, target = 1, cur = 1;
  const step = now => {
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    cur += (target - cur) * (1 - Math.exp(-dt / 45));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    place(cross, cur);
    placeDot(cur);
    if (cur !== target) raf = requestAnimationFrame(step);
    else { raf = 0; last = 0; }
  };
  const glide = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
  hero.addEventListener('pointermove', e => {
    if (!wrap.classList.contains('is-drawn')) return;
    const r = wrap.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const inside = px >= 0 && px <= 1;
    wrap.classList.toggle('is-reading', inside);
    if (inside) { target = px; glide(); }
  });
  hero.addEventListener('pointerleave', () => { wrap.classList.remove('is-reading'); target = 1; glide(); });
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
    el.getClientRects().length && el.querySelector('img, video') && !onScreen(el));
  for (const host of hosts) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const w = host.getBoundingClientRect().width;
    const n = clamp(Math.round(w / 52), 5, 16);
    const b = document.createElement('div');
    b.className = 'fx-bars'; b.setAttribute('aria-hidden', 'true');
    const rand = rng(hash(host.querySelector('img, video').getAttribute('src') || ''));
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


/* ---------------------------------------------------------------- films: muted, looping clips play while
   on screen and rest off it; with reduced motion (or motion off) they hold on their poster frame */
function films() {
  const vids = [...document.querySelectorAll('main video')];
  if (!vids.length) return;
  if (!live) {
    vids.forEach(v => { v.removeAttribute('autoplay'); v.pause(); });
    return;
  }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (v.preload === 'none') v.preload = 'auto';
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else v.pause();
    }
  }, { threshold: 0.2 });
  vids.forEach(v => { v.muted = true; io.observe(v); });
}

/* ---------------------------------------------------------------- start (last, so every helper above is defined) */
const safe = (name, fn) => { try { fn(); } catch (e) { console.warn(`flair.js: ${name}`, e); } };

safe('films', films);
if (!off) safe('hero', () => heroFx(live));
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
