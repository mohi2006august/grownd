// The ID cards on the About page. Each hangs on its strap: push it with the mouse, pull it about, or turn it over.
// The first one swings a little when the page opens. After that nothing moves by itself, and the loop stops as soon as everything hangs still. Distances are in pixels from the middle of the peg, angles in radians and times in seconds.
{
  const LINKS = 7, STEP = 1 / 240, GRAVITY = 8200 * STEP * STEP, AIR = Math.exp(-3 * STEP), PEG = 36;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, most) => Math.min(Math.max(value, -most), most);

  const moving = new Set();
  let frame = 0, last = 0;
  const run = (now) => {
    const time = Math.min((now - last) / 1000, 1 / 30); last = now;
    for (const move of moving) if (!move(time)) moving.delete(move);
    frame = moving.size ? requestAnimationFrame(run) : 0;
  };

  document.querySelectorAll('.pass').forEach((pass, place) => {
    const hang = pass.querySelector('.hang'), card = pass.querySelector('.card'), [front, back] = card.querySelectorAll('.side'), seal = card.querySelector('.seal i');
    const bands = [...pass.querySelectorAll('.strap g')];
    const tilt = { x: 0, y: 0, vx: 0, vy: 0, goalX: 0, goalY: 0 };
    let strap, reach, points, sag = 0, hand = null, down = null, dropped = 0, late = 0, over = false, fresh = false;

    // The links of the strap, from the peg to the clip, and then the middle of the card. All of it hangs straight down. A light point gives way to a heavy one.
    // The weight of the card makes the strap a little longer. That much is taken off again when it is drawn, so that nothing jumps when a card starts or stops.
    const hangStill = () => {
      strap = parseFloat(getComputedStyle(pass).getPropertyValue('--strap')); reach = card.offsetTop + card.offsetHeight / 2;
      points = Array.from({ length: LINKS + 2 }, (_, i) => { const y = i > LINKS ? strap + reach : (strap * i) / LINKS; return { x: 0, y, px: 0, py: y, give: i ? (i > LINKS ? 0.06 : 1) : 0 }; });
      for (let i = 0; i < 240; i++) step();
      sag = points[LINKS].y - strap;
    };
    const wake = () => {
      if (calm.matches) return;
      if (!points) hangStill();
      moving.add(move);
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); }
    };

    const step = () => {
      const end = points[LINKS], middle = points[LINKS + 1];
      for (const p of points) {
        if (!p.give || (hand && (p === end || p === middle))) continue;
        const x = p.x + (p.x - p.px) * AIR, y = p.y + (p.y - p.py) * AIR + GRAVITY; p.px = p.x; p.py = p.y; p.x = x; p.y = y;
      }
      if (hand) {
        // A hand keeps the card upright, and lets it trail a little behind. Once the strap is tight, the card turns the way it is pulled.
        hand.atX += (hand.x - hand.atX) * 0.2; hand.atY += (hand.y - hand.atY) * 0.2;
        const at = (angle) => { const s = Math.sin(angle), c = Math.cos(angle), x = hand.atX - hand.gripX * c - hand.gripY * s, y = hand.atY + hand.gripX * s - hand.gripY * c; return [x, y, x - reach * s, y - reach * c]; };
        let [x, y, endX, endY] = at(hand.angle);
        const tight = Math.min(Math.max((Math.hypot(endX, endY) / strap - 0.9) / 0.12, 0), 1);
        hand.angle += (tight * Math.atan2(x, y) - clamp((hand.x - hand.atX) * 0.006, 0.4) - hand.angle) * 0.07;
        [x, y, endX, endY] = at(hand.angle);
        const back = Math.min(strap / (Math.hypot(endX, endY) || 1), 1) - 1; // as far as the strap goes
        for (const [p, toX, toY] of [[end, endX + endX * back, endY + endY * back], [middle, x + endX * back, y + endY * back]]) { p.px = p.x; p.py = p.y; p.x = toX; p.y = toY; }
      }
      for (let round = 0; round < 10; round++) for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], holdA = hand && a === end, holdB = hand && (b === end || b === middle), giveA = holdA ? 0 : a.give, giveB = holdB ? 0 : b.give;
        if (!giveA && !giveB) continue;
        const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, share = (far - (i > LINKS ? reach : strap / LINKS)) / far / (giveA + giveB);
        a.x += dx * share * giveA; a.y += dy * share * giveA; b.x -= dx * share * giveB; b.y -= dy * share * giveB;
      }
    };

    const draw = () => {
      const end = points[LINKS], middle = points[LINKS + 1], lean = Math.atan2(middle.x - end.x, middle.y - end.y), rush = clamp((middle.x - middle.px) / STEP * 0.008, 14);
      hang.style.transform = `translate(${end.x.toFixed(2)}px, ${(end.y - sag - strap).toFixed(2)}px) rotate(${(-lean).toFixed(4)}rad)`;
      card.style.transform = `perspective(1200px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${(tilt.y + rush).toFixed(2)}deg)`;
      seal.style.transform = `rotate(${((tilt.y + rush) * 9 + tilt.x * 5 - lean * 120).toFixed(1)}deg)`;
      bands.forEach((band, side) => {
        const line = points.slice(0, LINKS + 1).map((p, i) => {
          const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, LINKS)], long = Math.hypot(b.x - a.x, b.y - a.y) || 1, apart = (side ? 1 : -1) * (17 - (9 * i) / LINKS);
          return [p.x + ((b.y - a.y) / long) * apart, ((p.y - (sag * i) / LINKS - ((b.x - a.x) / long) * apart) * 100) / strap];
        });
        const d = line.slice(1, -1).reduce((path, [x, y], i) => `${path}Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + line[i + 2][0]) / 2).toFixed(1)} ${((y + line[i + 2][1]) / 2).toFixed(1)}`, `M${line[0].map((n) => n.toFixed(1)).join(' ')}`);
        for (const path of band.children) path.setAttribute('d', `${d}L${line.at(-1).map((n) => n.toFixed(1)).join(' ')}`);
      });
    };

    const move = (time) => {
      for (late += time; late >= STEP; late -= STEP) step();
      for (const [at, speed, goal] of [['x', 'vx', 'goalX'], ['y', 'vy', 'goalY']]) { tilt[speed] += ((tilt[goal] - tilt[at]) * 170 - tilt[speed] * 17) * time; tilt[at] += tilt[speed] * time; }
      draw();
      const still = !hand && points.slice(LINKS).every((p, i) => Math.abs(p.x) < 0.3 && Math.hypot(p.x - p.px, p.y - p.py) < 0.012) && Math.abs(tilt.vx) + Math.abs(tilt.vy) + Math.abs(tilt.goalX - tilt.x) + Math.abs(tilt.goalY - tilt.y) < 0.05;
      if (still) { late = 0; if (!tilt.goalX && !tilt.goalY) { hangStill(); tilt.x = tilt.y = tilt.vx = tilt.vy = 0; draw(); points = null; } }
      return !still;
    };

    const push = (speed) => { points[LINKS + 1].px -= speed * STEP; };
    const turn = () => {
      over = !over; card.classList.toggle('over', over);
      const [shown, gone] = over ? [back, front] : [front, back];
      shown.inert = false;
      if (gone.contains(document.activeElement)) shown.querySelector('.turn').focus({ preventScroll: true });
      gone.inert = true;
      wake(); if (points) push(over ? 150 : -150);
    };
    back.inert = true;

    const spot = (e) => { const box = pass.getBoundingClientRect(); return [e.clientX - box.left - box.width / 2, e.clientY - box.top - PEG]; };
    hang.addEventListener('pointerenter', (e) => { fresh = e.pointerType === 'mouse'; });
    hang.addEventListener('pointerdown', (e) => { if (!e.button && !e.target.closest('a, button') && !calm.matches) down = e; });
    hang.addEventListener('pointermove', (e) => {
      if (calm.matches) return;
      const [x, y] = spot(e);
      if (down && !hand && e.pointerId === down.pointerId && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 6) {
        wake();
        const end = points[LINKS], middle = points[LINKS + 1], angle = Math.atan2(middle.x - end.x, middle.y - end.y), dx = x - middle.x, dy = y - middle.y;
        hand = { x, y, atX: x, atY: y, angle, gripX: dx * Math.cos(angle) - dy * Math.sin(angle), gripY: dx * Math.sin(angle) + dy * Math.cos(angle) };
        hang.setPointerCapture(e.pointerId); pass.classList.add('held');
      }
      if (fresh) { fresh = false; if (!hand) { wake(); push(clamp(e.movementX * 6, 150)); } } // only a move knows how fast the mouse came in
      if (hand) { hand.x = x; hand.y = y; tilt.goalX = tilt.goalY = 0; } else if (e.pointerType === 'mouse') {
        const box = card.getBoundingClientRect();
        tilt.goalX = clamp(0.5 - (e.clientY - box.top) / box.height, 0.5) * 13; tilt.goalY = clamp((e.clientX - box.left) / box.width - 0.5, 0.5) * 17;
      }
      wake();
    });
    const letGo = () => {
      down = null;
      if (!hand) return;
      hand = null; dropped = performance.now(); pass.classList.remove('held');
      for (const p of points.slice(LINKS)) { p.px = p.x - clamp(p.x - p.px, 12); p.py = p.y - clamp(p.y - p.py, 12); }
    };
    for (const event of ['pointerup', 'pointercancel']) hang.addEventListener(event, letGo);
    hang.addEventListener('pointerleave', () => { tilt.goalX = tilt.goalY = 0; if (points) wake(); });
    hang.addEventListener('dragstart', (e) => e.preventDefault());
    hang.addEventListener('click', (e) => { if (!e.target.closest('a') && performance.now() - dropped > 80) turn(); });
    if (!place) addEventListener('load', () => { wake(); if (points) push(-120); });
  });
}
