/* word-highlight: one statement in its own section lights up word by word as that section crosses
   the screen (scroll, transform-free: only the colour of words moves). Runs on a phone; under
   reduced motion every word is ink. Host: the section; its .statement holds the words. */
export const phone = true;
export function mount(host, lib) {
  const text = host.querySelector('.statement');
  if (!text) return;
  const words = [];
  (function split(node) {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement('span');
          s.className = 'w';
          s.textContent = part;
          words.push(s);
          frag.appendChild(s);
        });
        child.parentNode.replaceChild(frag, child);
      } else if (child.nodeType === 1) split(child);
    });
  })(text);
  host.classList.add('wh-live');
  if (lib.reduced()) { words.forEach((w) => w.classList.add('is-lit')); return; }
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = host.getBoundingClientRect(), vh = innerHeight;
    // 0 when the section's top is at 85% of the screen, 1 when it reaches 15%
    const p = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (vh * 0.7)));
    const lit = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
  };
  const on = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', on, { passive: true });
  addEventListener('resize', on);
  update();
}
