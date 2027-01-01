// The miniature city at the top of the home page.
//   It grows out of the ground when the page opens. Scrolling then takes it through one day: the sun sets, the lights come on and the rocket lifts off. Scrolling back up brings the day back.
// Every part is a finished picture that only slides, scales or fades. The scroll moves the daylight here; site.css does the growing, the lights and the launch, so the browser can run those by itself.
const opening = document.querySelector('.opening'), stage = opening.querySelector('.stage'), city = stage.querySelector('.city'), button = stage.querySelector('.pause');
const the = (name) => city.querySelector(`.${name}`), all = (selector) => [...city.querySelectorAll(selector)];
const wait = (ms) => new Promise((done) => setTimeout(done, ms)), frames = async (n = 1) => { while (n--) await new Promise(requestAnimationFrame); };

/* ---------- arriving ---------- */
// The headline comes with the page. Now it is the turn of the ground, and then of everything that stands on it.
// Each thing grows once its own pictures are complete, so nothing is ever half-drawn. When they all come quickly they start together, and --wait sets the order.
const things = all('.mark').filter((thing) => thing.getClientRects().length); // without those that an upright window leaves out
const complete = (thing) => Promise.allSettled([...thing.querySelectorAll('img')].map((img) => { img.loading = 'eager'; return img.decode(); }));
const arrived = (async () => {
  const ground = things.filter((thing) => thing.matches('.strip'));
  await Promise.race([Promise.all(ground.map(complete)), wait(3000)]);
  const ready = things.map(complete), start = Promise.race([Promise.all(ready), wait(600)]);
  things.forEach((thing, i) => Promise.all([ready[i], start]).then(() => thing.classList.add('up')));
  await Promise.all(ready);
})();

