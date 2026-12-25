// Menu
const menuButton = document.querySelector('.menu-button');
const nav = document.getElementById('site-nav');
menuButton.hidden = false;
document.documentElement.classList.add('js');
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuButton.focus(); }
});

// Growth chart: pick an age, see the matching band
const ages = document.querySelector('[data-ages]');
if (ages) {
  const input = ages.querySelector('input');
  const bars = [...ages.querySelectorAll('.bars span')];
  const bands = [...ages.querySelectorAll('article')];
  const art = [...ages.querySelectorAll('.age-art img')];
  const update = () => {
    const age = Number(input.value);
    bars.forEach((bar, i) => {
      bar.classList.toggle('past', i + 4 < age);
      bar.classList.toggle('now', i + 4 === age);
    });
    bands.forEach((band) => { band.hidden = age < Number(band.dataset.min) || age > Number(band.dataset.max); });
    art.forEach((img, i) => img.classList.toggle('on', !bands[i].hidden));
    input.setAttribute('aria-valuetext', `${age} years old`);
  };
  ages.querySelector('.chart').hidden = false;
  input.addEventListener('input', update);
  update();
}

// Enquiry form. The server checks everything again; this just saves a round trip.
// Rules and messages come from data- attributes, written by the server from EnquiryForm.cs.
document.querySelectorAll('[data-enquiry]').forEach((form) => {
  const summary = form.querySelector('.error-summary');

  const conditional = form.querySelectorAll('[data-show-for]');
  const showRelevant = () => {
    const chosen = form.elements.Experience.value;
    conditional.forEach((el) => {
      const show = el.dataset.showFor.split(' ').includes(chosen);
      el.hidden = !show;
      el.querySelectorAll('input').forEach((i) => { i.disabled = !show; });
    });
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'Experience') showRelevant(); });
  showRelevant();

  const problemWith = (field) => {
    if (field.dataset.field === 'Experience') {
      return form.elements.Experience.value ? '' : field.querySelector('input').dataset.required;
    }
    const input = field.querySelector('input, textarea');
    if (input.disabled) return '';
    const value = input.value.trim(), rule = input.dataset;
    if (!value) return rule.required ?? '';
    if (rule.max && value.length > Number(rule.max)) return rule.maxMessage;
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) return rule.patternMessage;
    return '';
  };
  const show = (field, message) => {
    field.classList.toggle('has-error', Boolean(message));
    field.querySelector('.error').textContent = message;
    const input = field.querySelector('input:not([type=radio]), textarea');
    if (message) input?.setAttribute('aria-invalid', 'true'); else input?.removeAttribute('aria-invalid');
  };

  const fields = [...form.querySelectorAll('[data-field]')];
  form.addEventListener('submit', (e) => {
    const problems = fields.map((f) => [f, problemWith(f)]);
    problems.forEach(([f, message]) => show(f, message));
    const failed = problems.filter(([, message]) => message);
    if (failed.length) {
      e.preventDefault();
      summary.querySelector('ul').replaceChildren(...failed.map(([f, message]) => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = `#${f.dataset.field}`; a.textContent = message; li.append(a); return li;
      }));
      summary.hidden = false;
      summary.focus();
      return;
    }
    const button = form.querySelector('[type=submit]');
    button.disabled = true; button.textContent = 'Sending…';
  });
  // Clear a message as soon as the answer is fixed.
  form.addEventListener('input', (e) => {
    const field = e.target.closest('.has-error');
    if (field && !problemWith(field)) show(field, '');
  });
  // Summary links move focus into the field, not just the scroll position.
  summary.addEventListener('click', (e) => {
    const target = e.target.closest('a') && form.querySelector(e.target.closest('a').hash);
    if (target) { e.preventDefault(); target.focus(); target.closest('.field').scrollIntoView({ block: 'center' }); }
  });
  // Restore the button if the visitor comes back with the browser's Back button.
  addEventListener('pageshow', () => { const b = form.querySelector('[type=submit]'); b.disabled = false; b.textContent = 'Send enquiry'; });
  if (!summary.hidden) summary.focus();
});

