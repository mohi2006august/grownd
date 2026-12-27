// Home page only: the miniature city behind the headline, and the story it acts out.
//   The city grows out of the ground.
//   "It starts with a question": two liquids leave their test tubes, and scrolling mixes them.
//   "Then they get stuck in": the mixture fuels the rocket, which hops, falls over and tries again.
//   "And something lights up": night falls, the rocket goes up and the lights come on all over the city.
// Scrolling moves the camera, the liquids and the daylight. Things with weight, like the rocket, move in their own time.
// Everything on screen is a finished picture that only slides, scales or fades, so the browser has very little to do.
const story = document.querySelector('[data-story]'), stage = story.querySelector('.stage'), city = story.querySelector('[data-city]');
const the = (name) => city.querySelector(`[data-${name}]`), all = (selector) => [...city.querySelectorAll(selector)];
const pause = story.querySelector('[data-pause]'), scenes = [...story.querySelectorAll('[data-scene]')], planes = all('[data-depth]').map((plane) => [plane, Number(plane.dataset.depth)]);
const [ground, power, rocket, flight, hop, flame, smoke, flash, teal, lime, mix, film] = ['ground', 'power', 'rocket', 'flight', 'hop', 'flame', 'smoke', 'flash', 'teal', 'lime', 'mix', 'film'].map(the);
const calm = !story.classList.contains('pinned'); // the page decides: less motion or data saver leaves the scene still
const CLOSEST = 2; // how far the camera zooms in, at most
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const frames = async (n = 1) => { while (n--) await new Promise(requestAnimationFrame); };

/* ---------- arriving ---------- */
// Grow once the pictures are here, so nothing pops in half-drawn. A slow connection only waits so long.
Promise.race([Promise.allSettled(all('[data-grow] img[src], .soil > img[src]').map((img) => img.decode())), wait(2000)]).then(() => city.classList.add('up'));

