/**
 * Slideshows. Every one plays by itself while it is on screen. Swiping is the
 * browser's own scrolling; this adds arrows, dots and thumbnails. Touching or
 * pointing at a slideshow holds it for a moment; choosing a picture keeps it there.
 * People who ask for less motion get a fade instead of a slide.
 */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const shown = new Set<HTMLElement>();
const watcher = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? shown.add(e.target as HTMLElement) : shown.delete(e.target as HTMLElement))), { threshold: 0.6 });

/** Resolves once a slide's picture can be shown, so nobody watches a blank slide in. */
const ready = (slide: Element) => {
  const img = slide.querySelector('img');
  if (!img) return Promise.resolve();
  img.loading = 'eager';
  return img.decode().catch(() => {});
};

function setup(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('.slides-track')!;
  const slides = [...track.children] as HTMLElement[];
  const marks = [...root.querySelectorAll<HTMLElement>('.dots i, [data-to]')];
  let at = 0;
  /** The latest move wins: an older one still waiting for its picture gives up. */
  let latest = 0;
  let goal = 0;
  const mark = () => {
    const i = Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth));
    if (i === at) return;
    at = i;
    marks.forEach((m, k) => { m.classList.toggle('on', k === i); if (m.dataset.to) { if (k === i) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current'); } });
  };
  track.addEventListener('scroll', mark, { passive: true });
  async function show(i: number) {
    const to = (i + slides.length) % slides.length;
    const mine = ++latest;
    goal = to;
    await ready(slides[to]);
    if (mine !== latest) return;
    const left = to * track.clientWidth;
    if (Math.abs(to - at) === 1 && !calm.matches) return track.scrollTo({ left, behavior: 'smooth' });
    // Jumps, and going round from last to first, fade instead of racing through every picture.
    await track.animate({ opacity: [1, 0] }, { duration: 160, fill: 'forwards' }).finished;
    if (mine !== latest) return;
    track.scrollTo({ left, behavior: 'instant' });
    track.getAnimations().forEach((a) => a.cancel());
    track.animate({ opacity: [0, 1] }, { duration: 260 });
  }

  let last = 0;
  /** True while a move is still on its way, so quick taps on an arrow add up. */
  const moving = () => performance.now() - last < 600;
  let chosen = false;
  let over = false;
  let until = 0;
  const hold = () => { until = Date.now() + 5000; };
  track.addEventListener('pointerdown', hold);
  track.addEventListener('touchmove', hold, { passive: true });
  root.addEventListener('pointerenter', (e) => { over = e.pointerType === 'mouse'; });
  root.addEventListener('pointerleave', () => { over = false; });
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go], [data-to]');
    if (!b) return;
    e.preventDefault();
    chosen = true;
    const to = b.dataset.to ? Number(b.dataset.to) : (moving() ? goal : at) + Number(b.dataset.go);
    last = performance.now();
    show(to);
  });
  if (slides.length < 2) return;
  watcher.observe(root);
  const next = () => {
    if (chosen || over || Date.now() < until || document.hidden || !shown.has(root) || root.querySelector(':focus-visible')) return false;
    show(at + 1);
    return true;
  };
  if ('turns' in root.dataset) queue.push(next);
  else setInterval(next, 4000);
}
/** Product cards take turns, so a page of them never moves all at once. */
const queue: (() => boolean)[] = [];
document.querySelectorAll<HTMLElement>('[data-slides]').forEach(setup);
let turn = 0;
if (queue.length) setInterval(() => {
  for (let n = 0; n < queue.length; n++) if (queue[turn++ % queue.length]()) break;
}, 1500);