/* ---------- the day ---------- */
const between = (from, to) => (p) => { const t = Math.min(Math.max((p - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); }; // from 0 to 1 while the scroll runs from one point to the other
const sunset = between(0, 0.44), dusk = between(0.04, 0.34), dark = between(0.08, 0.52), night = between(0.3, 0.52), moonrise = between(0.46, 0.92), moonlight = between(0.46, 0.56);
// Above the second number it happens, below the first it is undone: the words turn white, and the lights come on. The gap keeps them from flickering when someone stops right there.
const WORDS = [0.345, 0.36], LIGHTS = [0.44, 0.52];

// A mouse wheel moves the page in jumps. The scene follows it like a weight on a soft spring, so it glides instead.
function glide() {
  let speed = 0;
  return { value: 0, target: 0, step(dt, ease) {
    const k = 2 / ease, x = k * dt, soft = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), gap = this.value - this.target, push = (speed + k * gap) * dt;
    speed = (speed - k * push) * soft; this.value = this.target + (gap + push) * soft;
    if (Math.abs(this.value - this.target) > 2e-5 || Math.abs(speed) > 1e-4) return true;
    this.value = this.target; speed = 0; return false;
  } };
}
const scroll = glide(), mouse = { x: glide(), y: glide() }, touch = matchMedia('(pointer: coarse)').matches;
const planes = all('.plane').map((plane) => [plane, Number(plane.dataset.depth)]), darks = city.getElementsByClassName('dark');
const show = (el, value) => { el.style.opacity = value.toFixed(3); };
let way = 0, ahead = 0, height = 0, drawn = -1, white = false, lit = false;
function draw() {
  const p = scroll.value, x = mouse.x.value * 30, y = mouse.y.value * 10 + p * height * 0.02;
  planes.forEach(([plane, depth]) => { plane.style.transform = `translate(${(x * depth).toFixed(2)}px, ${(y * depth).toFixed(2)}px) scale(${(1 + 0.05 * p * depth).toFixed(5)})`; });
  if (p === drawn) return;
  drawn = p;
  show(the('dusk'), dusk(p)); show(the('night-sky'), night(p)); show(the('stars'), night(p));
  the('sun').style.transform = `translateY(calc(${sunset(p).toFixed(4)} * var(--way)))`;
  the('moon').style.transform = `translateY(calc(${(1 - moonrise(p)).toFixed(4)} * var(--way)))`; show(the('moon'), moonlight(p));
  [...darks].forEach((el, i) => show(el, p > 0.08 + i * 0.0015 ? dark(p) : 0)); // one after another, because starting to show them all at once would hold up a frame
  all('.drifting').forEach((cloud) => show(cloud, 1 - 0.86 * dark(p)));
  white = p > WORDS[white ? 0 : 1]; opening.classList.toggle('is-dusk', white);
  lit = p > LIGHTS[lit ? 0 : 1]; opening.classList.toggle('is-lit', lit);
}

const time = () => (way ? Math.min(Math.max((scrollY - ahead) / way, 0), 1) : 0);
let frame = 0, last = 0;
function tick(now) {
  const dt = Math.min(Math.max(now - last, 1), 50) / 1000; last = now;
  const moving = [scroll.step(dt, touch ? 0.09 : 0.2), mouse.x.step(dt, 0.5), mouse.y.step(dt, 0.5)].includes(true);
  draw(); frame = moving ? requestAnimationFrame(tick) : 0;
}
function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

function measure() {
  way = opening.offsetHeight - stage.offsetHeight; height = city.offsetHeight; // no way: this window leaves the city as it is by day
  ahead = way ? Math.max(stage.offsetHeight - way / 1.2 - parseFloat(getComputedStyle(city).bottom), 0) : 0; // with very large letters the stage is higher than the window. Its lower end comes first then, and the evening after it
  stage.style.top = `${-ahead}px`;
  scroll.value = scroll.target = time(); drawn = -1; draw();
}

/* ---------- light ---------- */
// The evening sky and the stars are painted here, once and small, so that fading them in later is no work at all. Paintings are measured in shares of their canvas: (0.5, 0.5) is the middle.
const settled = async (canvas) => (await createImageBitmap(canvas)).close(); // makes the browser do the drawing now, not when it first shows
function paintSky() {
  for (const [name, colours, ...light] of [
    ['dusk', [[0, '#7c95d1'], [0.14, '#8099d4'], [0.58, '#859dd8'], [0.8, '#b6c5ef'], [1, '#9fd3d3']], '232 238 255', 0.9, 0.7, 0.84, 0.46, 0.28], // even behind the words, so that one moment suits all of them for the change from navy to white
    ['night-sky', [[0, '#071b2e'], [0.62, '#10364f'], [1, '#16505c']], '31 104 120', 1, 0.58, 0.62, 0.6, 0.55],
  ]) {
    const canvas = Object.assign(the(name), { width: 160, height: 256 }), pen = canvas.getContext('2d'), [rgb, strength, x, y, rx, ry] = light; pen.scale(160, 256);
    const fill = (colours, blend) => { colours.forEach(([at, colour]) => blend.addColorStop(at, colour)); pen.fillStyle = blend; };
    fill(colours, pen.createLinearGradient(0, 0, 0, 1)); pen.fillRect(0, 0, 1, 1);
    pen.translate(x, y); pen.scale(rx, ry); fill([[0, `rgb(${rgb} / ${strength})`], [1, `rgb(${rgb} / 0)`]], pen.createRadialGradient(0, 0, 0, 0, 0, 1)); pen.fillRect(-1, -1, 2, 2);
  }
  // Stars are spread evenly but not neatly. None sits among the words, where it could pass for a full stop, or behind the menu bar, where it would look like dust.
  const box = stage.getBoundingClientRect(), chance = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
  const clear = [...stage.querySelectorAll('.wrap > *'), document.querySelector('.site-header .wrap')].map((el) => el.getBoundingClientRect()).map((r) => [r.left - 14, r.top - box.top - 14, r.right + 14, r.bottom - box.top + 14]);
  const canvas = Object.assign(the('stars'), { width: box.width, height: box.height }), pen = canvas.getContext('2d');
  for (let n = 1; n <= 110; n++) {
    const x = ((n * 0.75488 + 0.1 * chance(n)) % 1) * box.width, y = ((n * 0.56984 + 0.1 * chance(n + 0.5)) % 1) * box.height * 0.72;
    if (clear.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom)) continue;
    pen.fillStyle = ['#fff', '#d8e6ff', '#e9ffd9b0', '#ffffff90'][n % 4]; pen.beginPath(); pen.arc(x, y, 0.75 + [0, 0.3, 0, 0.8, 0.5][n % 5], 0, 7); pen.fill();
  }
}
// The pictures of the night. Left to itself the browser unpacks a picture the first time it shows, and a frame arrives late.
// So each is unpacked in the background, drawn once at the size this screen shows it, and after that only faded.
async function lay(canvas, img, look) {
  const name = img.currentSrc.replace('.webp', `-${look}.webp`), width = Math.min(Math.round(img.offsetWidth * devicePixelRatio * 1.05), img.naturalWidth), first = !canvas.dataset.name;
  if (!width || (canvas.dataset.name === name && canvas.width > width * 0.9)) return; // this window leaves it out, or it is there already
  const sent = await fetch(name), picture = await createImageBitmap(await sent.blob()), pen = canvas.getContext('2d');
  canvas.dataset.name = name; canvas.width = width; canvas.height = Math.round((picture.height * width) / picture.width);
  pen.imageSmoothingQuality = 'high'; pen.drawImage(picture, 0, 0, canvas.width, canvas.height); picture.close(); await settled(canvas);
  if (first && drawn > 0.1) canvas.animate({ opacity: [0, getComputedStyle(canvas).opacity] }, 600); // it is dark already: catch up gently
}
async function nightfall() {
  const jobs = { dark: [], lights: [] };
  for (const img of all('[data-night]')) img.parentElement.after(...img.dataset.night.split(' ').map((look) => {
    const canvas = Object.assign(document.createElement('canvas'), { className: look === 'dark' ? 'dark' : 'lamps' }); jobs[look].push([canvas, img, look]); return canvas;
  }));
  const layAll = async () => { for (const job of [...jobs.dark, ...jobs.lights]) { await lay(...job).catch(() => {}); await frames(); } }; // one at a time
  drawn = -1; draw(); await layAll();
  // A turned phone shows other pictures, and a larger window needs larger ones.
  let soon = 0; const again = () => { clearTimeout(soon); soon = setTimeout(layAll, 300); };
  new ResizeObserver(again).observe(city); city.addEventListener('load', again, true);
  // The first time anything shows costs the graphics chip a moment too. So everything still to come is shown for a few frames now, too faint to see.
  for (const group of ['.dark, .sky', '.lamps, .moon, .flame, .flash']) {
    const faint = all(group).filter((el) => getComputedStyle(el).opacity === '0'); faint.forEach((el) => el.style.setProperty('opacity', '0.002', 'important')); await frames(3);
    faint.forEach((el) => el.style.removeProperty('opacity')); drawn = -1; draw();
  }
}