/* ---------- the story, as curves ---------- */
// A smooth curve through points of [scroll, value], where scroll runs from 0 to 1. It never overshoots and its speed never jumps.
function curve(...points) {
  const n = points.length, slope = points.slice(1).map(([x, v], i) => (v - points[i][1]) / (x - points[i][0]));
  const lean = points.map((_, i) => (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0; while (x > points[i + 1][0]) i++;
    const [x0, v0] = points[i], [x1, v1] = points[i + 1], h = x1 - x0, t = (x - x0) / h, s = 1 - t;
    return v0 * s * s * (1 + 2 * t) + v1 * t * t * (3 - 2 * t) + h * t * s * (lean[i] * s - lean[i + 1] * t);
  };
}
// One curve for each column of a table whose first column is the scroll.
const tracks = (rows) => rows[0].slice(1).map((_, i) => curve(...rows.map((row) => [row[0], row[i + 1]])));

// The camera: [scroll, the spot it faces (across, up, in scene units), how close, where on screen that spot sits (across, down)].
// While a caption is up it keeps drifting closer. Between the two experiments it pulls back, so the long way across the city never rushes.
const camera = {
  wide: [[0, 0, 0, 1, 0.5, 1], [0.025, 0.05, 0.02, 1.005, 0.5, 1], [0.18, 2.7, 5.6, 1.8, 0.7, 0.55], [0.33, 2.85, 5.85, 1.94, 0.69, 0.55], [0.39, 4.1, 6, 1.7, 0.63, 0.56], [0.462, 6.5, 5.85, 1.42, 0.5, 0.575], [0.535, 8.95, 5.45, 1.46, 0.365, 0.6], [0.6, 10.2, 5.1, 1.62, 0.3, 0.62], [0.71, 10.4, 5.3, 1.74, 0.29, 0.62], [0.89, 5.4, 0, 1, 0.5, 0.83], [1, 5.4, 0, 1.035, 0.5, 0.83]],
  narrow: [[0, 6.2, 0, 1, 0.5, 1], [0.025, 6.18, 0.02, 1.005, 0.5, 1], [0.18, 2.75, 5.6, 1.8, 0.5, 0.62], [0.33, 2.8, 5.85, 1.94, 0.5, 0.62], [0.462, 6.3, 5.8, 1.5, 0.5, 0.63], [0.6, 10.2, 5.1, 1.66, 0.5, 0.65], [0.71, 10.4, 5.3, 1.76, 0.5, 0.65], [0.89, 6.2, 0, 1, 0.5, 1], [1, 6.2, 0, 1.03, 0.5, 1]],
};
// When each piece of text starts to arrive, is all here, starts to leave, and is gone.
const words = [[-2, -1, 0.045, 0.12], [0.125, 0.19, 0.355, 0.41], [0.55, 0.61, 0.705, 0.755], [0.855, 0.905, 2, 3]].map(([a, b, c, d]) => ({ seen: curve([a, 0], [b, 1], [c, 1], [d, 0]), middle: (b + c) / 2 }));

// The liquids: [scroll, across, up, width, height, how solid]. Each rises through its tube, plumps up in the open air, then they drift together.
const tealPath = tracks([[0.075, 1.265, 5.3, 0.36, 0.42, 0], [0.09, 1.265, 5.45, 0.36, 0.46, 1], [0.125, 1.265, 6.1, 0.38, 0.52, 1], [0.175, 1.2, 7.3, 0.9, 0.94, 1], [0.235, 1.24, 7.42, 0.95, 0.92, 1], [0.29, 2.165, 7.35, 1, 1, 1], [0.293, 2.165, 7.35, 1, 1, 0]]);
const limePath = tracks([[0.09, 4.087, 4.85, 0.36, 0.42, 0], [0.105, 4.087, 5, 0.36, 0.46, 1], [0.14, 4.087, 5.95, 0.38, 0.52, 1], [0.19, 4.15, 7.15, 0.9, 0.94, 1], [0.24, 4.1, 7.28, 0.95, 0.92, 1], [0.29, 3.195, 7.35, 1, 1, 1], [0.293, 3.195, 7.35, 1, 1, 0]]);
const mixPath = tracks([[0.2899, 2.68, 7.35, 1, 1, 0], [0.29, 2.68, 7.35, 1, 1, 1], [0.38, 2.85, 7.6, 1, 1, 1], [0.462, 6.2, 8.9, 0.95, 0.95, 1], [0.535, 9.5, 8.85, 0.9, 0.9, 1], [0.57, 10.15, 7.75, 0.76, 0.8, 1], [0.5929, 10.2, 5.62, 0.3, 0.31, 1], [0.593, 10.2, 5.62, 0.29, 0.29, 0]]);
const stirred = curve([0.288, 0], [0.305, 0.08], [0.39, 0.93], [0.41, 1]), glow = curve([0.365, 0], [0.405, 1], [0.575, 1], [0.59, 0]), trail = curve([0.39, 0], [0.43, 1], [0.6, 1], [0.61, 0]);

const dusk = curve([0.655, 0], [0.765, 1]), night = curve([0.74, 0], [0.835, 1]), dark = curve([0.665, 0], [0.82, 1]);
const sunset = curve([0.5, 0], [0.74, 1]), moonrise = curve([0.755, 0], [0.91, 1]), time = curve([0.04, 0], [0.82, 1]);
const FUELLED = 0.588, TRYING = [0.592, 0.765], NIGHT = [0.79, 0.825]; // night starts at the second, and only ends below the first

/* ---------- drawing one moment of it ---------- */
let W, H, u, cx, shot, faces;
function measure() {
  W = stage.clientWidth; H = stage.clientHeight; u = ground.offsetWidth / 44; cx = Number(getComputedStyle(city).getPropertyValue('--cx'));
  shot = tracks(camera[cx ? 'narrow' : 'wide'].map(([p, x, y, zoom, ...land]) => [p, x, y, Math.log(zoom), ...land]));
  // Where each clock face sits in the drawing of the hands, and how far it is turned away from us.
  const sharp = devicePixelRatio * CLOSEST, corner = getComputedStyle(hands); hands.width = hands.offsetWidth * sharp; hands.height = hands.offsetHeight * sharp;
  faces = all('.dial').map((dial) => { const at = getComputedStyle(dial), { a, b, c, d } = new DOMMatrix(at.transform); return [...[a, b, c, d].map((n) => n * hands.height), ...['left', 'top'].map((side) => (parseFloat(at[side]) - parseFloat(corner[side])) * sharp)]; });
}
let drawn = {};
const changed = (name, value) => drawn[name] !== value && ((drawn[name] = value), true);
const show = (el, value) => { el.style.opacity = value.toFixed(3); };
function put(el, path, p) {
  const [x, y, w, h, solid] = path.map((f) => f(p)); show(el, solid);
  if (solid) el.style.transform = `translate(${(x * u).toFixed(2)}px, ${(-y * u).toFixed(2)}px) scale(${w.toFixed(4)}, ${h.toFixed(4)})`;
  return solid;
}
const drips = all('.drip'), darks = city.getElementsByClassName('dark'), clouds = all('.cloud'), stars = all('[data-stars]'), halo = city.querySelector('.halo'), hands = city.querySelector('.hands');
// The clock runs from ten past ten in the morning to half past seven in the evening. Its hands are drawn, because Chrome has to work much harder to turn something than to slide it.
function tell(hour) {
  const pen = hands.getContext('2d'); pen.resetTransform(); pen.clearRect(0, 0, hands.width, hands.height);
  pen.strokeStyle = '#102f46'; pen.lineCap = 'round'; pen.lineWidth = 0.058;
  for (const face of faces) {
    pen.setTransform(...face); pen.beginPath();
    for (const [length, degrees] of [[0.246, 305 + hour * 280], [0.391, 60 + hour * 3360]]) { const turn = (degrees * Math.PI) / 180; pen.moveTo(0, 0); pen.lineTo(Math.sin(turn) * length, -Math.cos(turn) * length); }
    pen.stroke();
  }
}
function draw(p) {
  const [across, up, close, landX, landY] = shot.map((f) => f(p)), zoom = Math.exp(close);
  const x = (landX - 0.5) * W - (across - cx) * u * zoom + mouse.x.value * 34, y = (landY - 1) * H + up * u * zoom + mouse.y.value * 12;
  planes.forEach(([plane, depth]) => { plane.style.transform = `translate(${(x * depth).toFixed(2)}px, ${(y * depth).toFixed(2)}px) scale(${(1 + (zoom - 1) * depth).toFixed(5)})`; });
  if (!changed('scroll', p)) return;

  scenes.forEach((scene, i) => {
    const seen = words[i].seen(p); if (!changed(`words ${i}`, seen)) return;
    show(scene, seen); if (!i) scene.inert = !seen; // its buttons can't be reached once it has gone
    scene.style.transform = `translateY(${((1 - seen) * (p < words[i].middle ? 40 : -40)).toFixed(2)}px)`;
  });

  put(teal, tealPath, p); put(lime, limePath, p);
  if (put(mix, mixPath, p)) {
    if (changed('film', stirred(p))) turnTo(stirred(p) * 35);
    show(halo, glow(p));
  }
  // The finished mixture leaves a trail of drips: where it was a moment ago, and a moment before that.
  drips.forEach((drip, i) => {
    const seen = trail(p); if (!changed(`drip ${i}`, seen && p)) return;
    show(drip, seen); if (seen) drip.style.transform = `translate(${mixPath[0](p - 0.013 - i * 0.0075) * u}px, ${-mixPath[1](p - 0.013 - i * 0.0075) * u}px) scale(${1 - i * 0.17})`;
  });

  const shade = dark(p), hour = time(p); // it gets dark one picture after another, because starting to show twenty at once would hold up a frame
  if (changed('dusk', dusk(p))) show(the('dusk'), dusk(p));
  if (changed('night', night(p))) for (const el of [the('night'), ...stars]) show(el, night(p));
  if (changed('dark', shade)) { [...darks].forEach((el, i) => show(el, p > 0.665 + i * 0.0006 ? shade : 0)); clouds.forEach((el) => show(el, 1 - 0.88 * shade)); }
  if (changed('sun', sunset(p))) the('sun').style.transform = `translateY(${(sunset(p) * H * 0.8).toFixed(1)}px)`;
  if (changed('moon', moonrise(p))) { show(the('moon'), moonrise(p)); the('moon').style.transform = `translateY(${((1 - moonrise(p)) * H * 0.3).toFixed(1)}px)`; }
  if (changed('time', hour)) tell(hour);

  const { classList } = story, fuelled = p > FUELLED, dim = shade > 0.5;
  if (fuelled !== classList.contains('is-fuelled')) { classList.toggle('is-fuelled', fuelled); if (fuelled) bounce(rocket); }
  if (dim !== classList.contains('is-dusk')) { classList.toggle('is-dusk', dim); shadeSmoke(); }
  const after = p > NIGHT[lit ? 0 : 1]; if (after !== lit) lightUp(after);
  trying = p > TRYING[0] && p < TRYING[1]; if (trying || lit) perform();
}

/* ---------- pictures ---------- */
// Left to itself the browser unpacks a picture the first time it shows, and again whenever the camera zooms, and each time a frame arrives late.
// So every picture is unpacked in the background, drawn once at the largest size this screen will show it, and after that only moved about.
const unpack = async (name) => createImageBitmap(await (await fetch(`/img/city/${name}.webp`)).blob());
const ready = async (canvas) => (await createImageBitmap(canvas)).close(); // makes the browser do the drawing now, not when it first shows
async function settle(img, sent) {
  const canvas = document.createElement('canvas'), bitmap = await createImageBitmap(await sent), size = Math.min(1, (img.offsetWidth * devicePixelRatio * CLOSEST) / bitmap.width);
  canvas.width = Math.round(bitmap.width * size); canvas.height = Math.round(bitmap.height * size);
  const pen = canvas.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  await ready(canvas);
  canvas.className = img.className; canvas.style.cssText = img.style.cssText;
  const [was] = img.getAnimations(); img.replaceWith(canvas);
  if (was) canvas.getAnimations()[0].currentTime = was.currentTime; // carry on from the same moment
  if (img.matches('.dark') && Number(canvas.style.opacity)) canvas.animate({ opacity: [0, canvas.style.opacity] }, 600); // it was already night: catch up gently
}
// The mixing liquids are a flip book of 36 pages, in rows of six. In between two pages, one melts into the next.
// The book is a canvas so that it stays on the graphics chip. A plain picture this size gets sent there again and again.
let pages = null;
function turnTo(at) {
  if (!pages) return;
  const pen = film.getContext('2d'), w = pages.width / 6, h = pages.height / 6, page = Math.min(Math.floor(at), 34);
  if (film.width !== w) { film.width = w; film.height = h; }
  for (const [k, seen, how] of [[page, 1, 'copy'], [page + 1, at - page, 'source-over']]) { pen.globalCompositeOperation = how; pen.globalAlpha = seen; pen.drawImage(pages, (k % 6) * w, Math.floor(k / 6) * h, w, h, 0, 0, w, h); }
}

/* ---------- light ---------- */
// The night sky and every soft light are painted here, once, so that fading one in later is no work at all.
// Paintings are measured in shares of their canvas: (0.5, 0.5) is the middle.
function paint(canvas, w, h, draw) {
  canvas.width = Math.round(w); canvas.height = Math.round(h);
  const pen = canvas.getContext('2d'); pen.scale(canvas.width, canvas.height); draw(pen); return ready(canvas);
}
const fill = (pen, colours, blend) => { colours.forEach(([at, colour]) => blend.addColorStop(at, colour)); pen.fillStyle = blend; };
const disc = (pen, x, y, rx, ry = rx) => { pen.beginPath(); pen.ellipse(x, y, rx, ry, 0, 0, 7); pen.fill(); };
// A round glow of one colour, given as [how far out, how strong].
function shine(pen, rgb, strengths, x = 0.5, y = 0.5, rx = 0.5, ry = rx) {
  pen.save(); pen.translate(x, y); pen.scale(rx, ry);
  fill(pen, strengths.map(([at, a]) => [at, `rgb(${rgb} / ${a})`]), pen.createRadialGradient(0, 0, 0, 0, 0, 1)); disc(pen, 0, 0, 1); pen.restore();
}
// A bead of something luminous, lit from the upper left.
function bead(pen, r, ...colours) {
  const x = 0.5 - 0.22 * r, y = 0.5 - 0.35 * r; fill(pen, colours.map((colour, i) => [i * 0.47 + (i > 1) * 0.06, colour]), pen.createRadialGradient(x, y, 0, x, y, 1.8 * r)); disc(pen, 0.5, 0.5, r);
}
function paintSky() {
  for (const [name, colours, ...light] of [
    ['dusk', [[0, '#34568d'], [0.52, '#7f97d2'], [0.78, '#b9c8f0'], [1, '#9fd3d3']], '226 233 255', [[0, 0.95], [1, 0]], 0.62, 0.78, 0.7, 0.6],
    ['night', [[0, '#071b2e'], [0.62, '#10364f'], [1, '#16505c']], '31 104 120', [[0, 1], [1, 0]], 0.58, 0.62, 0.6, 0.55],
  ]) paint(the(name), 160, 256, (pen) => { fill(pen, colours, pen.createLinearGradient(0, 0, 0, 1)); pen.fillRect(0, 0, 1, 1); shine(pen, ...light); });
  // Stars are spread evenly but not neatly. None sits among the words, where it could pass for a full stop, or behind the menu bar, where it would look like dust.
  const words = scenes.at(-1), bar = document.querySelector('.site-header .wrap'), chance = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
  const clear = [[words, words.parentElement.offsetLeft + words.offsetLeft], [bar, bar.offsetLeft]].map(([el, left]) => [left - 14, el.offsetTop - 14, left + el.offsetWidth + 14, el.offsetTop + el.offsetHeight + 14]);
  stars.forEach((sky, late) => {
    const canvas = sky.firstElementChild, w = (canvas.width = W), h = (canvas.height = H * 0.75), pen = canvas.getContext('2d');
    for (let i = 1; i <= 54; i++) {
      const n = i + late * 60, x = ((n * 0.75488 + 0.1 * chance(n)) % 1) * w, y = ((n * 0.56984 + 0.1 * chance(n + 0.5)) % 1) * h;
      if (clear.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom)) continue;
      pen.fillStyle = ['#fff', '#d8e6ff', '#e9ffd9b0', '#ffffff90'][n % 4]; disc(pen, x, y, 0.75 + [0, 0.3, 0, 0.8, 0.5][n % 5]);
    }
  });
}
// Fireworks: a glow, one burst, and a smaller one of the other colour inside it.
function paintBurst(canvas, sparks) {
  const { burst } = canvas.dataset, size = devicePixelRatio * 1.1;
  return paint(canvas, canvas.offsetWidth * size, canvas.offsetHeight * size, (pen) => {
    shine(pen, burst === 'lime' ? '206 250 150' : '160 240 226', [[0, 0.34], [1, 0]], 0.5, 0.5, 0.42);
    pen.drawImage(sparks[burst], 0, 0, 1, 1); pen.translate(0.5, 0.5); pen.rotate(0.35); pen.scale(0.52, 0.52); pen.drawImage(sparks[burst === 'lime' ? 'aqua' : 'lime'], -0.5, -0.5, 1, 1);
  });
}
// Smoke is white by day and bluish after dark. One puff at a time, a frame apart.
let puff = null;
async function shadeSmoke() {
  for (const canvas of puffs) {
    const pen = canvas.getContext('2d'); pen.globalCompositeOperation = 'copy'; pen.drawImage(puff, 0, 0);
    if (story.classList.contains('is-dusk')) { pen.globalCompositeOperation = 'source-atop'; pen.fillStyle = 'rgb(22 80 92 / 0.25)'; pen.fillRect(0, 0, canvas.width, canvas.height); }
    await frames();
  }
}

