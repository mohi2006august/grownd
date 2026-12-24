// Home page only: starts the 3D flask and wires up its buttons.
const hero = document.querySelector('[data-hero]');
const controls = hero.querySelector('.lab-controls');
const status = hero.querySelector('[data-lab-status]');
const pause = hero.querySelector('[data-lab-pause]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function showStill() {
  hero.classList.remove('is-live');
  controls.hidden = true;
  const img = new Image(900, 1200);
  img.src = '/img/flask.webp'; img.alt = ''; img.className = 'hero-still';
  hero.append(img);
}

try {
  // Let the page finish loading first, so the headline and links are never held up by the 3D code.
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  if (navigator.connection?.saveData) throw new Error('Data saver is on');
  const { createLab } = await import('./hero-lab.js');
  const lab = createLab(hero.querySelector('canvas'), {
    reducedMotion,
    onChange(count) {
      status.textContent = [
        'Add a drop, see what grows', 'It’s growing. Try another colour', 'One more drop…',
      ][count] ?? 'It flowered into an atom!';
      reset.hidden = count < 3;
    },
  });

  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'lab-reset'; reset.textContent = 'Start again'; reset.hidden = true;
  pause.before(reset);
  reset.addEventListener('click', () => { lab.reset(); controls.querySelector('[data-drop]').focus(); });
  controls.querySelectorAll('[data-drop]').forEach((b) => b.addEventListener('click', () => lab.addDrop(b.dataset.drop)));

  pause.hidden = reducedMotion;
  pause.addEventListener('click', () => {
    const paused = pause.getAttribute('aria-pressed') !== 'true';
    pause.setAttribute('aria-pressed', paused);
    lab.setPlaying(!paused);
  });
  hero.querySelector('canvas').addEventListener('webglcontextlost', showStill, { once: true });
  controls.hidden = false;
  hero.classList.add('is-live');
} catch (error) {
  console.warn('3D hero unavailable, showing the still image instead.', error);
  showStill();
}
