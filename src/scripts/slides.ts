/**
 * Slideshows. Swiping is the browser's own scrolling; this adds arrows, dots,
 * thumbnails and gentle auto-play. Auto-play stops for good once someone touches
 * a slideshow, and never starts for people who ask for less motion.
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
  const mark = () => {
    const i = Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth));
    if (i === at) return;
    at = i;
    marks.forEach((m, k) => { m.classList.toggle('on', k === i); if (m.dataset.to) { if (k === i) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current'); } });
  };
  track.addEventListener('scroll', mark, { passive: true });
  async function show(i: number) {
    const to = (i + slides.length) % slides.length;
    await ready(slides[to]);
    const left = to * track.clientWidth;
    if (Math.abs(to - at) === 1) return track.scrollTo({ left, behavior: calm.matches ? 'instant' : 'smooth' });
    // Jumps, and going round from last to first, fade instead of racing through every picture.
    if (!calm.matches) await track.animate({ opacity: [1, 0] }, { duration: 160, fill: 'forwards' }).finished;
    track.scrollTo({ left, behavior: 'instant' });
    track.getAnimations().forEach((a) => a.cancel());
    if (!calm.matches) track.animate({ opacity: [0, 1] }, { duration: 260 });
  }

  const pause = root.querySelector<HTMLButtonElement>('[data-pause]');
  let playing = 'auto' in root.dataset && !calm.matches;
  const play = (on: boolean) => {
    playing = on;
    pause?.classList.toggle('off', !on);
    pause?.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
  };
  play(playing);
  pause?.addEventListener('click', () => play(!playing));
  track.addEventListener('pointerdown', () => play(false));
  track.addEventListener('keydown', () => play(false));
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go], [data-to]');
    if (!b) return;
    e.preventDefault();
    play(false);
    show(b.dataset.to ? Number(b.dataset.to) : at + Number(b.dataset.go));
  });
  if (pause) {
    watcher.observe(root);
    setInterval(() => { if (playing && shown.has(root) && !document.hidden) show(at + 1); }, 4500);
  }
}
document.querySelectorAll<HTMLElement>('[data-slides]').forEach(setup);