/* ---------- gliding ---------- */
// A mouse wheel moves the page in jumps. The scene follows it like a weight on a soft spring, so the camera glides instead.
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
const scrolled = () => (story.classList.contains('pinned') ? Math.min(Math.max(scrollY / (story.offsetHeight - stage.offsetHeight), 0), 1) : 0);
let frame = 0, last = 0;
function tick(now) {
  const dt = Math.min(Math.max(now - last, 1), 50) / 1000; last = now;
  const moving = [scroll.step(dt, touch ? 0.09 : 0.2), mouse.x.step(dt, 0.5), mouse.y.step(dt, 0.5)].includes(true);
  draw(scroll.value); frame = moving ? requestAnimationFrame(tick) : 0;
}
function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
// The slowest things (the wheel, clouds and boat) hold still while the camera moves. It can't be seen, and it makes every frame a fifth lighter.
let still = 0;
function hush() { if (!still) story.classList.add('is-moving'); clearTimeout(still); still = setTimeout(() => { still = 0; story.classList.remove('is-moving'); }, 900); }

/* ---------- acting ---------- */
const acting = new Set();
let playing = true, seen = true, busy = false, trying = false, lit = false, tries = 0, volley = 0, takeoff = [], puffs = [];
function act(el, frames, duration, options) {
  const a = el.animate(frames, { duration, ...options }); acting.add(a);
  a.done = a.finished.catch(() => {}).then(() => { acting.delete(a); });
  return a;
}
const rest = (ms) => act(smoke, [], ms).done;
async function perform() {
  if (busy || !puffs.length) return;
  busy = true;
  while (playing && seen) {
    if (lit) await (takeoff[0].currentTime > 2900 ? firework() : rest(200));
    else if (trying) await attempt();
    else break;
  }
  busy = false;
}
const bounce = (mark, delay = 0) => mark.animate([{ transform: 'scale(1)' }, { offset: 0.18, transform: 'scale(1.06, 0.9)' }, { offset: 0.42, transform: 'scale(0.95, 1.07)' }, { offset: 0.64, transform: 'scale(1.025, 0.97)' }, { offset: 0.84, transform: 'scale(0.99, 1.01)' }, { transform: 'scale(1)' }], { duration: 760, delay, easing: 'ease-in-out', composite: 'add' });

