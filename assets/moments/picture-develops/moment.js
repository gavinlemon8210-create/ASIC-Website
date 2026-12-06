/* picture-develops (film look): one large photograph comes up once, in 1.6 s, out of a faint grey
   print, darks first, then colour, when half of it is on screen. Runs on a phone; under reduced
   motion the photograph simply stands. Host: the photograph's frame. */
export const phone = true;
export function mount(host, lib) {
  if (lib.reduced() || !('IntersectionObserver' in window)) { host.classList.add('is-developed'); return; }
  host.classList.add('pd-wait');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { host.classList.add('is-developed'); io.disconnect(); } });
  }, { threshold: 0.5 });
  io.observe(host);
}
