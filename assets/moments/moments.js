/* AZSIC moments loader, built by hand in the shape of the taste-skill kit's assets/moments/moments.js
   (the lite skill package ships without the moments folder). system.js imports this when the page
   holds a [data-moment]; each id loads ./<id>/moment.js once, mounts it on its host and marks the
   host data-moment-mounted (or data-moment-failed with the reason). */
const base = new URL('./', import.meta.url);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function mountAll() {
  const hosts = [...document.querySelectorAll('[data-moment]')];
  await Promise.all(hosts.map(async (host) => {
    if (host.hasAttribute('data-moment-mounted')) return;
    const id = (host.getAttribute('data-moment') || '').trim();
    try {
      const mod = await import(new URL(`${id}/moment.js`, base).href);
      mod.mount(host, { reduced: still });
      if (still()) host.setAttribute('data-moment-still', 'reduced');
      host.setAttribute('data-moment-mounted', '');
    } catch (e) {
      host.setAttribute('data-moment-failed', String(e && e.message || e).slice(0, 120));
    }
  }));
}

export const ready = mountAll();
export default { ready };