// Smoke: one puff from (x0, y0) to (x1, y1), in units measured from the foot of the rocket. It swells, then shrinks away to nothing.
const unit = () => rocket.offsetWidth / 2.205;
function drift(puff, x0, y0, x1, y1, delay, duration, size = 1) {
  const r = unit(), mid = (a, b, t) => a + (b - a) * t, to = (x, y, s) => `translate(${x * r}px, ${(1 - y) * r}px) scale(${s * size})`;
  act(puff, [[0, x0, y0, 0], [0.16, mid(x0, x1, 0.45), mid(y0, y1, 0.3), 0.74], [0.55, mid(x0, x1, 0.88), mid(y0, y1, 0.75), 1.05], [1, x1, y1, 0]].map(([offset, ...spot]) => ({ offset, opacity: 1, transform: to(...spot) })), duration, { delay, easing: 'cubic-bezier(0.15, 0.6, 0.35, 1)' });
}
// A pose for the rocket: moved, turned about its middle, leaning on its foot, and squashed.
const pose = (r) => (x, y, lean = 0, w = 1, h = 1, spin = 0) => `translate(${x * r}px, ${-y * r}px) translateY(${-2.1 * r}px) rotate(${spin}deg) translateY(${2.1 * r}px) rotate(${lean}deg) scale(${w}, ${h})`;
const shaking = (at, from, to, n) => Array.from({ length: n }, (_, i) => { const k = (0.4 + (i / n) * 0.9) * (i % 2 ? 1 : -1); return { offset: from + ((to - from) * i) / (n - 1), transform: at(0.02 * k, 0, 0.6 * k) }; });

