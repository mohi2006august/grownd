// Team page only: a flight from the hills into space that meets one of the crew at each stop.
// Scrolling is the journey. It moves the people, the land, the clouds and the daylight along the curves below.
// What everyone does all the time, such as floating, waving and circling, is in team.css. A photo, its rim and the things around it lie at different
// depths, so the mouse, and the speed of the flight, turn them like something solid. A tap spins a photo round, and sends an astronaut into a somersault.
import { curve, tracks, glide } from './motion.js';
const flight = document.querySelector('[data-flight]'), stage = flight.querySelector('.stage');
const the = (name) => stage.querySelector(`[data-${name}]`), all = (selector) => [...stage.querySelectorAll(selector)];
const between = (x, low, high) => Math.min(Math.max(x, low), high);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const [greeting, reunion] = all('[data-scene]'), [dusk, space, height, planet, streaks, pause] = ['dusk', 'space', 'height', 'planet', 'streaks', 'pause'].map(the);
const stars = all('[data-stars]'), links = all('[data-stop]'), touch = matchMedia('(pointer: coarse)').matches;

/* ---------- the journey, as curves ---------- */
// It stops for the explorer, the maker and the dreamer. Someone's words are here from the first of these moments to the last, and a link goes to the one in the middle.
const stops = [[0.18, 0.255, 0.325], [0.425, 0.5, 0.56], [0.67, 0.745, 0.815]];
// Where the photo windows are: [scroll, across, down, size, turn]. Across and down are shares of the screen, from its middle. Size 1 is how large one is at its own stop.
// A new list begins while it is out of sight. The first comes down to us from the clouds, the second swoops through, and the third rolls in from far away like a planet.
const windows = {
  wide: {
    explorer: [[[0.06, 0.2, -1.1, 0.92, -10], [0.2, 0.2, 0.045, 1, 0], [0.31, 0.2, 0.065, 1.02, 0], [0.44, 0.27, 1.25, 1.05, 10]], [[0.79, -0.85, 0.35, 0.46, -14], [0.93, -0.27, 0.1, 0.5, 0], [1, -0.27, 0.085, 0.51, 0]]],
    maker: [[[0.32, -1, 0.5, 0.7, -24], [0.44, -0.23, 0.04, 1, 0], [0.55, -0.22, 0.02, 1.02, 0], [0.655, 0.95, -0.8, 1.3, -22]], [[0.8, 1, -0.4, 0.42, -14], [0.93, 0, 0.05, 0.5, 0], [1, 0, 0.035, 0.51, 0]]],
    dreamer: [[[0.575, -0.38, -0.3, 0.03, -300], [0.695, 0.205, 0.05, 1, 0], [0.79, 0.2, 0.035, 1.02, 0], [0.93, 0.27, 0.1, 0.5, 0], [1, 0.27, 0.085, 0.51, 0]]],
  },
  narrow: (rest) => ({ // on a narrow screen a window rests in the middle of the space above the words
    explorer: [[[0.06, 0, -1, 0.92, -10], [0.2, 0, rest, 1, 0], [0.31, 0, rest - 0.005, 1, 0], [0.44, 0.1, 1.1, 1.05, 10]], [[0.79, -1.3, 0.25, 0.42, -14], [0.93, -0.31, 0.06, 0.44, 0], [1, -0.31, 0.045, 0.45, 0]]],
    maker: [[[0.32, -1.5, 0.3, 0.75, -24], [0.44, 0, rest, 1, 0], [0.55, 0, rest - 0.005, 1, 0], [0.655, 1.5, -0.65, 1.25, -22]], [[0.8, 1.4, -0.3, 0.42, -14], [0.93, 0, -0.03, 0.44, 0], [1, 0, -0.045, 0.45, 0]]],
    dreamer: [[[0.575, -0.34, -0.3, 0.03, -300], [0.695, 0, rest, 1, 0], [0.79, 0, rest - 0.005, 1, 0], [0.93, 0.31, 0.06, 0.44, 0], [1, 0.31, 0.045, 0.45, 0]]],
  }),
};
// How the astronauts take off from the hill. After that, each one stays with their window: in front of it, or beside the photo, once there is one.
const takeOff = {
  wide: { explorer: [[0, -0.27, 0.235, 0.56, 0], [0.035, -0.27, 0.23, 0.56, 0], [0.12, 0.03, 0.13, 0.7, 0], [0.2, 0.2, 0.1, 0.88, 0]], maker: [[0, 0, 0.2, 0.56, 0], [0.03, 0, 0.2, 0.56, 0], [0.09, 0.1, 0, 0.52, -12], [0.17, 0.9, -0.6, 0.42, -26]], dreamer: [[0, 0.27, 0.235, 0.56, 0], [0.04, 0.27, 0.23, 0.56, 0], [0.15, 0.31, -1, 0.52, 16]] },
  narrow: { explorer: [[0, -0.29, 0.215, 0.52, 0], [0.035, -0.29, 0.21, 0.52, 0], [0.12, -0.04, 0.12, 0.7, 0], [0.2, 0, -0.08, 0.88, 0]], maker: [[0, 0, 0.125, 0.5, 0], [0.03, 0, 0.125, 0.5, 0], [0.09, 0.15, -0.02, 0.47, -12], [0.17, 1.2, -0.5, 0.4, -26]], dreamer: [[0, 0.29, 0.215, 0.52, 0], [0.04, 0.29, 0.21, 0.52, 0], [0.15, 0.36, -0.9, 0.46, 16]] },
};
const joins = { explorer: curve([0.12, 0], [0.2, 1]), maker: (p) => Number(p > 0.18), dreamer: (p) => Number(p > 0.18) }; // from their own way to their window's
const inFront = { wide: [-0.55, 0.88], narrow: [-0.35, 0.8] }; // without a photo: how far up, and how large
// Beside a photo: [scroll, across, up], in units from the middle of the window. In the row at the end they are all at the lower right.
const beside = {
  wide: { explorer: [[0.12, 3.4, -3.6], [0.2, 2.2, -1.5], [0.31, 2.35, -1.2], [0.42, 1.7, 2.6], [0.8, 2.1, -1.6]], maker: [[0.33, 3, -3], [0.44, 2.1, -1.8], [0.55, 2.3, -1.6], [0.64, 3.4, -0.6], [0.8, 2.1, -1.7]], dreamer: [[0.58, -4, 3.4], [0.7, -2.35, 1.75], [0.79, -2.2, 1.9], [0.9, 2.1, -1.6]] },
  narrow: { explorer: [[0.12, 3, -4], [0.2, 1.75, -1.8], [0.31, 1.85, -1.6], [0.42, 1, 2.6], [0.8, 1.7, -1.9]], maker: [[0.33, 3, -3], [0.44, 1.7, -1.6], [0.55, 1.8, -1.5], [0.64, 3, -1], [0.8, 1.6, -2]], dreamer: [[0.58, -4, 3], [0.7, -1.95, 1.3], [0.79, -1.85, 1.4], [0.9, 1.5, -1.9]] },
};
const climb = curve([0.03, 0], [0.2, 1], [0.31, 1.12], [0.44, 2.2], [0.55, 2.32], [0.68, 3.6], [0.8, 3.72], [0.93, 4.7], [1, 4.8]); // how far up we are, in screens
const kilometres = curve([0.03, 0], [0.2, Math.log(3)], [0.31, Math.log(3)], [0.44, Math.log(12)], [0.55, Math.log(12)], [0.68, Math.log(401)]); // the logarithm of one more, because it goes from 0 to 400
const sky = { dusk: curve([0.31, 0], [0.43, 1]), space: curve([0.55, 0], [0.67, 1]), height: curve([0.055, 0], [0.1, 0.5], [0.145, 0.5], [0.185, 0], [0.33, 0], [0.365, 0.5], [0.395, 0.5], [0.43, 0], [0.57, 0], [0.6, 0.34], [0.64, 0.34], [0.675, 0]) }; // the big number is there while we fly, and makes room for the words
const seen = { greeting: curve([0.02, 1], [0.075, 0]), reunion: curve([0.865, 0], [0.925, 1]) };
const world = { wide: tracks([[0.69, 0.1, 1.75], [0.8, 0.1, 1.56], [0.93, 0, 1.02], [1, 0, 0.985]]), narrow: tracks([[0.7, 0, 1.75], [0.8, 0, 1.56], [0.93, 0, 1.04], [1, 0, 1.01]]) }; // the middle of the planet: [scroll, across, down]