/* ---------- putting it together ---------- */
if (!document.documentElement.matches('.still') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  new ResizeObserver(() => { measure(); paintSky(); }).observe(stage);
  addEventListener('scroll', () => {
    const now = time(); if (Math.abs(now - scroll.target) > 0.6) scroll.value = now; // a jump, not a scroll: go straight there
    scroll.target = now; wake();
  }, { passive: true });
  new IntersectionObserver((news) => opening.classList.toggle('is-away', !news.at(-1).isIntersecting)).observe(stage);

  button.hidden = false;
  button.addEventListener('click', () => button.setAttribute('aria-pressed', opening.classList.toggle('is-held')));

  // A mouse shifts the nearer planes a little further than the distant ones. Things are springy if you poke them.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) stage.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (button.ariaPressed === 'false') { mouse.x.target = 0.5 - clientX / innerWidth; mouse.y.target = 0.5 - clientY / innerHeight; wake(); }
  });
  city.addEventListener('click', ({ target }) => target.closest('.grows, .balloon')?.animate([{ transform: 'scale(1)' }, { offset: 0.18, transform: 'scale(1.06, 0.9)' }, { offset: 0.42, transform: 'scale(0.95, 1.07)' }, { offset: 0.64, transform: 'scale(1.025, 0.97)' }, { offset: 0.84, transform: 'scale(0.99, 1.01)' }, { transform: 'scale(1)' }], { duration: 760, easing: 'ease-in-out', composite: 'add' }));

  // The night is fetched once the city stands.
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  await arrived; await wait(200);
  if (way) nightfall();
}
