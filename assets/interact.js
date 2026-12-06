/*
  AZSIC — interact.js: the sitewide interaction layer (styles in interact.css).
  Load once, after motion.js:  <script type="module" src="assets/interact.js"></script>

  - scroll reveals: headings rise word by word, text and cards fade up in a short stagger,
    photographs open like a curtain; anything already on screen at load is left alone
  - a gold reading-progress line, and a nav that steps aside while reading down
  - a gold light that follows the pointer across cards; buttons lean toward the pointer
  - the judging points count up once when they come into view

  Nothing runs under prefers-reduced-motion, <html data-motion="off">, or in a headless check
  (the layout checker measures the finished page). Text is never changed: words are only wrapped
  in spans, and every number ends on its own text.
*/
const html = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const headless = /HeadlessChrome/.test(navigator.userAgent) && html.dataset.motion !== 'live';
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

if (!reduced && !headless && html.dataset.motion !== 'off') {
  html.classList.add('ix');
  reveals();
  progressAndNav();
  countUps();
  if (fine) { glows(); magnets(); }
}

/* ---------------------------------------------------------------- reveals */
function reveals() {
  const BLOCK = [
    '.card', '.panel', '.tile', '.step', '.judge', '.comp', '.split-photo', '.frame', '.portrait',
    '.logo-panel', '.form-panel', '.rows > li', '.units > li', '.questions > li', '.contacts > *',
    '.location', '.bio__impact', '.person', '.score-head', '.statement', 'blockquote', '.btn-row', '.pill',
  ].join(',');
  const TEXT = 'h2, h3, h4, p, .btn, .link, .eyebrow, .facts';
  const PHOTO = '.split-photo, .frame, .portrait';

  const scopes = [...document.querySelectorAll('main > section:not(.hero), .site-foot')];
  const items = [];
  for (const scope of scopes) {
    if (scope.matches('[data-moment]')) continue;
    for (const el of scope.querySelectorAll(`${BLOCK}, ${TEXT}`)) {
      if (el.closest('[data-moment], .sheet, [popover], .nav')) continue;
      const parentBlock = el.parentElement.closest(BLOCK);
      if (parentBlock && scope.contains(parentBlock)) continue;          // its card reveals it
      if (!el.matches(BLOCK) && el.parentElement.closest(TEXT) && scope.contains(el.parentElement.closest(TEXT))) continue;
      if (!el.getClientRects().length) continue;                          // hidden at this size
      items.push(el);
    }
  }

  const vh = innerHeight;
  const io = new IntersectionObserver(entries => {
    const shown = entries.filter(e => e.isIntersecting).map(e => e.target)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    shown.forEach((el, i) => {
      io.unobserve(el);
      el.style.setProperty('--d', `${Math.min(i * 85, 510)}ms`);
      requestAnimationFrame(() => el.classList.add('rv-in'));
      // once in, the element goes back to plain: hover states and the kit's motion own it again
      const done = () => {
        el.classList.remove('rv', 'rv-in', 'rv--photo');
        el.style.removeProperty('--d');
      };
      setTimeout(done, 1900 + Math.min(i * 85, 510));
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

  for (const el of items) {
    const r = el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) continue;                             // on screen at load: leave it
    if (el.matches(PHOTO) && el.querySelector('img')) continue;           // flair.js opens photographs (bar chart)
    if (el.tagName === 'H2') splitWords(el);
    el.classList.add('rv');
    io.observe(el);
  }
}

/* wrap each word of a heading in a mask: the text stays exactly as written */
function splitWords(h) {
  let i = 0;
  const walk = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        if (parts.every(p => !p.trim())) continue;
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (!part.trim()) { frag.append(document.createTextNode(part)); continue; }
          const w = document.createElement('span'); w.className = 'ix-w';
          const wi = document.createElement('span'); wi.className = 'ix-wi'; wi.style.setProperty('--i', i++);
          wi.textContent = part; w.append(wi); frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child);
      }
    }
  };
  walk(h);
  h.classList.add('ix-words');
}

/* ---------------------------------------------------------------- progress line and nav */
function progressAndNav() {
  const bar = document.createElement('div');
  bar.className = 'ix-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  const nav = document.querySelector('.nav');
  let last = scrollY, ticking = false;
  const update = () => {
    ticking = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.scale = `${max > 0 ? Math.min(1, y / max) : 0} 1`;
    if (nav) {
      nav.classList.toggle('ix-nav-solid', y > 8);
      const menuOpen = nav.classList.contains('is-open') || nav.classList.contains('m-menu-open') || document.querySelector('.sheet:popover-open');
      if (y > last + 6 && y > 320 && !menuOpen) nav.classList.add('ix-nav-hide');
      else if (y < last - 6 || y <= 320) nav.classList.remove('ix-nav-hide');
    }
    last = y;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* ---------------------------------------------------------------- numbers that count up */
function countUps() {
  const targets = document.querySelectorAll('.judge__pts, .score-head > span');
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const num = e.target.querySelector('.ix-num');
      const end = Number(num.dataset.end), t0 = performance.now(), dur = 1100;
      const tick = now => {
        const p = Math.min(1, (now - t0) / dur);
        num.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick); else num.textContent = num.dataset.text;
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  for (const el of targets) {
    const node = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && /\d/.test(n.textContent));
    if (!node) continue;
    const m = node.textContent.match(/^(\s*)(\d+)(.*)$/s);
    if (!m) continue;
    const span = document.createElement('span');
    span.className = 'ix-num'; span.dataset.end = m[2]; span.dataset.text = m[2]; span.textContent = m[2];
    node.replaceWith(document.createTextNode(m[1]), span, document.createTextNode(m[3]));
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) continue;                    // on screen at load: leave it
    span.style.minWidth = `${span.getBoundingClientRect().width}px`;      // nothing beside it moves
    span.textContent = '0';
    io.observe(el);
  }
}

/* ---------------------------------------------------------------- a gold light on cards */
function glows() {
  const cards = document.querySelectorAll('.comp, .judge, .step, .officer, .form-panel, .bio__impact, .contacts > *, main .panel, main .card');
  for (const card of cards) {
    if (card.querySelector(':scope > .ix-glow')) continue;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    const glow = document.createElement('span');
    glow.className = 'ix-glow'; glow.setAttribute('aria-hidden', 'true');
    card.append(glow); card.classList.add('ix-host');
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      glow.style.setProperty('--mx', `${e.clientX - r.left}px`);
      glow.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
}

/* ---------------------------------------------------------------- buttons lean toward the pointer */
function magnets() {
  const ease = 'cubic-bezier(.2,.7,.2,1)';
  for (const btn of document.querySelectorAll('.btn')) {
    let anim;
    const to = (x, y, d) => {
      anim = btn.animate([{ translate: `${x}px ${y}px` }], { duration: d, easing: ease, fill: 'forwards' });
    };
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      to(dx * 6, dy * 4, 200);
    });
    btn.addEventListener('pointerleave', () => to(0, 0, 450));
  }
}
