// Home page only: runs the 3D scroll story and wires up its buttons.
const story = document.querySelector('[data-story]');
const canvas = story.querySelector('canvas');
const controls = story.querySelector('.lab-controls');
const shapes = [...controls.querySelectorAll('[data-shape]')];
const pause = story.querySelector('[data-lab-pause]');
const night = story.querySelectorAll('.night, .night-floor');
const scenes = [...story.querySelectorAll('[data-scene]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without 3D, or with reduced motion, the story is an ordinary page: a hero, then three captions.
const pinned = !reducedMotion && !navigator.connection?.saveData;
story.classList.toggle('pinned', pinned);

function showStill() {
  story.classList.remove('is-live', 'pinned');
  scenes.forEach((s) => { s.style.opacity = ''; s.inert = false; });
  night.forEach((n) => { n.style.opacity = ''; });
  controls.hidden = pause.hidden = true;
  const img = new Image(1260, 1680);
  img.src = '/img/flask.webp'; img.alt = ''; img.className = 'hero-still';
  story.querySelector('.stage').append(img);
}

// When each scene fades in and out, as a share of the scroll through the story.
const windows = [[-1, -0.5, 0.05, 0.14], [0.2, 0.28, 0.42, 0.48], [0.49, 0.56, 0.64, 0.7], [0.82, 0.89, 2, 3]];
const ramp = (x, a, b) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

try {
  // Let the page finish loading first, so the headline and links are never held up by the 3D code.
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  if (navigator.connection?.saveData) throw new Error('Data saver is on');
  const { createLab, nightAt } = await import('./hero-lab.js');
  const scrolled = () => (story.classList.contains('pinned') ? Math.min(Math.max(scrollY / (story.offsetHeight - innerHeight), 0), 1) : 0);
  const lab = createLab(canvas, {
    reducedMotion,
    startAt: scrolled(),
    onChange(shape) { shapes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.shape === shape)); },
  });
  const fade = (el, amount) => { el.style.opacity = amount; el.inert = amount < 0.5; };
  const onScroll = () => {
    if (!story.classList.contains('pinned')) return;
    const p = scrolled();
    scenes.forEach((scene, i) => {
      const [a, b, c, d] = windows[i], amount = ramp(p, a, b) * (1 - ramp(p, c, d));
      fade(scene, amount);
      if (i) scene.style.transform = `translateY(${(1 - ramp(p, a, b)) * 36 - ramp(p, c, d) * 36}px)`;
    });
    fade(controls, 1 - ramp(p, 0.03, 0.09));
    night.forEach((n) => { n.style.opacity = nightAt(p); });
    story.classList.toggle('is-night', nightAt(p) > 0.5);
    lab.scrollTo(p);
  };

  shapes.forEach((b) => b.addEventListener('click', () => lab.choose(b.dataset.shape)));
  pause.hidden = reducedMotion;
  pause.addEventListener('click', () => {
    const paused = pause.getAttribute('aria-pressed') !== 'true';
    pause.setAttribute('aria-pressed', paused);
    lab.setPlaying(!paused);
  });
  canvas.addEventListener('webglcontextlost', showStill, { once: true });
  controls.hidden = false;
  story.classList.add('is-live');
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
} catch (error) {
  console.warn('3D hero unavailable, showing the still image instead.', error);
  showStill();
}