// Two ways to get it wrong. One: it hops, topples and lands on its fins. Two: it goes higher, turns a somersault and lands with a bump.
async function attempt() {
  const at = pose(unit()), hopping = tries++ % 2 === 0, duration = hopping ? 3200 : 3700, first = tries === 1 ? 260 : 0;
  const key = (offset, frame, easing = 'ease-in-out') => ({ offset, transform: at(...frame), easing }), start = { offset: 0, transform: at(0, 0) }, end = { offset: 1, transform: at(0, 0) };
  act(hop, hopping ? [start, ...shaking(at, 0.02, 0.15, 7), key(0.175, [0, 0, 0, 1.05, 0.93], 'cubic-bezier(0.2, 0.7, 0.4, 1)'), key(0.335, [0.04, 1.05, 3, 0.98, 1.03]), key(0.425, [0.1, 0.98, 11], 'cubic-bezier(0.5, 0, 0.9, 0.6)'),
    key(0.545, [0.16, 0, 15], 'ease-out'), key(0.575, [0.14, 0, 12, 1.07, 0.9], 'ease-out'), key(0.66, [0.05, 0.12, -8, 0.98, 1.03]), key(0.74, [0.02, 0, 5, 1.02, 0.98]), key(0.82, [0, 0, -3]), key(0.9, [0, 0, 1.4]), end]
    : [start, ...shaking(at, 0.02, 0.15, 9), key(0.17, [0, 0, 0, 1.07, 0.91], 'cubic-bezier(0.2, 0.7, 0.4, 1)'), key(0.36, [-0.1, 1.5, -5, 0.98, 1.04, 0]), key(0.43, [-0.12, 1.56, -5, 1, 1, 40], 'linear'), key(0.55, [0.02, 1.3, 0, 1, 1, 300], 'cubic-bezier(0.4, 0.1, 0.9, 0.7)'),
    key(0.655, [0.08, 0, 4, 1, 1, 360], 'ease-out'), key(0.69, [0.08, 0, 2, 1.1, 0.86, 360], 'ease-out'), key(0.76, [0.05, 0.2, -5, 0.97, 1.04, 360], 'ease-in'), key(0.82, [0.03, 0, -3, 1.03, 0.97, 360]), key(0.9, [0, 0, 2, 1, 1, 360]), { offset: 1, transform: at(0, 0, 0, 1, 1, 360) }], duration, { delay: first, fill: 'backwards' });
  const burn = hopping ? [0.08, 0.36] : [0.1, 0.4], fire = (t, opacity, size) => ({ offset: burn[0] + (burn[1] - burn[0]) * t, opacity, transform: `scale(${size})` });
  act(flame, [{ opacity: 0, transform: 'scale(0.3)' }, fire(0, 0, 0.3), fire(0.3, 1, '0.9, 0.6'), fire(0.5, 1, '1, 1.15'), fire(0.65, 1, '0.92, 0.85'), fire(0.8, 1, '1, 1'), fire(0.93, 0.7, '0.7, 0.4'), fire(1, 0, 0.3), { opacity: 0, transform: 'scale(0.3)' }], duration, { delay: first });
  await frames();
  puffs.slice(0, 7).forEach((puff, i) => drift(puff, 0, 0.1, (i - 3) * 0.5, 0.1 + (i % 3) * 0.16, first + 300 + i * 50, 1500, 0.9));
  puffs.slice(7, 12).forEach((puff, i) => drift(puff, 0.1, 0.05, 0.1 + (i - 2) * 0.62, 0.12 + (i % 2) * 0.14, first + duration * (hopping ? 0.54 : 0.65) + i * 24, 1150, 0.8));
  await rest(first + duration + 800);
}