// Panels lean gently towards the pointer. Decorative, so mouse only and off with reduced motion.
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  document.querySelectorAll('[data-tilt]').forEach((panel) => {
    const art = panel.querySelector('img');
    panel.addEventListener('pointermove', (e) => {
      const box = panel.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
      panel.style.transform = `perspective(1400px) rotateX(${y * -3.5}deg) rotateY(${x * 3.5}deg)`;
      art.style.transform = `translate(${x * 26}px, ${y * 20}px) scale(1.04)`;
    });
    panel.addEventListener('pointerleave', () => { panel.style.transform = art.style.transform = ''; });
  });
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Floating objects: they shy away from the mouse and spin when tapped, then spring back.
// Nothing moves by itself, and the loop stops as soon as everything is at rest.
const toys = calm ? [] : [...document.querySelectorAll('[data-toy]')].map((el) => ({ el, img: el.firstElementChild, x: 0, y: 0, a: 0, s: 1, vx: 0, vy: 0, va: 0, vs: 0, seen: false }));
if (toys.length) {
  const mouse = { x: -1e4, y: -1e4 };
  let frame = 0, last = 0;
  const step = (now) => {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    let moving = false;
    // Measure everything first, then move it, so the browser lays the page out once per frame.
    const near = toys.filter((t) => t.seen).map((t) => [t, t.el.getBoundingClientRect()]);
    for (const [t, box] of near) {
      const dx = box.left + box.width / 2 - mouse.x, dy = box.top + box.height / 2 - mouse.y;
      const away = Math.hypot(dx, dy) || 1, reach = box.width * 0.95;
      const push = away < reach ? (1 - away / reach) * 58 : 0, tx = (dx / away) * push, ty = (dy / away) * push;
      t.vx += ((tx - t.x) * 90 - t.vx * 11) * dt; t.vy += ((ty - t.y) * 90 - t.vy * 11) * dt;
      t.va += ((tx * 0.28 - t.a) * 60 - t.va * 7) * dt; t.vs += ((1 - t.s) * 170 - t.vs * 11) * dt;
      t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.va * dt; t.s += t.vs * dt;
      const rest = Math.abs(t.vx) + Math.abs(t.vy) + Math.abs(t.va) + Math.abs(t.vs) * 60 + Math.abs(tx - t.x) + Math.abs(ty - t.y) + Math.abs(tx * 0.28 - t.a) + Math.abs(1 - t.s) * 60 < 0.4;
      if (!rest) moving = true;
      t.img.style.transform = `translate(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px) rotate(${t.a.toFixed(2)}deg) scale(${t.s.toFixed(3)})`;
    }
    frame = moving ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const watcher = new IntersectionObserver((entries) => entries.forEach((e) => { toys.find((t) => t.el === e.target).seen = e.isIntersecting; }));
  toys.forEach((t) => {
    watcher.observe(t.el);
    // A tap winds it up by a whole turn; the spring unwinds it.
    t.el.addEventListener('click', () => { t.a -= 360; t.vs += 5; wake(); });
    t.el.addEventListener('hop', () => { t.vy -= 420; t.va += 90; t.vs += 2.4; wake(); });
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; if (toys.some((t) => t.seen)) wake(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; wake(); });
  }
}

// How it works: a marble run. Scrolling rolls the marble, and each step hops as it passes.
const run = document.querySelector('[data-run]');
if (run) {
  const track = run.querySelector('.run-track'), svg = track.querySelector('svg');
  const stops = [...track.querySelectorAll('.stop')];
  const make = (name, attributes, parent = svg) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, value] of Object.entries(attributes)) el.setAttribute(k, value);
    return parent.appendChild(el);
  };
  make('defs', {}).innerHTML = '<radialGradient id="marble" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fbffe6"/><stop offset=".45" stop-color="#C9E76F"/><stop offset="1" stop-color="#7da52e"/></radialGradient>';
  const rails = [['#cfe3da', 22], ['#f3faf6', 16], ['#A8DCCB', 5]].map(([stroke, width]) => make('path', { stroke, 'stroke-width': width }));
  const trail = make('path', { stroke: '#168A87', 'stroke-width': 5 });
  const marble = make('g', {});
  make('circle', { r: 17, fill: 'url(#marble)' }, marble);
  const stripe = make('path', { d: 'M-16-4Q0-13 16-4M-16 4Q0 13 16 4', stroke: '#0E6B69', 'stroke-width': 2.5, opacity: 0.55 }, marble);

  let total = 0, marks = [], at = 0, goal = 0, frame = 0, passed = 0, across = true;
  const place = () => {
    // Sit on top of the track, which is the inside of a loop.
    const p = trail.getPointAtLength(at), q = trail.getPointAtLength(Math.max(at - 2, 0)), n = Math.hypot(p.x - q.x, p.y - q.y) || 1, lift = across ? 12 : 0;
    marble.setAttribute('transform', `translate(${p.x + ((p.y - q.y) / n) * lift} ${p.y - ((p.x - q.x) / n) * lift})`);
    stripe.setAttribute('transform', `rotate(${(at / 17) * 57.3})`);
    trail.style.strokeDashoffset = total - at;
    const count = marks.filter((m) => at >= m - 4).length;
    if (count > passed) stops.slice(passed, count).forEach((s) => s.dispatchEvent(new Event('hop')));
    passed = count;
  };
  const target = () => {
    const box = track.getBoundingClientRect();
    const t = across ? (0.86 - box.top / innerHeight) / 0.64 : (innerHeight * 0.6 - box.top) / box.height;
    return Math.min(Math.max(t, 0), 1) * total;
  };
  const roll = () => {
    at += (goal - at) * 0.11;
    if (Math.abs(goal - at) < 0.5) at = goal;
    place();
    frame = at === goal ? 0 : requestAnimationFrame(roll);
  };
  const layout = () => {
    const origin = track.getBoundingClientRect();
    // offset* ignores the drifting and hopping, so the track stays put.
    const spots = stops.map((s) => {
      const li = s.parentElement;
      return { x: li.offsetLeft + s.offsetLeft, y: li.offsetTop + s.offsetTop + s.offsetHeight + 16, w: s.offsetWidth };
    });
    const [a, b, c] = spots;
    across = b.x > a.x + 100;
    const pieces = [];
    if (across) {
      const gap = b.x - a.x - a.w, r = Math.min(gap * 0.27, 74);
      const loop = `a${r} ${r} 0 0 0 0 ${-2 * r}a${r} ${r} 0 0 0 0 ${2 * r}`;
      const drop = (from, to) => { const x = from.x + from.w + gap * 0.42; return `H${x}${loop}C${x + gap * 0.36} ${from.y} ${to.x - gap * 0.3} ${to.y} ${to.x + 12} ${to.y}`; };
      pieces.push(`M${-origin.left - 30} ${a.y - 46}C${-origin.left / 2} ${a.y - 40} ${a.x - 50} ${a.y} ${a.x + a.w / 2} ${a.y}`, `${drop(a, b)}H${b.x + b.w / 2}`, `${drop(b, c)}H${c.x + c.w / 2}`, `H${c.x + c.w + 90}`);
    } else {
      // Phones: the run winds down the left of the steps.
      const x = 20, mid = (s) => s.y - s.w / 2;
      const wind = (from, to) => { const h = (to - from) / 4; return `C${x - 16} ${from + h} ${x + 26} ${from + h} ${x + 14} ${from + 2 * h}S${x} ${to - h} ${x} ${to}`; };
      pieces.push(`M${x} -60V${mid(a)}`, wind(mid(a), mid(b)), wind(mid(b), mid(c)), `V${track.offsetHeight}`);
    }
    marks = pieces.map((_, i) => { trail.setAttribute('d', pieces.slice(0, i + 1).join('')); return trail.getTotalLength(); });
    total = marks.pop();
    rails.forEach((r) => r.setAttribute('d', pieces.join('')));
    trail.style.strokeDasharray = total;
    at = goal = calm ? total : target();
    passed = marks.filter((m) => at >= m - 4).length;
    place();
  };
  layout();
  new ResizeObserver(layout).observe(track);
  if (!calm) addEventListener('scroll', () => {
    const next = target();
    if (next === goal) return;
    goal = next;
    if (!frame) frame = requestAnimationFrame(roll);
  }, { passive: true });
}