/* ---------- drawing one moment of it ---------- */
const crew = all('[data-member]').map((member) => {
  const find = (name) => member.querySelector(`[data-${name}]`), thing = (el) => ({ el, tilt: el.querySelector('[data-tilt]'), flip: el.querySelector('[data-flip]') });
  return { suit: member.dataset.member, window: thing(find('world')), astronaut: thing(find('astronaut')), face: find('face'), photo: member.querySelector('.photo'), words: find('words'), greeted: false };
});
const lands = all('[data-land]').map((el) => ({ el, near: Number(el.dataset.land), img: el.querySelector('img') }));
const sights = all('[data-sight]').map((el) => { const [up, near, size] = el.dataset.sight.split(' ').map(Number); return { el, up, near, reach: size * 0.55 + (near < 0 ? 4.5 : 0) }; }); // the rocket has a long tail
const scroll = glide(), pace = glide(), mouse = { x: glide(), y: glide() };
let W, H, m, shape, running = flight.classList.contains('pinned'), playing = true, drawn = {}; // the plain page has nothing to draw
const changed = (name, value) => drawn[name] !== value && ((drawn[name] = value), true);
const show = (el, value) => { el.style.opacity = value.toFixed(3); };
const switchTo = (el, name, on) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };

function measure() {
  W = stage.clientWidth; H = stage.clientHeight; m = parseFloat(getComputedStyle(crew[0].astronaut.el).perspective) / 14;
  shape = matchMedia('(max-width: 859px)').matches ? 'narrow' : 'wide';
  const paths = shape === 'wide' ? windows.wide : windows.narrow(((84 + crew[0].words.offsetTop) / 2 + 0.26 * m) / H - 0.5); // the menu ends at 84, and the leaf makes the picture a little taller above its middle
  for (const one of crew) Object.assign(one, { path: paths[one.suit].map((rows) => ({ from: rows[0][0], until: rows.at(-1)[0], where: tracks(rows) })), start: tracks(takeOff[shape][one.suit]), beside: tracks(beside[shape][one.suit]) });
  for (const land of lands) land.top = land.img.offsetTop;
  drawn = {};
}
// Puts something on the stage. In fast flight it stretches a little and leans, and it always turns towards the mouse. Returns where it looks, or nothing when it is out of sight.
function place({ el, tilt }, [x, y, size, turn], reach, lean) {
  const speed = pace.value, far = reach * m * size, gone = Math.abs(x) > W / 2 + far || Math.abs(y) > H / 2 + far;
  switchTo(el, 'gone', gone); if (gone) return;
  el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg) scale(${(size * (1 - Math.abs(speed) * 0.012)).toFixed(4)}, ${(size * (1 + Math.abs(speed) * 0.022)).toFixed(4)})`;
  const look = [between((mouse.x.value * W - x) / (W * 0.42), -1, 1), between((mouse.y.value * H - y) / (H * 0.5), -1, 1)];
  tilt.style.transform = `rotateX(${(-look[1] * lean - speed * 6).toFixed(2)}deg) rotateY(${(look[0] * lean * 1.4).toFixed(2)}deg)`;
  return look;
}
function draw(p) {
  const speed = pace.value, up = climb(p);
  crew.forEach((one, i) => {
    const leg = one.path.find((leg) => p <= leg.until) ?? one.path.at(-1), [across, down, size, turn] = leg.where.map((f) => f(p)), x = across * W, y = down * H;
    const here = p > stops[i][0] && p < stops[i][2], together = p > stops[2][2];
    const before = drawn[`here ${i}`];
    if (changed(`here ${i}`, here)) { one.words.classList.toggle('here', here); if (here) links[i].setAttribute('aria-current', 'true'); else links[i].removeAttribute('aria-current'); if (here && before === false) sparkle(one.window, 3.4); }
    if (p < leg.from) switchTo(one.window.el, 'gone', true);
    else {
      const look = place(one.window, [x, y, size, turn], 4.2, 9);
      if (look && one.photo) one.photo.style.transform = `translate(${(-look[0] * 0.1 * m).toFixed(1)}px, ${(between(-look[1], -0.6, 1) * 0.07 * m).toFixed(1)}px)`;
    }
    const { classList } = one.window.el; // a photo opens when we meet, as soon as it is here, and then stays until its window is out of sight
    switchTo(one.window.el, 'open', !classList.contains('gone') && ((here || together) && (one.photo?.complete ?? true) || classList.contains('open')));
    const [ax, ay, asize, aturn] = one.start.map((f) => f(p)), [bx, by] = one.photo ? one.beside.map((f) => f(p)) : [0, inFront[shape][0]], k = joins[one.suit](p), mix = (a, b) => a + (b - a) * k;
    const at = [mix(ax * W, x + bx * m * size), mix(ay * H, y - by * m * size), mix(asize, size * (one.photo ? 0.42 : inFront[shape][1])), mix(aturn, one.photo ? turn * 0.3 : turn)];
    if (k === 1 && p < leg.from) switchTo(one.astronaut.el, 'gone', true);
    else {
      const look = place(one.astronaut, at, 4.6, 10);
      if (look) one.face.style.transform = `translate(${(look[0] * 0.17 * m).toFixed(1)}px, ${((look[1] * 0.13 - between(speed, -1.5, 1.5) * 0.06) * m).toFixed(1)}px)`;
      switchTo(one.astronaut.el, 'flying', p > 0.045); switchTo(one.astronaut.el, 'open', p < 0.06 || together ? one.greeted : here);
    }
  });
  if (changed('away', p > 0.985)) the('stops').classList.toggle('away', drawn.away);
  if (changed('streaks', Math.min(Math.max(Math.abs(speed) - 0.7, 0) * 0.5, 0.6))) {
    show(streaks, drawn.streaks);
    if (drawn.streaks) [...streaks.children].forEach((line, i) => { const at = (up * (1.5 + (i % 3) * 0.6) + i * 0.37) % 1; line.style.transform = `translateY(${(at * 1.4 * H - 0.36 * H).toFixed(1)}px) scaleY(${Math.min(0.5 + Math.abs(speed) * 0.35, 2).toFixed(3)})`; });
  }
  if (!changed('scroll', p)) return;

  for (const { el, near, top } of lands) { const y = up * near * H, gone = top + y > H; switchTo(el, 'gone', gone); if (!gone) el.style.transform = `translateY(${y.toFixed(2)}px)`; }
  for (const { el, up: at, near, reach } of sights) { const y = (0.5 + (up - at) * near) * H, gone = Math.abs(y - H / 2) > H / 2 + reach * m; switchTo(el, 'gone', gone); if (!gone) el.style.transform = `translateY(${y.toFixed(2)}px)`; }
  for (const [name, el] of [['greeting', greeting], ['reunion', reunion]]) if (changed(name, seen[name](p))) { show(el, drawn[name]); switchTo(el, 'past', !drawn[name]); el.style.transform = `translateY(${((name === 'greeting' ? drawn[name] - 1 : 1 - drawn[name]) * H * 0.16).toFixed(2)}px)`; }
  if (changed('dusk', sky.dusk(p))) show(dusk, drawn.dusk);
  if (changed('space', sky.space(p))) for (const el of [space, ...stars]) { show(el, drawn.space); switchTo(el, 'gone', !drawn.space); }
  if (changed('high', sky.height(p))) show(height, drawn.high);
  const far = Math.exp(kilometres(p)) - 1; if (drawn.high && changed('far', `${far > 9.95 ? Math.round(far) : Number(far.toFixed(1))} km`)) height.textContent = drawn.far;
  const [across, down] = world[shape].map((f) => f(p)); switchTo(planet, 'gone', p < 0.69); planet.style.transform = `translate(${(across * W).toFixed(2)}px, ${(down * H).toFixed(2)}px)`;
}

/* ---------- flying ---------- */
const range = () => flight.offsetHeight - stage.offsetHeight, scrolled = () => between((scrollY - flight.offsetTop) / range(), 0, 1);
let frame = 0, last = 0;
function tick(now) {
  const dt = between(now - last, 1, 50) / 1000, before = scroll.value; last = now;
  const moving = [scroll.step(dt, touch ? 0.1 : 0.22), mouse.x.step(dt, 0.35), mouse.y.step(dt, 0.35)];
  pace.target = playing ? between(((scroll.value - before) * range()) / H / dt, -3, 3) : 0; moving.push(pace.step(dt, 0.22));
  draw(scroll.value); frame = moving.includes(true) && running ? requestAnimationFrame(tick) : 0;
}
function wake() { if (!frame && running) { last = performance.now(); frame = requestAnimationFrame(tick); } }

// Stars, spread evenly but not neatly. None is close to the words, where it could pass for a full stop.
function paintStars() {
  const chance = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1, home = stage.getBoundingClientRect();
  const clear = [...crew[2].words.children, ...reunion.children, the('stops'), document.querySelector('.site-header .wrap')].map((el) => { const r = el.getBoundingClientRect(); return [r.left - 14, r.top - home.top - 40, r.right + 14, r.bottom - home.top + 40]; });
  stars.forEach((canvas, late) => {
    canvas.width = W; canvas.height = H; const pen = canvas.getContext('2d');
    for (let i = 1; i <= 64; i++) {
      const n = i + late * 70, x = ((n * 0.75488 + 0.1 * chance(n)) % 1) * W, y = ((n * 0.56984 + 0.1 * chance(n + 0.5)) % 1) * H;
      if (clear.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom)) continue;
      pen.fillStyle = ['#fff', '#d8e6ff', '#e9ffd9b0', '#ffffff90'][n % 4]; pen.beginPath(); pen.arc(x, y, 0.8 + [0, 0.4, 0, 1, 0.6][n % 5], 0, 7); pen.fill();
    }
  });
}

/* ---------- a tap ---------- */
function play({ tilt, flip }, isPhoto) {
  if (flip.getAnimations().some((a) => a.id === 'play')) return;
  const side = Math.random() < 0.5 ? -1 : 1, to = (y, turn, w = 1, h = 1) => `translateY(${y * m}px) ${isPhoto ? 'rotateY' : 'rotate'}(${side * turn}deg) scale(${w}, ${h})`, high = isPhoto ? -0.4 : -1.1;
  sparkle({ tilt }, isPhoto ? 3.4 : 2.6);
  flip.animate([{ transform: to(0, 0) }, { offset: 0.15, transform: to(0.2, -10, 1.06, 0.92), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { offset: 0.55, transform: to(high, 210), easing: 'cubic-bezier(0.4, 0.1, 0.8, 0.7)' }, { offset: 0.84, transform: to(0.12, 367, 1.04, 0.95) }, { transform: to(0, 360) }], { id: 'play', duration: isPhoto ? 1350 : 1150, easing: 'ease-in-out' });
}
// Sparks, whenever someone arrives and after a tap.
function sparkle({ tilt }, reach) {
  if (!playing || !flight.classList.contains('ready')) return;
  for (let i = 0; i < 14; i++) {
    const spark = Object.assign(new Image(), { src: `/img/crew/moon-${i % 2 ? 'aqua' : 'lime'}.webp`, alt: '', className: 'spark' }), way = (i / 14) * Math.PI * 2 + Math.random() * 0.4, far = (reach + Math.random() * 1.2) * m;
    const at = (k, drop, size) => `translate3d(${Math.cos(way) * far * k}px, ${Math.sin(way) * far * k + drop * m}px, ${0.7 * m}px) scale(${size})`;
    tilt.append(spark);
    spark.animate([{ transform: at(0.3, 0, 0.3) }, { offset: 0.45, transform: at(0.85, 0, 1.1) }, { transform: at(1, 0.7, 0.1) }], { duration: 900 + Math.random() * 350, delay: 130, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)', fill: 'both' }).finished.catch(() => {}).then(() => spark.remove());
  }
}

/* ---------- putting it together ---------- */
// Back to a plain page, for a screen that is too low for the scene, or letters so large or wide that the words do not fit in it.
function land() {
  running = false; flight.classList.remove('pinned');
  for (const el of [greeting, reunion, ...lands.map((x) => x.el), planet, ...crew.flatMap(({ window, astronaut, face, photo }) => [window.el, window.tilt, astronaut.el, astronaut.tilt, face, photo])]) el?.removeAttribute('style');
  for (const el of all('.gone, .past')) el.classList.remove('gone', 'past');
}
// A photo without a background may lean out of its window. Its upper corners are clear.
for (const { photo } of crew) photo?.decode().then(() => {
  const pen = Object.assign(document.createElement('canvas'), { width: 9, height: 9 }).getContext('2d'); pen.drawImage(photo, 0, 0, 9, 9);
  photo.parentElement.classList.toggle('leaning', [0, 8].every((x) => pen.getImageData(x, 0, 1, 1).data[3] < 60)); wake();
}).catch(() => {});
const fits = () => !matchMedia('(max-height: 499px)').matches && crew.every(({ words }) => { const text = [...words.children].map((el) => el.getBoundingClientRect()), box = words.getBoundingClientRect(); return text.every((r) => r.width <= box.width + 1) && text.at(-1).bottom - text[0].top < (shape === 'wide' ? H * 0.8 : H - words.offsetTop - 66); })
  && greeting.getBoundingClientRect().height < H * 0.62 && the('stops').offsetWidth < W - 16;

if (running) {
  // The names arrive letter by letter. A screen reader gets them in one piece.
  for (const { words } of crew) {
    const name = words.querySelector('h2'), whole = Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: name.textContent }), pieces = document.createElement('span');
    pieces.setAttribute('aria-hidden', 'true'); let i = 0;
    name.textContent.split(' ').forEach((word, n) => {
      const group = Object.assign(document.createElement('span'), { className: 'unbroken' }); if (n) pieces.append(' ');
      for (const letter of word) { const one = Object.assign(document.createElement('span'), { className: 'letter', textContent: letter }); one.style.setProperty('--i', i++); group.append(one); }
      pieces.append(group);
    });
    name.replaceChildren(whole, pieces);
  }
  measure(); scroll.value = scroll.target = scrolled(); flight.classList.add('glance');
  const jump = (moment, behavior) => scrollTo({ top: flight.offsetTop + moment * range(), behavior });
  // For every new size of the screen. Someone who turns their phone stays with the same person, and goes on flying when they turn it back.
  const settle = () => {
    const size = `${W} ${H}`, moment = scroll.target, end = () => flight.getBoundingClientRect().bottom, before = end();
    flight.classList.add('pinned'); measure(); running = fits(); if (!running) land();
    if (flight.classList.contains('is-away')) scrollBy({ top: end() - before, behavior: 'instant' }); // reading on below: stay there
    else if (size !== `${W} ${H}` && moment > 0.1 && moment < 1) {
      if (running) jump(moment, 'instant'); else (moment > 0.86 ? reunion : crew[Math.max(stops.filter(([from]) => moment >= from).length - 1, 0)].words).scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    if (running) { paintStars(); scroll.value = scroll.target = scrolled(); draw(scroll.value); }
  };
  document.fonts.ready.then(() => new ResizeObserver(settle).observe(stage));
  addEventListener('scroll', () => { if (running) { scroll.target = scrolled(); wake(); } }, { passive: true });
  new IntersectionObserver((news) => flight.classList.toggle('is-away', !news.at(-1).isIntersecting)).observe(flight);

  links.forEach((link, i) => link.addEventListener('click', (event) => { if (!running) return; event.preventDefault(); jump(stops[i][1], 'smooth'); }));
  const asked = links.findIndex((link) => link.hash === location.hash); if (asked >= 0 && scrollY < 10) requestAnimationFrame(() => jump(stops[asked][1], 'instant'));

  pause.addEventListener('click', () => { playing = !playing; pause.setAttribute('aria-pressed', !playing); flight.classList.toggle('is-held', !playing); });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) stage.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!playing || !running) return;
    flight.classList.remove('glance'); mouse.x.target = clientX / innerWidth - 0.5; mouse.y.target = clientY / innerHeight - 0.5; wake();
  });
  stage.addEventListener('click', ({ target }) => { if (playing && running) for (const one of crew) for (const thing of [one.window, one.astronaut]) if (thing.el.contains(target)) play(thing, thing === one.window); });

  // Everyone waits behind the hill until their own pictures are here. Then they pop up, lift their visors and wave.
  const arrivals = crew.map(async (one, i) => {
    await Promise.race([Promise.allSettled([...one.astronaut.el.querySelectorAll('img:not([loading])')].map((img) => img.decode())), wait(5000)]);
    one.astronaut.el.classList.add('up'); await wait(620 + i * 210); one.greeted = true; if (running) draw(scroll.value);
  });
  // Then come the things for further up.
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  await Promise.all(arrivals); flight.classList.add('ready');
  for (const { photo } of crew) if (photo) photo.loading = 'eager'; // the closed iris hides a photo even from the browser, which would wait for ever
}
