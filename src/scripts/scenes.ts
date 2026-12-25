/**
 * The home page opening. It works like a WhatsApp Status: each bar fills, then the
 * next product takes over. Hold to pause, swipe to move on, tap to open the product.
 */
const root = document.querySelector<HTMLElement>('[data-scenes]');
const header = document.querySelector<HTMLElement>('.top')!;
const theme = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!;
/** The phone's own browser bar follows the header. */
const tint = () => { theme.content = document.body.classList.contains('past') ? '#ffffff' : document.body.style.getPropertyValue('--a').trim(); };
if (root && document.body.classList.contains('scened')) {
  // Once the opening has scrolled away, the header goes back to white.
  new IntersectionObserver(([e]) => { document.body.classList.toggle('past', !e.isIntersecting); tint(); }, { rootMargin: `-${header.offsetHeight}px 0px 0px` }).observe(root);
}
if (root && root.querySelectorAll('.shot').length > 1) {
  const shots = [...root.querySelectorAll<HTMLElement>('.shot')];
  const bars = [...root.querySelectorAll<HTMLElement>('.bars b')];
  const names = [...root.querySelectorAll<HTMLElement>('.now a')];
  const says = [...root.querySelectorAll<HTMLElement>('.say')];
  /** Time to notice the new slide, then read its words at an easy 4 a second. */
  const stay = says.map((el) => Math.max(6000, 1500 + el.innerText.trim().split(/\s+/).length * 250));
  let at = 0;
  let fill: Animation | undefined;
  let held = false;
  let latest = 0;
  let seen = true;
  const pace = () => { if (held || !seen || document.hidden) fill?.pause(); else fill?.play(); };
  const load = async (i: number) => {
    shots[i].hidden = false;
    const img = shots[i].querySelector('img')!;
    img.loading = 'eager';
    await img.decode().catch(() => {});
  };
  function run() {
    bars.forEach((b, i) => { b.style.transform = `scaleX(${i < at ? 1 : 0})`; });
    fill?.cancel();
    fill = bars[at].animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, { duration: stay[at], fill: 'forwards' });
    fill.onfinish = () => go(at + 1);
    pace();
    load((at + 1) % shots.length);
  }
  async function go(i: number) {
    const to = (i + shots.length) % shots.length;
    const mine = ++latest;
    await load(to);
    if (mine !== latest) return;
    at = to;
    [shots, names, says].forEach((set) => set.forEach((el, k) => { el.classList.toggle('on', k === to); el.inert = k !== to; }));
    document.body.style.setProperty('--a', shots[to].dataset.a!);
    document.body.style.setProperty('--b', shots[to].dataset.b!);
    document.body.classList.toggle('light', 'light' in shots[to].dataset);
    tint();
    run();
  }
  let x = 0;
  let y = 0;
  let swiped = false;
  const hold = (on: boolean) => { held = on; pace(); };
  root.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; swiped = false; hold(true); });
  root.addEventListener('pointerup', (e) => {
    hold(false);
    const dx = e.clientX - x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - y)) { swiped = true; go(at + (dx < 0 ? 1 : -1)); }
  });
  for (const t of ['pointercancel', 'pointerleave']) root.addEventListener(t, () => hold(false));
  root.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true);
  root.addEventListener('dragstart', (e) => e.preventDefault());
  root.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) hold(true); });
  root.addEventListener('focusout', () => hold(false));
  document.addEventListener('visibilitychange', pace);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; pace(); }, { threshold: 0.3 }).observe(root);
  run();
}
