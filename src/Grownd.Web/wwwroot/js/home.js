// The film at the top of the home page. It is fetched after everything else, plays while it is in sight and goes on where it stopped.
const opening = document.querySelector('.opening'), film = opening.querySelector('video'), button = opening.querySelector('.pause');
const { saveData, effectiveType } = navigator.connection ?? {};
let wanted = !(matchMedia('(prefers-reduced-motion: reduce)').matches || saveData || /2g/.test(effectiveType)), complete = false, inSight = true;

async function update() {
  button.setAttribute('aria-pressed', !wanted);
  if (!wanted || !complete || !inSight) return film.pause();
  try { await film.play(); } catch ({ name }) {
    if (name !== 'AbortError') { wanted = false; update(); } // it can't, for example on a phone that saves its battery. The button tries again
  }
}
button.setAttribute('aria-pressed', !wanted); film.hidden = button.hidden = false;
button.addEventListener('click', () => { wanted = !wanted; complete = true; update(); });
new IntersectionObserver((news) => { inSight = news.at(-1).isIntersecting; update(); }, { rootMargin: '-12% 0px' }).observe(opening);
addEventListener('pageshow', () => { complete = true; update(); }); // the page is complete, or the Back button has brought it back
document.addEventListener('visibilitychange', update); // phones stop a film while they show something else
film.lastElementChild.addEventListener('error', () => { button.hidden = true; }); // the film can't be loaded, so there is nothing to pause

// The sky behind the words is dark between these seconds of the film, and they are white then.
const night = film.addTextTrack('metadata');
night.addCue(new VTTCue(5.42, 11.15, ''));
night.addEventListener('cuechange', () => opening.classList.toggle('is-night', night.activeCues.length > 0));

// A phone or tablet that is turned needs the other film. It starts from the beginning, which is what the picture under it shows.
matchMedia(film.querySelector('source').media).addEventListener('change', () => { opening.classList.remove('is-night'); film.load(); update(); });