// And then it works. This one is prepared in advance so it can also run backwards: scroll up and the rocket comes home.
const climb = (t) => ((stage.clientHeight + rocket.offsetHeight * 1.2) / unit()) * t ** 2.3, LAUNCH = 3400, OFF = 0.27;
function rehearse() {
  const at = pose(unit()), then = takeoff[0]?.currentTime ?? 0; takeoff.forEach((a) => a.cancel());
  const rise = Array.from({ length: 24 }, (_, i) => { const t = (i + 1) / 24; return { offset: OFF + t * (1 - OFF), transform: at(Math.sin(t * 9) * 0.03, climb(t), 0, 1 - 0.03 * (1 - t), 1 + 0.05 * (1 - t)) }; });
  const flicker = Array.from({ length: 22 }, (_, i) => ({ offset: 0.12 + i * 0.039, opacity: 1, transform: `scale(${i % 2 ? 1.12 : 0.98}, ${(i % 2 ? 1.25 : 1) + i * 0.02})` }));
  takeoff = [
    flight.animate([{ offset: 0, transform: at(0, 0) }, ...shaking(at, 0.03, 0.24, 13), { offset: OFF, transform: at(0, 0, 0, 1.05, 0.93) }, ...rise], { duration: LAUNCH, fill: 'both' }),
    flame.animate([{ opacity: 0, transform: 'scale(0.3)' }, { offset: 0.07, opacity: 1, transform: 'scale(0.8, 0.5)' }, ...flicker, { opacity: 1, transform: 'scale(1.1, 1.6)' }], { duration: LAUNCH, fill: 'both' }),
  ];
  takeoff.forEach((a) => { a.pause(); a.currentTime = then; }); fly(lit);
}
function fly(up) {
  takeoff.forEach((a) => {
    if (!playing) { a.pause(); a.currentTime = up ? LAUNCH : 0; return; }
    if (up ? a.currentTime >= LAUNCH : a.currentTime <= 0) return;
    a.playbackRate = up ? 1 : -2.2; a.play();
  });
}
async function plume() {
  planes.forEach(([plane, depth]) => act(plane, Array.from({ length: 19 }, (_, i) => { const k = 3.5 * depth * Math.sin((i / 18) * Math.PI) * (i % 2 ? 1 : -1); return { transform: `translate(${(k * Math.cos(i * 2)).toFixed(2)}px, ${k.toFixed(2)}px)` }; }), 1150, { delay: 380, composite: 'add' })); // the ground rumbles
  act(flash, [{ opacity: 0, transform: 'scale(0.5)' }, { offset: 0.22, opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.25)' }], 1700, { delay: 300, easing: 'ease-out' });
  await frames();
  puffs.slice(0, 8).forEach((puff, i) => drift(puff, 0, 0.1, (i - 3.5) * 0.55, 0.12 + (i % 3) * 0.2, 220 + i * 80, 2300, 1.05));
  await frames();
  puffs.slice(8).forEach((puff, i) => { const t = 0.28 + i * 0.075, y = climb(t); drift(puff, 0, y, i % 2 ? 0.16 : -0.16, y - 0.25, LAUNCH * (OFF + t * (1 - OFF)), 1900, 0.85); }); // a trail left hanging in the air
}
// The lights are a CSS transition that spreads out from the rocket. Each building jumps a little as its own come on.
async function lightUp(on) {
  lit = on; volley = 0; story.classList.toggle('is-lit', on);
  acting.forEach((a) => a.updatePlaybackRate(3)); // hurry whatever was going on
  if (!takeoff.length) return;
  fly(on);
  if (!on || !playing) return;
  await frames(); await plume(); await frames(); // a little at a time, so no single frame has to start it all
  if (lit) all('.plane:last-child [data-grow]:not([data-rocket])').forEach((mark) => bounce(mark, parseFloat(mark.style.getPropertyValue('--after'))));
}
async function firework() {
  const bursts = all('[data-burst]').filter((el) => { const r = el.getBoundingClientRect(); return r.left > -r.width * 0.2 && r.right < innerWidth + r.width * 0.2; });
  const burst = bursts[volley++ % bursts.length], tilt = (volley * 47) % 70, to = (scale, down = 0) => `translateY(${down}%) rotate(${tilt}deg) scale(${scale})`;
  act(burst, [{ opacity: 0, transform: to(0.05) }, { offset: 0.05, opacity: 1, transform: to(0.42) }, { offset: 0.55, opacity: 1, transform: to(1, 1.5) }, { opacity: 0, transform: to(1.06, 8) }], 2700, { easing: 'cubic-bezier(0.1, 0.75, 0.25, 1)' });
  await rest(volley < bursts.length ? 340 : volley % bursts.length ? 620 : 2600); // a quick first volley, then one every few seconds
}

/* ---------- putting it together ---------- */
if (!calm) {
  // Whenever something moves, Chrome plans all its layers again, unless an animation is in charge of that something. So each moving part has one, paused, that does nothing.
  // It saves about a quarter of the work in every frame.
  [...planes.map(([plane]) => plane), ...scenes, ...drips, teal, lime, mix, the('sun'), the('moon')].forEach((el) => el.animate({ transform: ['none', 'none'] }, { duration: 1, composite: 'add' }).pause());
  all('.dial b').forEach((hand) => hand.remove()); // drawn from now on
  measure(); scroll.value = scroll.target = scrolled();
  new ResizeObserver(() => { measure(); paintSky(); scroll.value = scroll.target = scrolled(); drawn = {}; draw(scroll.value); if (puffs.length) rehearse(); }).observe(stage);
  // Some readers set very wide letter spacing. When the words no longer fit into the pinned scene, or on a narrow screen reach down into the city, it turns back into a plain page, which grows with them.
  const words = story.querySelector('.hero-text');
  document.fonts.ready.then(() => new ResizeObserver(() => { if (words.offsetTop + words.offsetHeight > stage.clientHeight * (cx ? 0.75 : 1)) story.classList.remove('pinned'); }).observe(words));
  addEventListener('scroll', () => {
    const now = scrolled(); if (Math.abs(now - scroll.target) > 0.3) scroll.value = now; // a jump, not a scroll: go straight there instead of racing through the whole story
    scroll.target = now; wake(); hush();
  }, { passive: true });
  new IntersectionObserver((news) => { seen = news.at(-1).isIntersecting; story.classList.toggle('is-away', !seen); if (seen) perform(); }).observe(story);

  pause.hidden = false;
  let held = [];
  pause.addEventListener('click', () => {
    playing = !playing; pause.setAttribute('aria-pressed', !playing); story.classList.toggle('is-held', !playing); // the class stops the CSS animations
    if (playing) { held.forEach((a) => a.play()); fly(lit); perform(); return; }
    held = stage.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSAnimation) && a.playState === 'running'); held.forEach((a) => a.pause());
  });

  // A mouse shifts the nearer planes a little further than the distant ones.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) stage.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (playing) { mouse.x.target = 0.5 - clientX / innerWidth; mouse.y.target = 0.5 - clientY / innerHeight; wake(); }
  });

  // Buildings are springy if you poke them. The rocket goes up, and comes back.
  let away = false;
  city.addEventListener('click', async ({ target }) => {
    const mark = target.closest('[data-tap]');
    if (!mark || !playing) return;
    if (mark !== rocket || lit || trying || away || !takeoff.length) return bounce(mark);
    away = true; fly(true); plume(); await rest(LAUNCH + 500); away = false; if (!lit) fly(false);
  });

  // The liquids, smoke and night pictures are fetched once the page has finished loading. Then they are unpacked one at a time, a frame apart,
  // in the order the story needs them. If someone is already racing towards the night, the night comes first.
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  const queue = ['.drop img', '.flame img', '.mark img[src]', 'img.dark', 'img.lights'].flatMap(all).map((img) => [img, fetch(img.dataset.src ?? img.src).then((sent) => sent.blob())]);
  const [moon, limeBurst, aquaBurst, book, smokePuff] = await Promise.all(['moon', 'burst-lime', 'burst-aqua', 'mixing', 'puff'].map((name) => unpack(name).catch(() => null)));
  if (book) { const canvas = document.createElement('canvas'); await paint(canvas, book.width, book.height, (pen) => pen.drawImage(book, 0, 0, 1, 1)); book.close(); pages = canvas; drawn.film = null; draw(scroll.value); }
  puff = smokePuff;
  if (puff) puffs = Array.from({ length: 16 }, (_, i) => {
    const canvas = Object.assign(document.createElement('canvas'), { className: 'float', width: puff.width, height: puff.height });
    canvas.style.setProperty('--d', 0.62 + (i % 4) * 0.13); smoke.append(canvas); return canvas;
  });
  shadeSmoke(); rehearse(); perform();
  while (queue.length) {
    const soon = scroll.target > 0.4 ? queue.findIndex(([img]) => img.matches('.dark')) : 0, [[img, sent]] = queue.splice(Math.max(soon, 0), 1);
    await settle(img, sent).catch(() => { img.src = img.dataset.src ?? img.src; }); await frames();
  }
  const fuel = city.querySelector('.fuel'), disk = the('moon').firstElementChild, closeUp = (el) => el.offsetWidth * devicePixelRatio * CLOSEST;
  await paint(halo, 128, 128, (pen) => shine(pen, '206 250 150', [[0, 0.9], [0.3, 0.9], [0.6, 0.26], [1, 0]]));
  await paint(flash, 180, 140, (pen) => { shine(pen, '160 240 216', [[0, 0.4], [0.42, 0.4], [1, 0]]); shine(pen, '236 255 206', [[0, 0.95], [1, 0]], 0.5, 0.5, 0.21); });
  await paint(fuel, closeUp(fuel), closeUp(fuel), (pen) => { shine(pen, '196 247 140', [[0, 0.7], [0.3, 0.62], [0.48, 0.36], [0.62, 0.17], [0.78, 0.06], [1, 0]]); bead(pen, 0.153, '#fbffee', '#cdf58c', '#8ddf7d'); });
  for (const { firstElementChild: el } of drips) await paint(el, closeUp(el), closeUp(el), (pen) => bead(pen, 0.48, '#fbffee', '#a4f58c', '#62d67f'));
  for (const el of all('.fizz canvas')) await paint(el, closeUp(el), closeUp(el) * 1.5, (pen) => {
    pen.scale(1 / 2.3, 1 / 3.45); pen.translate(0.5, 0.05); pen.fillStyle = 'rgb(255 255 255 / 0.75)'; pen.strokeStyle = 'rgb(120 196 204 / 0.8)'; pen.lineWidth = 1 / el.parentElement.offsetWidth;
    for (const [x, y, r] of [[0.5, 0.5, 0.5], [1.4, 2, 0.33], [-0.2, 3.1, 0.25]]) { pen.beginPath(); pen.arc(x, y, r - pen.lineWidth / 2, 0, 7); pen.fill(); pen.stroke(); }
  });
  if (moon) await paint(disk, Math.min(disk.offsetWidth * devicePixelRatio, moon.width * 2.6), Math.min(disk.offsetWidth * devicePixelRatio, moon.width * 2.6), (pen) => { shine(pen, '206 220 255', [[0, 0.5], [0.38, 0.5], [0.66, 0.12], [1, 0]]); pen.drawImage(moon, 0.8 / 2.6, 0.8 / 2.6, 1 / 2.6, 1 / 2.6); });
  if (limeBurst && aquaBurst) for (const canvas of all('[data-burst]')) { await paintBurst(canvas, { lime: limeBurst, aqua: aquaBurst }); await frames(); }
  // The first time anything shows costs the graphics chip a moment too. So everything still to come is shown for a few frames now, too faint to see.
  if (drawn.film === null) turnTo(0);
  for (const group of ['.dark, .sky', '.lights, .moon', '.captions > div', '.actor, .halo, .fuel, .flame, .flash', '.burst, .float']) {
    const faint = [...story.querySelectorAll(group)].filter((el) => getComputedStyle(el).opacity === '0').map((el) => [el, el.style.opacity]);
    faint.forEach(([el]) => el.style.setProperty('opacity', '0.002', 'important')); await frames(3);
    faint.forEach(([el, was]) => { if (el.style.opacity === '0.002') el.style.opacity = was; });
  }
}
