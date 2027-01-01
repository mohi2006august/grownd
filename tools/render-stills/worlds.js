// Four small islands, one for each experience, and the things that go with them.
// Everything stands on y = 0 and faces +z. One unit is about 75 pixels on a laptop.
import { THREE, c, clay, gloss, lit, glass, ball, box, cylinder, at, loft, extrude, arch, pane, testTube, tree, random, mesh, group, rod, tube, turned, leaf } from './kit.js';
import { school, bus, cloud } from './city.js';
import { standing, star } from './crew.js';
import { gear, props } from './props.js';
import * as lab from './objects.js';

const TURN = -0.42;
export const turnedBy = (object, turn = TURN) => { object.rotation.y = turn; return group(object); };
const chalk = () => clay(c.chalk), white = () => clay('#fbfdfc', 0.5), navy = () => clay(c.navy, 0.4);
export const sized = (object, size) => { object.scale.setScalar(size); return object; };
/** Lamplight that falls on what stands around it. Only after dark. */
const shine = (x, y, z, color, power, reach = 3) => { const l = new THREE.PointLight(color, power, reach, 1.6); l.position.set(x, y, z); l.userData.only = 'night'; return l; };
const twoSided = (material) => { material.side = THREE.DoubleSide; return material; };

/* ---------- the ground ---------- */
const wobble = (a, seed) => 1 + 0.045 * Math.sin(2 * a + seed) + 0.03 * Math.sin(3 * a + seed * 2.3) + 0.014 * Math.sin(5 * a + seed * 4.1);

/** A piece of ground that floats. Its cut edge shows the layers below: grass, clay, chalk and rock, with things to find in them. */
function island(rx, rz, seed) {
  const g = new THREE.Group(), next = random(seed * 577), rim = (a, size, y) => new THREE.Vector3(Math.cos(a) * rx * size * wobble(a, seed), y, -Math.sin(a) * rz * size * wobble(a, seed));
  const layers = [['#c4e8b6', 0.17, 1], ['#4f9f82', 0.13, 0.985], ['#1f8f88', 0.3, 0.965], ['#2f7f9c', 0.3, 0.9], ['#235f84', 0.3, 0.79], ['#174766', 0.28, 0.63], ['#102F46', 0.26, 0.42]];
  let y = 0;
  layers.forEach(([color, high, size], k) => {
    const s = new THREE.Shape(), n = 260, bevel = k ? 0.06 : 0.05;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = size * (wobble(a, seed) + (k > 1 ? 0.012 * Math.sin(9 * a + k * 2) + 0.008 * Math.sin(17 * a + k) : 0)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * r, Math.sin(a) * rz * r); }
    s.closePath(); y -= high;
    const geometry = new THREE.ExtrudeGeometry(s, { depth: high - bevel * 1.5, bevelEnabled: true, bevelThickness: bevel * 0.75, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5 });
    geometry.rotateX(-Math.PI / 2); g.add(mesh(geometry, clay(color, 0.8), [0, y + bevel * 0.75, 0]));
  });
  const pebble = [c.mint, c.pale, c.periwinkle, c.aqua].map((x) => clay(x, 0.7));
  for (let i = 0; i < 46; i++) { const k = 2 + Math.floor(next() * 3), a = -Math.PI * (0.06 + next() * 0.88), stone = mesh(ball(0.03 + next() * 0.05, 18), pebble[Math.floor(next() * 4)]); stone.position.copy(rim(a, [0, 0, 0.965, 0.9, 0.79][k] - 0.004, [0, 0, -0.45, -0.75, -1.05][k] + (next() - 0.5) * 0.14)); stone.scale.set(1.3, 0.85, 1); g.add(stone); }
  for (const [a, k, size] of [[-1.9, 3, 1.1], [-0.72, 2, 0.8]]) { // ammonites
    const shell = tube(Array.from({ length: 70 }, (_, i) => { const t = i * 0.2, r = 0.012 * Math.exp(t * 0.19); return [Math.cos(t) * r, Math.sin(t) * r, 0]; }), 0.028, clay(c.chalk, 0.6), 240);
    shell.scale.setScalar(size); shell.position.copy(rim(a, [0, 0, 0.965, 0.9][k] + 0.012, [0, 0, -0.45, -0.75][k])); shell.rotation.y = a + Math.PI / 2; g.add(shell);
  }
  g.userData.rim = rim; return g;
}

/** A flat patch on the grass, such as a yard. */
function patch(points, color, high = 0.04) { const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], -p[1]))), g = extrude(s, high, 0.02); g.rotateX(-Math.PI / 2); return mesh(g, clay(color, 0.85)); }
const roundPatch = (r, color, high = 0.04) => mesh(cylinder(r, r + 0.02, high, 72), clay(color, 0.85), [0, high / 2, 0]);
const stones = (spots, r = 0.16, color = c.pale) => group(...spots.map(([x, z, size = 1], i) => { const s = mesh(cylinder(r * size, r * size * 1.06, 0.05, 40), clay(color, 0.8), [x, 0.025, z]); s.scale.x = 1.15 + (i % 3) * 0.12; s.rotation.y = i * 0.7; return s; }));
const woods = (spots) => group(...spots.map(([x, z, size, kind = 'ball', color = '#6fc0a0']) => at(tree(size, color, kind), x, 0, z)));

/* ---------- the fair ---------- */
/** Cloth between two ribs: it hangs in a little. The outline is [radius, height] from bottom to top. */
function cloth(outline, from, to, sag, material) {
  const curve = new THREE.CatmullRomCurve3(outline.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal').getSpacedPoints(36), across = 10, position = [], index = [];
  curve.forEach((p) => { for (let i = 0; i <= across; i++) { const u = i / across, a = from + (to - from) * u, r = Math.max(p.x, 0.001) * (1 - sag * Math.sin(Math.PI * u)); position.push(Math.sin(a) * r, p.y - sag * 0.5 * Math.sin(Math.PI * u) * p.x * 0.3, Math.cos(a) * r); } });
  for (let j = 0; j < curve.length - 1; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
  return mesh(g, material);
}
const flagShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, -h); s.closePath(); return s; };
const scallop = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h); s.absarc(0, -h, w / 2, 0, -Math.PI, true); s.closePath(); return s; };
/** A flag that waves. */
function flag(w, h, color) {
  const wave = new THREE.PlaneGeometry(w, h, 40, 6), p = wave.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5; p.setZ(i, Math.sin(u * 7) * 0.07 * w * (0.3 + u)); p.setY(i, p.getY(i) * (1 - u * 0.12)); }
  wave.translate(w / 2, 0, 0); wave.computeVertexNormals(); return mesh(wave, twoSided(clay(color, 0.6).clone()));
}

/** Small flags on a line that hangs between two points, with little lamps that come on after dark. */
function bunting(from, to, sag, count, start = 0) {
  const g = new THREE.Group(), a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), colors = [c.lime, c.chalk, c.teal, c.periwinkle, c.aqua];
  const spot = (t) => a.clone().lerp(b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0)), way = Math.atan2(-(b.z - a.z), b.x - a.x);
  g.add(tube(Array.from({ length: 13 }, (_, i) => spot(i / 12).toArray()), 0.012, white(), 80));
  const paper = extrude(flagShape(0.2, 0.26), 0.008, 0.004);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, f = mesh(paper, clay(colors[(i + start) % 5], 0.55)); f.position.copy(spot(t)); f.rotation.y = way; f.rotation.z = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) * 0.5 - sag * 1.2 * (1 - 2 * t) * 0.6; g.add(f);
    const lamp = mesh(ball(0.032, 18), lit('#ffffff', '#f3ffc9', 2.6)); lamp.position.copy(spot((i + 1) / count)).add(new THREE.Vector3(0, -0.02, 0)); if (i < count - 1) g.add(lamp);
  }
  return g;
}

/** The big round tent. Its door is at the front, with a glow inside. */
function marquee() {
  const g = new THREE.Group(), stripes = 24, step = (Math.PI * 2) / stripes, R = 1.42, eave = 1.2;
  const pale = twoSided(lit('#fbfdfc', '#e9f7c0', 0.74, 0.05).clone()), dark = twoSided(lit(c.teal, '#1fb5ac', 0.62).clone()); pale.userData = { night: { color: '#e9f7c0', power: 0.74, day: 0.05 } }; dark.userData = { night: { color: '#1fb5ac', power: 0.62, day: 0 } };
  for (const m of [pale, dark]) { m.roughness = 0.62; m.clearcoat = 0.12; }
  for (let i = 0; i < stripes; i++) {
    const from = (i - 0.5) * step, to = from + step, material = i % 2 ? dark : pale, door = Math.min(i, stripes - i) <= 3;
    if (!door) g.add(cloth([[R, 0], [R * 0.985, 0.6], [R, eave]], from, to, 0.012, material));
    g.add(cloth([[R + 0.2, eave - 0.03], [R * 0.86, eave + 0.32], [R * 0.52, eave + 0.86], [R * 0.24, eave + 1.52], [0.07, eave + 2.12]], from, to, 0.05, material));
    const edge = mesh(extrude(scallop(2 * (R + 0.2) * Math.sin(step / 2) * 0.985, 0.12), 0.02, 0.008), clay(i % 2 ? c.lime : '#fbfdfc', 0.6)); edge.position.set(Math.sin(i * step) * (R + 0.2), eave + 0.0, Math.cos(i * step) * (R + 0.2)); edge.rotation.y = i * step; g.add(edge);
  }
  // The door: two curtains tied back, and a stage inside with a big atom on it.
  const span = 3.5 * step;
  for (const s of [-1, 1]) {
    const curtain = new THREE.Shape(); curtain.moveTo(0, 0); curtain.lineTo(0, eave); curtain.lineTo(-0.52, eave); curtain.bezierCurveTo(-0.44, 0.9, -0.2, 0.66, -0.13, 0.5); curtain.bezierCurveTo(-0.22, 0.34, -0.26, 0.18, -0.26, 0); curtain.closePath();
    const m = mesh(extrude(curtain, 0.05, 0.02), dark); m.scale.x = s; m.position.set(Math.sin(span * s) * R, 0, Math.cos(span * s) * R); m.rotation.y = s * 0.16; g.add(m, mesh(new THREE.TorusGeometry(0.09, 0.03, 12, 32), clay(c.lime), [Math.sin(span * s) * R - s * 0.1, 0.5, Math.cos(span * s) * R + 0.05], [Math.PI / 2, 0, 0]));
  }
  g.add(mesh(cylinder(1.38, 1.38, 0.05, 72), lit('#e3f3dc', c.glow, 0.5, 0.12), [0, 0.025, 0]), mesh(cylinder(0.5, 0.56, 0.12, 64), lit(c.periwinkle, '#94a6ff', 0.6), [0, 0.09, 1.02]));
  const show = lab.atom(0.14); show.position.set(0, 0.46, 1.04); g.add(show, mesh(ball(0.142, 40), lit(c.lime, c.lime, 1.8, 0.25), [0, 0.46, 1.04]), shine(0, 0.8, 0.4, '#f3ffdc', 4.2, 4), shine(0.1, 1.0, 2.1, '#f3ffdc', 0.7, 2.4));
  g.add(mesh(ball(0.12, 28), gloss(c.lime), [0, eave + 2.16, 0]), rod([0, eave + 2.1, 0], [0, eave + 2.86, 0], 0.022, white()));
  const top = flag(0.62, 0.34, c.lime); top.position.set(0.01, eave + 2.66, 0); g.add(top);
  // Ropes and pegs.
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (Math.PI / 4), p = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; if (Math.cos(a) > 0.9) continue; g.add(rod(p(R + 0.18, eave), p(R + 0.62, 0.06), 0.011, white()), mesh(cylinder(0.028, 0.02, 0.13, 16), clay(c.navy), p(R + 0.62, 0.06))); }
  return g;
}

/** A round-bottomed show: a flask that foams over. */
export function foaming() {
  const shell = turned([[0, 0], [0.85, 0], [1.05, 0.1], [0.99, 0.34], [0.42, 1.72], [0.34, 1.92], [0.34, 2.28], [0.42, 2.34]], glass('#dff5f6', 0.12)); shell.renderOrder = 3;
  const brew = turned([[0, 0.05], [0.8, 0.05], [0.97, 0.14], [0.92, 0.34], [0.6, 1.1], [0, 1.1]], lit(c.aqua, c.aqua, 1.1, 0.06));
  const foam = [[0, 2.26, 0, 0.36], [0.3, 2.48, 0.1, 0.3], [-0.3, 2.5, 0, 0.32], [0.02, 2.78, 0.05, 0.36], [0.42, 2.15, 0.2, 0.22], [-0.46, 2.1, 0.18, 0.25], [-0.55, 1.72, 0.25, 0.18], [0.3, 2.92, 0, 0.2], [-0.27, 2.94, 0.1, 0.18], [0.1, 2.45, 0.36, 0.24], [0.56, 1.8, 0.2, 0.14], [-0.68, 1.42, 0.3, 0.12]]
    .map(([x, y, z, r], i) => mesh(ball(r), lit(['#ffffff', c.mint, '#ffffff', c.sky][i % 4], ['#cfeef0', '#7fd8c0', '#cfeef0', '#a9dcec'][i % 4], 0.5, 0.05), [x, y, z]));
  return group(brew, ...foam, shell);
}

/** A stall with a striped roof, and three test tubes on its counter. */
export function stall() {
  const g = new THREE.Group(), wide = 1.7, deep = 0.92, stripes = 8, w = (wide + 0.24) / stripes;
  g.add(mesh(box(wide, 0.62, 0.62, 0.05), clay(c.chalk, 0.6), [0, 0.33, 0.06]), mesh(box(wide + 0.14, 0.09, 0.78, 0.04), clay(c.navy, 0.45), [0, 0.68, 0.08]));
  for (let i = 0; i < 6; i++) if (i % 2) g.add(mesh(box(wide / 6 - 0.004, 0.52, 0.02, 0.008), clay(c.periwinkle, 0.6), [(i - 2.5) * (wide / 6), 0.33, 0.375]));
  const badge = star(0.13); badge.position.set(0, 0.36, 0.4); g.add(badge);
  for (const x of [-1, 1]) for (const z of [-0.42, 0.42]) g.add(rod([x * (wide / 2 + 0.02), 0, z], [x * (wide / 2 + 0.02), z < 0 ? 1.72 : 1.42, z], 0.032, white()));
  // The roof slopes to the front and ends in half-moons.
  const run = deep + 0.34, rise = -0.36, tilt = Math.atan2(-rise, run), long = Math.hypot(run, rise);
  for (let i = 0; i < stripes; i++) {
    const x = (i - (stripes - 1) / 2) * w, color = i % 2 ? lit(c.lime, '#b5d95a', 0.42) : lit('#fbfdfc', '#e3efc4', 0.42), s = mesh(box(w - 0.002, 0.045, long, 0.012), color, [x, 1.62, 0.06]); s.rotation.x = tilt; g.add(s);
    g.add(mesh(extrude(scallop(w - 0.01, 0.07), 0.028, 0.01), color, [x, 1.62 + rise / 2 + 0.02, 0.06 + run / 2 - 0.01]));
  }
  // On the counter.
  const rack = group(...[[-0.2, c.teal, 0.55], [0, c.lime, 0.72], [0.2, c.periwinkle, 0.44]].map(([x, color, fill], i) => at(testTube(0.075, 0.46, color, fill, { seed: i + 3, bubbles: 3 }), x, 0.03, 0)), mesh(box(0.66, 0.035, 0.24, 0.012), white(), [0, 0.02, 0]), mesh(box(0.66, 0.03, 0.2, 0.012), white(), [0, 0.27, 0]), ...[-0.32, 0.32].map((x) => mesh(box(0.035, 0.29, 0.22, 0.012), navy(), [x, 0.145, 0])));
  g.add(at(rack, -0.34, 0.725, 0.14, 0.12));
  const jar = group(mesh(cylinder(0.15, 0.13, 0.2, 40), lit(c.aqua, c.aqua, 1, 0.05), [0, 0.11, 0]), mesh(cylinder(0.17, 0.15, 0.32, 40), glass('#dff5f6', 0.16), [0, 0.165, 0])); g.add(at(jar, 0.3, 0.725, 0.12));
  const lens = group(mesh(new THREE.TorusGeometry(0.12, 0.024, 16, 48), white()), mesh(cylinder(0.11, 0.11, 0.012, 40), glass('#79D8DB', 0.4), [0, 0, 0], [Math.PI / 2, 0, 0]), rod([0, -0.13, 0], [0, -0.32, 0], 0.03, clay(c.teal))); lens.position.set(0.62, 0.98, 0.16); lens.rotation.set(-0.25, -0.2, 0.42); g.add(lens, shine(0, 1.3, 0.5, '#f0fbd6', 1.5, 2.2));
  return g;
}

/** The same stall by itself, seen from a corner. */
export const counter = () => turnedBy(stall());

/** A telescope on three legs, looking up. */
function telescope() {
  const scope = group(mesh(cylinder(0.15, 0.15, 0.95, 44), white()), mesh(cylinder(0.175, 0.175, 0.16, 44), clay(c.teal), [0, 0.46, 0]), mesh(cylinder(0.155, 0.155, 0.1, 44), clay(c.periwinkle), [0, 0.02, 0]), mesh(cylinder(0.1, 0.1, 0.24, 40), clay(c.navy), [0, -0.56, 0]), mesh(cylinder(0.14, 0.14, 0.02, 40), lit(c.aqua, c.aqua, 0.7), [0, 0.535, 0]));
  scope.position.set(0, 1.04, 0); scope.rotation.z = 0.86;
  return group(scope, mesh(ball(0.08, 24), clay(c.navy), [0, 0.92, 0]), ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.4; return rod([0, 0.9, 0], [Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], 0.028, clay(c.navy)); }));
}
/** The toy rocket on its launch pad. */
function launch() {
  const ship = lab.rocket().children[0]; ship.position.set(0, 1.86, 0); ship.rotation.set(0, -0.2, 0);
  return group(sized(group(ship), 1), mesh(cylinder(0.92, 1.02, 0.2, 64), clay(c.navy, 0.5), [0, 0.1, 0]), mesh(cylinder(0.76, 0.76, 0.06, 64), clay(c.aqua, 0.6), [0, 0.22, 0]), ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.9; return rod([Math.sin(a) * 0.4, 0.2, Math.cos(a) * 0.4], [Math.sin(a) * 0.34, 0.56, Math.cos(a) * 0.34], 0.05, white()); }));
}
const inflated = (color) => turned([[0.05, -0.78], [0.2, -0.66], [0.5, -0.3], [0.62, 0.16], [0.42, 0.6], [0, 0.76]], gloss(color), 72);
/** Balloons on strings, tied to one spot. */
const bunch = (list) => group(...list.flatMap(([x, y, z, size, color]) => { const b = inflated(color); b.position.set(x, y, z); b.scale.setScalar(size); b.rotation.z = -x * 0.35; return [b, tube([[0, 0, 0], [x * 0.35, y * 0.42, z * 0.4], [x * 0.96, y - size * 0.8, z]], 0.009, white(), 40)]; }));

export function fair(turn = -0.3) {
  const g = island(4.35, 2.75, 1.9);
  g.add(at(roundPatch(2.0, '#d9f0cf'), -0.55, 0, -0.55), at(marquee(), -0.55, 0.02, -0.62, 0.42));
  g.add(at(sized(stall(), 0.98), 2.32, 0, 0.42, 0.1));
  g.add(at(group(mesh(cylinder(0.62, 0.68, 0.18, 64), clay(c.chalk), [0, 0.09, 0]), mesh(cylinder(0.56, 0.56, 0.04, 64), lit(c.lime, c.lime, 0.7), [0, 0.19, 0]), at(sized(foaming(), 0.5), 0, 0.2, 0)), -2.72, 0, 0.86));
  g.add(at(sized(launch(), 0.62), -2.98, 0, -1.02, 0.5), at(sized(telescope(), 0.86), 1.95, 0, -1.72, 0.7));
  g.add(at(standing('explorer', 0.2), 1.12, 0, 1.62, 0.3), at(standing('dreamer', 0.2), -1.74, 0, 1.62, 0.52), at(standing('maker', 0.2), 2.62, 0, 1.36, 0.55));
  g.add(at(bunch([[-0.2, 1.62, 0, 0.36, c.periwinkle], [0.3, 1.86, -0.05, 0.38, c.teal], [0.02, 2.3, 0.05, 0.36, c.lime]]), 3.42, 0.02, -0.2));
  const pole = (x, z, high) => { g.add(rod([x, 0, z], [x, high, z], 0.03, white()), mesh(ball(0.055, 20), clay(c.lime), [x, high + 0.03, z])); return [x, high, z]; };
  const mast = [-0.55, 3.28, -0.62];
  g.add(bunting(mast, pole(-3.75, 0.62, 1.5), 0.26, 14), bunting(mast, pole(3.98, -0.5, 1.5), 0.34, 17, 2), bunting(mast, pole(3.1, -1.72, 1.6), 0.3, 14, 4), bunting(mast, pole(-3.0, -1.72, 1.6), 0.2, 10, 1));
  g.add(stones([[0.25, 1.04], [0.42, 1.36, 1.1], [0.42, 1.76], [0.3, 2.12, 1.15], [0.1, 2.46, 0.9]]));
  for (const [x, z] of [[-0.12, 1.5], [0.86, 1.98], [-0.32, 2.2]]) g.add(rod([x, 0, z], [x, 0.24, z], 0.018, navy()), mesh(ball(0.065, 24), lit('#ffffff', '#f3ffc9', 2.2), [x, 0.28, z]), shine(x, 0.34, z, '#f0fbd6', 0.5, 1.5)); // lamps along the path
  g.add(shine(-2.72, 0.9, 1.5, '#8fe9ea', 1.8, 2.6), shine(-2.4, 1.1, -0.3, '#f0fbd6', 1.2, 2.6), shine(3.3, 1.2, 0.6, '#f0fbd6', 1.2, 2.6));
  g.add(woods([[-3.95, -0.42, 0.95, 'cone', '#4f9f82'], [-2.2, -2.02, 1.05], [0.5, -2.36, 0.95, 'cone', '#4f9f82'], [2.7, -1.86, 1.05, 'cloud'], [3.72, -1.02, 0.75, 'cone', '#C9E76F'], [4.02, 0.32, 0.66, 'ball', '#a4d98f'], [-4.06, 0.2, 0.62, 'cloud', '#7cc7a8'], [-0.95, 2.42, 0.4, 'ball', '#a4d98f'], [1.45, 2.3, 0.44, 'ball', '#7cc7a8'], [3.6, 1.02, 0.46, 'cloud', '#6fc0a0']]));
  return turnedBy(g, turn);
}

/* ---------- the school ---------- */
/** A pencil standing on its flat end. */
export function pencil(high, color, r = 0.07) {
  const six = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 6), flat = (geometry) => { const g = geometry.toNonIndexed(); g.computeVertexNormals(); return g; };
  return group(mesh(flat(six(r, r, high)), clay(color, 0.5), [0, high / 2, 0]), mesh(cylinder(r * 0.42, r * 0.96, r * 1.5, 40), clay('#f1f6ee', 0.8), [0, high + r * 0.75, 0]), mesh(cylinder(0.004, r * 0.42, r * 0.95, 32), clay(c.navy, 0.5), [0, high + r * 1.97, 0]));
}
/** A bed of seedlings. */
function bed(count) {
  const wide = count * 0.24 + 0.1, g = group(mesh(box(wide, 0.2, 0.36, 0.04), white(), [0, 0.1, 0]), mesh(box(wide - 0.08, 0.03, 0.28, 0.01), clay('#24506b', 0.95), [0, 0.2, 0])), leafy = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6 });
  for (let i = 0; i < count; i++) { const x = (i - (count - 1) / 2) * 0.24, high = 0.1 + (i % 3) * 0.05; g.add(rod([x, 0.2, 0], [x, 0.24 + high, 0], 0.012, clay('#3b9476'))); for (const turn of [0.4 + i, 3.5 + i]) { const l = leaf(0.17, leafy); l.position.set(x, 0.23 + high, 0); l.rotation.y = turn; g.add(l); } }
  return g;
}
/** The school of the city, closer up, with sunlight for power on one wing. */
export function building() {
  const g = school(); g.children[0].rotation.y = 0;
  const slope = Math.atan2(0.52, 0.62), roof = new THREE.Group(); roof.position.set(1.05, 1.26, 0.325); roof.rotation.x = slope;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) roof.add(mesh(box(0.27, 0.025, 0.24, 0.01), gloss('#1f5f8c'), [(i - 1) * 0.3, 0.06, (j - 0.5) * 0.27]), mesh(box(0.005, 0.03, 0.23, 0.002), clay('#a9d4e6'), [(i - 1) * 0.3, 0.062, (j - 0.5) * 0.27]));
  g.add(roof); return g;
}
/** Hop from number to number. */
function hopscotch() {
  const g = new THREE.Group(), colors = [c.lime, '#ffffff', c.aqua, c.periwinkle, '#ffffff', c.mint, c.lime, c.aqua, '#ffffff'], rows = [1, 1, 2, 1, 2, 1]; let n = 0;
  rows.forEach((wide, row) => { for (let i = 0; i < wide; i++) g.add(mesh(box(0.27, 0.045, 0.27, 0.03), clay(colors[n++ % 9], 0.7), [(i - (wide - 1) / 2) * 0.3, 0.075, -row * 0.3])); });
  return g;
}

export function schoolyard(turn = -0.3) {
  const g = island(4.35, 2.75, 4.4);
  g.add(patch([[-1.5, -0.2], [2.3, -0.2], [2.3, 0.55], [1.1, 0.75], [0.95, 2.45], [-0.25, 2.5], [-0.35, 0.75], [-1.5, 0.55]], '#dcefe6'));
  g.add(at(sized(building(), 1.34), 0.38, 0.02, -1.0));
  g.add(at(hopscotch(), 0.36, 0, 2.18));
  // The microscope that everyone can walk around.
  const scope = sized(lab.microscope(), 0.7); scope.position.set(0, 1.27, 0); g.add(at(group(mesh(cylinder(1.02, 1.1, 0.16, 72), clay(c.chalk), [0, 0.08, 0]), mesh(cylinder(0.94, 0.94, 0.03, 72), clay(c.periwinkle, 0.7), [0, 0.165, 0]), scope), -2.72, 0, 0.42, 0.5));
  // The road and the bus.
  const drive = bus(); drive.children[0].rotation.y = 0; g.add(patch([[1.5, 1.5], [3.45, 0.62], [3.78, 1.12], [1.85, 2.12]], '#7fa3b4', 0.03), at(sized(drive, 1.12), 2.62, 0.03, 1.34, 0.44));
  g.add(at(group(rod([0, 0, 0], [0, 1.25, 0], 0.035, white()), mesh(cylinder(0.22, 0.26, 0.1, 40), clay(c.chalk), [0, 0.05, 0]), at(sized(lab.planet(), 0.44), 0, 1.6, 0)), 3.42, 0, -0.62));
  g.add(at(bed(4), -1.62, 0, 1.92, 0.28), at(bed(3), -2.5, 0, 1.86, -0.24));
  const { rim } = g.userData, crayons = [c.teal, c.lime, c.periwinkle, c.aqua, c.mint];
  for (const [from, to, count] of [[2.55, 3.55, 13], [-0.22, 0.62, 11]]) for (let i = 0; i < count; i++) { const p = rim(from + ((to - from) * i) / (count - 1), 0.955, 0); g.add(at(pencil(0.34 + (i % 2) * 0.05, crayons[i % 5], 0.06), p.x, 0, p.z, i)); }
  g.add(at(standing('dreamer', 0.2), -0.12, 0.05, 1.08, 0.3), at(standing('maker', 0.2), -1.5, 0, 0.98, -0.2), at(standing('explorer', 0.2), 3.55, 0, 0.42, 0.5));
  g.add(woods([[-3.7, -0.62, 1.05, 'cone', '#4f9f82'], [-3.1, -1.3, 1.25, 'ball', '#6fc0a0'], [-2.3, -1.72, 1.05, 'cloud', '#8fd0b0'], [-1.9, -0.82, 0.62, 'ball', '#a4d98f'], [2.75, -1.62, 1.2, 'ball', '#6fc0a0'], [3.4, -1.32, 0.85, 'cone', '#C9E76F'], [1.42, 2.32, 0.44, 'ball', '#7cc7a8'], [-0.72, 2.45, 0.42, 'ball', '#a4d98f'], [-3.6, 1.12, 0.6, 'cloud', '#7cc7a8']]));
  g.add(shine(-2.5, 1.3, 1.5, '#8fe9ea', 2.2, 3), shine(0.38, 0.8, 0.5, '#f3ffdc', 1.8, 2.6), shine(0.5, 0.7, 2.2, '#f0fbd6', 1, 2.2), shine(2.1, 1.0, 2.3, '#f0fbd6', 1.5, 2.6), shine(3.3, 1.3, 0.2, '#a9bcff', 1.4, 2.2));
  return turnedBy(g, turn);
}

/* ---------- the lab ---------- */
/** A round house with a dome that opens, and a telescope that looks out of it. */
export function observatory() {
  const g = new THREE.Group(), R = 1.3, wall = 0.94, way = 0.6, gap = 0.7, rise = 0.84, foot = 0.12, dome = new THREE.Group();
  const around = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], over = (a, up, r) => [Math.sin(a) * Math.cos(up) * r, Math.sin(up) * r, Math.cos(a) * Math.cos(up) * r];
  g.add(mesh(cylinder(R + 0.12, R + 0.16, foot, 96), clay(c.stone), [0, foot / 2, 0]), mesh(cylinder(R, R, wall, 96), clay(c.chalk, 0.6), [0, foot + wall / 2, 0]), mesh(new THREE.TorusGeometry(R + 0.015, 0.055, 20, 128), clay(c.lime, 0.5), [0, foot + wall, 0], [Math.PI / 2, 0, 0]));
  for (const a of [-1.12, -0.58, 0.58, 1.12]) { const w = pane(0.3, 0.52, { bars: 1 }); w.position.set(...around(a, R + 0.005, 0.38)); w.rotation.y = a; g.add(w); }
  g.add(mesh(extrude(arch(0.58, 0.8), 0.05, 0.02), white(), [0, foot, R - 0.02]), mesh(extrude(arch(0.44, 0.71), 0.04, 0.015), clay(c.teal, 0.5), [0, foot, R + 0.035]), mesh(ball(0.03, 18), clay(c.lime), [0.13, foot + 0.34, R + 0.1]));
  for (const [i, w] of [0.98, 0.76].entries()) g.add(mesh(box(w, 0.07, 0.3, 0.025), clay(c.chalk), [0, 0.035 + i * 0.06, R + 0.3 - i * 0.14]));
  // The dome, open towards the sky on the right.
  const shell = (r, material, from = 0) => mesh(new THREE.SphereGeometry(r, 140, 56, way + Math.PI / 2 + gap / 2, Math.PI * 2 - gap, from, Math.PI / 2 - from), material), inside = lit(c.navy, '#5fd0c4', 0.5).clone(); inside.side = THREE.BackSide; inside.userData = { night: { color: '#5fd0c4', power: 0.5, day: 0 } };
  dome.position.y = foot + wall + 0.03; dome.add(shell(R + 0.03, gloss(c.periwinkle)), shell(R - 0.03, inside), mesh(cylinder(R, R, 0.03, 96), clay(c.navy), [0, 0.01, 0]));
  for (let i = 1; i < 11; i++) { const a = way + gap / 2 + ((Math.PI * 2 - gap) * i) / 11; dome.add(tube(Array.from({ length: 16 }, (_, k) => over(a, (k / 15) * 1.5, R + 0.035)), 0.011, clay('#c9d5f4'), 60)); }
  for (const s of [-1, 1]) dome.add(tube(Array.from({ length: 20 }, (_, k) => over(way + (s * gap) / 2, (k / 19) * 1.54, R + 0.035)), 0.045, white(), 90));
  dome.add(mesh(ball(0.1, 28), gloss(c.lime), [0, R + 0.07, 0]));
  // The telescope.
  const scope = group(mesh(cylinder(0.24, 0.24, 1.5, 64), white(), [0, 0.95, 0]), mesh(cylinder(0.275, 0.275, 0.2, 64), clay(c.teal, 0.45), [0, 1.66, 0]), mesh(cylinder(0.25, 0.25, 0.1, 64), clay(c.lime, 0.45), [0, 1.36, 0]), mesh(cylinder(0.225, 0.225, 0.03, 64), lit(c.aqua, c.aqua, 1.6, 0.16), [0, 1.765, 0]));
  scope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...over(way, rise, 1))); scope.position.y = 0.1; dome.add(scope); g.add(dome, shine(0, 1.5, 0.3, '#8ff0dc', 2.4, 3));
  return g;
}
/** Three gears that drive each other. */
function clockwork() {
  const g = new THREE.Group(), all = [[12, 0.92, c.teal, 0, 0, 0.06], [9, 0.62, c.lime, 1.5, 0.92, 0.28], [7, 0.42, c.periwinkle, 1.28, -0.8, 0.2]];
  for (const [teeth, r, color, x, y, turn] of all) { const w = gear(teeth, r, color); w.position.set(x, y, 0); w.rotation.z = turn; g.add(w, mesh(cylinder(r * 0.3, r * 0.3, 0.62, 40), navy(), [x, y, -0.12], [Math.PI / 2, 0, 0]), rod([x, y, -0.32], [0.62, -1.75, -0.32], 0.1, white())); }
  g.add(mesh(box(2.3, 0.34, 0.86, 0.1), clay(c.chalk), [0.62, -1.78, -0.12]), mesh(box(1.9, 0.08, 0.62, 0.03), clay(c.navy, 0.45), [0.62, -1.58, -0.12]));
  g.position.y = 1.95; return group(g);
}
/** Three test tubes in their stand. */
function tubeRack() {
  return group(...[[-0.2, c.teal, 0.55], [0, c.lime, 0.74], [0.2, c.periwinkle, 0.46]].map(([x, color, fill], i) => at(testTube(0.07, 0.42, color, fill, { seed: i + 3, bubbles: 3 }), x, 0.03, 0)), mesh(box(0.62, 0.035, 0.22, 0.012), white(), [0, 0.02, 0]), mesh(box(0.62, 0.03, 0.18, 0.012), white(), [0, 0.25, 0]), ...[-0.3, 0.3].map((x) => mesh(box(0.035, 0.28, 0.2, 0.012), white(), [x, 0.14, 0])));
}
/** A round flask on its ring, and what comes out of it. */
export function boilingFlask(brew = c.aqua) {
  return group(mesh(ball(0.15, 40), lit(brew, brew, 1, 0.08), [0, 0.2, 0]), mesh(ball(0.18, 48), glass('#dff5f6', 0.18), [0, 0.21, 0]), mesh(cylinder(0.05, 0.05, 0.16, 32), glass('#dff5f6', 0.2), [0, 0.43, 0]), mesh(new THREE.TorusGeometry(0.1, 0.02, 12, 40), clay(c.teal), [0, 0.05, 0], [Math.PI / 2, 0, 0]), ...[[0, 0.58, 0, 0.075], [0.07, 0.68, 0.02, 0.055], [-0.05, 0.75, 0, 0.045], [0.02, 0.85, 0, 0.032]].map(([x, y, z, r], i) => mesh(ball(r, 24), lit(['#ffffff', c.mint][i % 2], '#cfeef0', 0.5, 0.05), [x, y, z])));
}
/** The long table where things are tried out. */
function bench() {
  const g = new THREE.Group(), top = 0.5, on = (object, x, z = 0, turn = 0) => at(object, x, top + 0.03, z, turn);
  g.add(mesh(box(3.1, 0.09, 0.66, 0.04), clay(c.navy, 0.45), [0, top, 0]));
  for (const x of [-1.12, 1.12]) { g.add(mesh(box(0.62, top - 0.04, 0.54, 0.05), clay(c.chalk, 0.6), [x, top / 2 - 0.02, 0])); for (let i = 0; i < 2; i++) g.add(mesh(box(0.5, 0.17, 0.03, 0.015), clay(x < 0 ? [c.periwinkle, c.aqua][i] : [c.aqua, c.periwinkle][i], 0.6), [x, 0.34 - i * 0.2, 0.275]), mesh(ball(0.025, 16), white(), [x, 0.34 - i * 0.2, 0.3])); }
  const rack = tubeRack(), boiling = boilingFlask();
  const model = sized(lab.molecule(), 0.23); model.position.y = 0.32; model.rotation.y = -0.3;
  const book = group(...[-1, 1].map((s) => { const page = mesh(box(0.24, 0.02, 0.3, 0.008), white(), [s * 0.115, 0.03, 0], [0, 0, s * 0.1]); return page; }), mesh(box(0.5, 0.014, 0.33, 0.006), clay(c.teal), [0, 0.007, 0]), ...[0, 1, 2].map((i) => mesh(box(0.14, 0.004, 0.018, 0.002), clay(c.periwinkle), [-0.12, 0.052, -0.07 + i * 0.06], [0, 0, -0.1])), mesh(ball(0.035, 20), clay(c.lime), [0.12, 0.05, 0]));
  g.add(on(rack, -1.12, 0, 0.1), on(boiling, -0.42, 0.02), on(book, 0.24, 0.1, 0.16), on(group(model), 0.92, -0.02), on(at(tree(0.28, '#a4d98f'), 0, 0, 0), 1.36, 0.08));
  return g;
}
/** A tower of blocks. */
const tower = (list, size = 0.3) => group(...list.map((color, i) => mesh(box(size, size, size, 0.045), clay(color, 0.5), [(i % 2 ? 1 : -1) * 0.012, size * (i + 0.5), 0], [0, i * 0.24, 0])));
/** It turns the wind into light. */
function windmill(high = 2.7) {
  const blade = new THREE.Shape(); blade.moveTo(-0.03, 0); blade.bezierCurveTo(-0.13, 0.22, -0.08, 0.7, 0, 0.98); blade.bezierCurveTo(0.05, 0.7, 0.06, 0.3, 0.03, 0); blade.closePath(); const wing = extrude(blade, 0.03, 0.012);
  const head = group(mesh(new THREE.CapsuleGeometry(0.085, 0.2, 12, 32), clay(c.teal, 0.5), [0, 0, -0.04], [Math.PI / 2, 0, 0]), ...[0, 1, 2].map((i) => mesh(wing, white(), [0, 0, 0.12], [0, 0, 0.35 + i * 2.094])), mesh(ball(0.085, 28), clay(c.lime, 0.5), [0, 0, 0.15])); head.position.y = high;
  return group(mesh(cylinder(0.045, 0.075, high, 32), white(), [0, high / 2, 0]), mesh(cylinder(0.2, 0.24, 0.08, 40), clay(c.chalk), [0, 0.04, 0]), head);
}
/** A plant that has grown the way a molecule is drawn. */
const molecules = (size, colors) => sized(group(rod([0, 0, 0], [0, 0.62, 0], 0.035, white()), rod([0, 0.42, 0], [0.26, 0.66, 0.05], 0.028, white()), rod([0, 0.36, 0], [-0.24, 0.52, 0.06], 0.028, white()), mesh(ball(0.19, 32), gloss(colors[0]), [0, 0.74, 0]), mesh(ball(0.12, 28), gloss(colors[1]), [0.3, 0.7, 0.06]), mesh(ball(0.1, 28), gloss(colors[2]), [-0.28, 0.55, 0.07])), size);

export function workshop(turn = -0.3) {
  const g = island(4.35, 2.75, 3.1), { rim } = g.userData, pad = (r, color = c.periwinkle) => group(mesh(cylinder(r, r * 1.08, 0.16, 72), clay(c.chalk), [0, 0.08, 0]), mesh(cylinder(r * 0.92, r * 0.92, 0.03, 72), clay(color, 0.7), [0, 0.165, 0]));
  g.add(at(roundPatch(1.72, '#d9f0cf'), 0.36, 0, -0.84), at(observatory(), 0.36, 0.03, -0.88, 0.1));
  // The flask with a plant that flowers into an atom.
  const plant = sized(lab.growingFlask(), 0.64); plant.position.y = 1.0; g.add(at(group(pad(1.02), plant), -2.62, 0, -0.3, 0.5));
  g.add(tube([[-1.94, 0.5, -0.24], [-1.7, 0.74, -0.22], [-1.46, 0.52, -0.2], [-1.58, 0.3, -0.2], [-1.78, 0.5, -0.24], [-1.56, 0.78, -0.3], [-1.2, 0.62, -0.42], [-0.86, 0.6, -0.62]], 0.055, lit(c.aqua, c.aqua, 1, 0.1), 200)); // what it grows on flows over to the house
  g.add(at(sized(clockwork(), 0.6), 2.3, 0, -1.04, 0.12), at(windmill(2.75), 3.62, 0, -0.98, 0.35));
  g.add(at(bench(), -0.22, 0, 1.6, 0.05));
  // The robot puts the last ball on the tower.
  const arm = props.arm(); arm.scale.setScalar(0.62); arm.position.y = 0.98; g.add(at(group(arm), 3.3, 0, 0.5, Math.PI + 0.7), at(tower([c.periwinkle, c.aqua], 0.36), 2.44, 0, 0.92, 0.3));
  g.add(at(standing('maker', 0.2), -2.06, 0, 1.36, 0.42), at(standing('dreamer', 0.2), 1.62, 0, 1.28, 0.42), at(standing('explorer', 0.2), 2.66, 0, 1.52, 0.1));
  for (let i = 0; i < 7; i++) { const p = rim(2.62 + i * 0.135, 0.94, 0); g.add(at(testTube(0.075, 0.42 + (i % 2) * 0.07, [c.teal, c.lime, c.periwinkle, c.aqua][i % 4], 0.5 + (i % 3) * 0.12, { seed: i + 2, bubbles: 2 }), p.x, 0, p.z)); }
  g.add(at(molecules(0.62, [c.teal, c.lime, c.periwinkle]), 1.36, 0, 2.2), at(molecules(0.56, [c.lime, c.teal, c.aqua]), -1.42, 0, 2.3), at(molecules(0.6, [c.periwinkle, c.aqua, c.lime]), 3.92, 0, 0.62));
  g.add(woods([[-3.56, -0.98, 1.05, 'cone', '#4f9f82'], [-1.62, -1.92, 1.2, 'ball', '#6fc0a0'], [-0.98, -2.12, 0.95, 'cone', '#4f9f82'], [1.86, -2.02, 1.1, 'cloud', '#8fd0b0'], [2.92, -1.72, 0.85, 'cone', '#C9E76F'], [4.02, -0.2, 0.6, 'ball', '#a4d98f'], [0.4, 2.46, 0.4, 'ball', '#7cc7a8'], [-0.5, 2.46, 0.34, 'ball', '#a4d98f']]));
  for (const [x, z] of [[-3.3, 1.02], [1.98, 1.86], [3.36, 1.42]]) g.add(rod([x, 0, z], [x, 0.24, z], 0.018, navy()), mesh(ball(0.065, 24), lit('#ffffff', '#f3ffc9', 2.2), [x, 0.28, z]), shine(x, 0.34, z, '#f0fbd6', 0.7, 1.7));
  g.add(shine(-2.6, 1.0, 0.7, '#8fe9ea', 2.4, 3), shine(-0.2, 1.1, 2.0, '#f0fbd6', 1.1, 2.4), shine(2.5, 1.7, 0.1, '#f0fbd6', 1.4, 2.8), shine(0.36, 0.7, 0.9, '#f3ffdc', 0.8, 2));
  return turnedBy(g, turn);
}
/** Two of the crew build something that neither would build alone. */
export function together() {
  const g = group(mesh(cylinder(1.5, 1.56, 0.1, 96), clay(c.chalk), [0, 0.05, 0]), mesh(new THREE.TorusGeometry(1.5, 0.045, 16, 96), clay(c.lime), [0, 0.1, 0], [Math.PI / 2, 0, 0]));
  g.add(at(tower([c.teal, c.lime, c.periwinkle, c.aqua], 0.36), 0, 0.1, 0.1, 0.4), at(tower([c.periwinkle], 0.3), 0.42, 0.1, 0.62, 0.2), at(tower([c.lime], 0.26), -0.3, 0.1, 0.86, 0.9));
  const top = star(0.2); top.position.set(0, 1.82, 0.1); top.rotation.y = 0.2; g.add(top, at(standing('explorer', 0.3), -0.92, 0.1, 0.12, 0.42), at(standing('dreamer', 0.3), 0.94, 0.1, 0.02, -0.34));
  return turnedBy(g, 0);
}
/** A round plate to stand on */
export const plate = (r, color) => group(mesh(cylinder(r, r + 0.06, 0.1, 96), clay(c.chalk), [0, 0.05, 0]), mesh(new THREE.TorusGeometry(r, 0.045, 16, 96), clay(color), [0, 0.1, 0], [Math.PI / 2, 0, 0]));

/** Before anything starts: a checklist taller than the crew, a first-aid case and goggles. For the Safety page. */
export function check() {
  const list = props.clipboard(); list.rotation.set(-0.1, 0.2, 0); list.scale.setScalar(0.94); list.position.set(-0.2, 1.4, -0.4);
  const handle = new THREE.TorusGeometry(0.2, 0.05, 20, 60, Math.PI), cross = [[0.36, 0.12], [0.12, 0.36]].map(([w, h]) => mesh(box(w, h, 0.05, 0.02), clay('#ffffff', 0.4), [0, 0.38, 0.25]));
  const firstAid = group(mesh(box(1.02, 0.72, 0.46, 0.13), gloss(c.green), [0, 0.37, 0]), mesh(box(1.035, 0.035, 0.475, 0.01), navy(), [0, 0.52, 0]), mesh(handle, navy(), [0, 0.72, 0]), ...cross);
  const lens = (x) => group(mesh(new THREE.TorusGeometry(0.17, 0.05, 20, 72), gloss(c.periwinkle), [x, 0, 0]), mesh(cylinder(0.16, 0.16, 0.03, 56), glass(c.aqua, 0.45, c.aqua), [x, 0, 0], [Math.PI / 2, 0, 0]));
  const goggles = group(lens(-0.21), lens(0.21), tube([[-0.36, 0, 0], [-0.44, 0.02, -0.2], [-0.2, 0.05, -0.46], [0.2, 0.05, -0.46], [0.44, 0.02, -0.2], [0.36, 0, 0]], 0.035, clay(c.teal), 120));
  goggles.rotation.x = -0.5;
  return turnedBy(group(plate(1.95, c.lime), list, at(standing('maker', 0.34), 1.14, 0.1, 0.5, -0.3), at(sized(firstAid, 0.86), -1.32, 0.1, 0.72, 0.3), at(group(goggles), -0.2, 0.3, 1.36, 0.1)), -0.16);
}

/* ---------- the club ---------- */
/** A piece of a jigsaw, lying flat. Its sides in turn, from the front to the left: 1 has a tab, -1 a notch, 0 is straight. */
export function piece(size, sides, color, high = 0.16) {
  const tab = [[0.36, 0], [0.385, 0.012], [0.398, 0.034]]; for (let i = 0; i <= 26; i++) { const a = (225 - i * 10.385) * (Math.PI / 180); tab.push([0.5 + Math.cos(a) * 0.15, 0.165 + Math.sin(a) * 0.15]); } tab.push([0.602, 0.034], [0.615, 0.012], [0.64, 0]);
  const s = new THREE.Shape(), corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], bevel = 0.03; s.moveTo(-0.5 * size, -0.5 * size);
  sides.forEach((kind, k) => { const [ax, ay] = corners[k], [bx, by] = corners[(k + 1) % 4], [dx, dy] = [bx - ax, by - ay]; if (kind) for (const [u, w] of tab) s.lineTo((ax + dx * u + dy * w * kind) * size, (ay + dy * u - dx * w * kind) * size); s.lineTo(bx * size, by * size); });
  const g = extrude(s, high - bevel * 2, bevel, 8); g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); return mesh(g, clay(color, 0.55));
}
/** A school bag. */
export const bag = (color, trim) => group(mesh(box(0.36, 0.44, 0.2, 0.09), clay(color, 0.6), [0, 0.23, 0]), mesh(box(0.28, 0.19, 0.1, 0.045), clay(trim, 0.6), [0, 0.15, 0.1]), mesh(box(0.3, 0.03, 0.21, 0.012), white(), [0, 0.34, 0.005]), mesh(new THREE.TorusGeometry(0.06, 0.018, 12, 36, Math.PI), navy(), [0, 0.44, 0]), mesh(ball(0.022, 16), white(), [0, 0.21, 0.155]));
/** A robot small enough to stand under a table. */
function robot() {
  return group(mesh(box(0.27, 0.24, 0.22, 0.06), gloss('#fbfdfb'), [0, 0.23, 0]), mesh(box(0.24, 0.17, 0.2, 0.06), gloss(c.periwinkle), [0, 0.46, 0]), mesh(box(0.18, 0.09, 0.03, 0.03), clay(c.navy), [0, 0.46, 0.095]), ...[-0.045, 0.045].map((x) => mesh(ball(0.02, 16), lit(c.lime, c.lime, 2.4, 0.5), [x, 0.46, 0.112])),
    rod([0, 0.54, 0], [0, 0.63, 0], 0.01, navy()), mesh(ball(0.028, 16), lit(c.lime, c.lime, 2, 0.4), [0, 0.65, 0]), ...[-0.15, 0.15].map((x) => mesh(cylinder(0.09, 0.09, 0.05, 32), navy(), [x, 0.09, 0], [0, 0, Math.PI / 2])), mesh(box(0.1, 0.06, 0.02, 0.01), lit(c.aqua, c.aqua, 1.6, 0.2), [0, 0.24, 0.112]));
}
/** A school with its front taken off, like a doll's house: experiments, building, plants and coding each have a room, and the telescope stands on the roof. */
function openHouse() {
  const g = new THREE.Group(), wide = 3.9, deep = 1.08, high = 1.22, middle = wide / 4, wall = clay(c.chalk, 0.6), floor = (k) => k * high + 0.09, back = -deep / 2 + 0.06;
  for (let k = 0; k < 3; k++) g.add(mesh(box(wide + 0.14, 0.1, deep + 0.12, 0.03), clay(k ? '#e9f4ee' : c.stone, 0.6), [0, k * high + 0.045, 0]));
  for (const x of [-wide / 2, 0, wide / 2]) for (let k = 0; k < 2; k++) g.add(mesh(box(0.08, high - 0.08, deep, 0.02), wall, [x, k * high + high / 2 + 0.05, 0]));
  const paper = (color) => { const m = lit(color, color, 0.3, 0.22).clone(); m.roughness = 0.8; m.clearcoat = 0; m.userData = { night: { color, power: 0.3, day: 0.22 } }; return m; }; // little daylight gets in here
  const paint = { '-1 0': '#bfe8da', '1 0': '#cfdaf6', '-1 1': '#dcefb0', '1 1': '#bfe4f0' };
  for (const [key, color] of Object.entries(paint)) { const [side, k] = key.split(' ').map(Number); g.add(mesh(box(wide / 2 - 0.08, high - 0.1, 0.05, 0.01), paper(color), [side * middle, k * high + high / 2 + 0.05, -deep / 2 + 0.03]), at(pane(0.3, 0.5), side * (middle + 0.62), floor(k) + 0.34, back), mesh(ball(0.075, 28), lit('#ffffff', '#f3ffc9', 2.4), [side * middle, (k + 1) * high - 0.1, 0.12]), shine(side * middle, floor(k) + 0.72, 0.3, '#f3ffdc', 1.5, 2.1)); }
  for (const k of [0, 1]) { const w = pane(0.34, 0.56, { bars: 1 }); w.position.set(wide / 2 + 0.045, floor(k) + 0.26, 0); w.rotation.y = Math.PI / 2; g.add(w); }
  const table = (x, k, long, tall, fronts) => { g.add(mesh(box(long, 0.07, 0.48, 0.03), clay(c.navy, 0.45), [x, floor(k) + tall, 0.16])); for (const [i, s] of [-1, 1].entries()) g.add(mesh(box(0.3, tall - 0.03, 0.4, 0.04), wall, [x + s * (long / 2 - 0.2), floor(k) + tall / 2 - 0.015, 0.16]), mesh(box(0.22, tall * 0.62, 0.03, 0.02), clay(fronts[i], 0.6), [x + s * (long / 2 - 0.2), floor(k) + tall / 2 - 0.02, 0.365])); return floor(k) + tall + 0.035; };
  // Experiments.
  const a = table(-middle, 0, 1.46, 0.34, [c.aqua, c.periwinkle]); g.add(at(sized(foaming(), 0.21), -middle - 0.36, a, 0.16), at(sized(tubeRack(), 1.06), -middle + 0.34, a, 0.17, -0.1));
  // Building: gears on the wall, and a bridge of blocks.
  for (const [teeth, r, color, x, y, turn] of [[12, 0.92, c.teal, -0.46, 0.42, 0.06], [9, 0.62, c.lime, 0.035, 0.66, 0.3], [7, 0.42, c.periwinkle, -0.035, 0.18, 0.2]]) { const w = sized(gear(teeth, r, color), 0.33); w.position.set(middle + x, floor(0) + y, -0.02); w.rotation.z = turn; g.add(w, mesh(cylinder(r * 0.1, r * 0.1, 0.9, 24), navy(), [middle + x, floor(0) + y, -0.42], [Math.PI / 2, 0, 0])); }
  g.add(at(tower([c.teal, c.lime, c.aqua], 0.21), middle + 0.24, floor(0), 0.26, 0.1), at(tower([c.periwinkle, c.teal, c.lime], 0.21), middle + 0.78, floor(0), 0.26, -0.12), mesh(box(0.82, 0.075, 0.22, 0.03), white(), [middle + 0.51, floor(0) + 0.67, 0.26]), mesh(box(0.2, 0.1, 0.13, 0.04), gloss(c.lime), [middle + 0.5, floor(0) + 0.77, 0.26]), ...[-0.06, 0.06].map((x) => mesh(cylinder(0.035, 0.035, 0.15, 24), navy(), [middle + 0.5 + x, floor(0) + 0.735, 0.26], [Math.PI / 2, 0, 0])));
  // Plants.
  const plant = sized(props.sprout(), 0.29); plant.position.set(-middle - 0.42, floor(1) + 0.35, 0.2); g.add(plant, at(sized(bed(3), 0.92), -middle + 0.46, floor(1), 0.32, -0.1));
  g.add(mesh(cylinder(0.27, 0.29, 0.07, 48), white(), [-middle + 0.34, floor(1) + 0.32, -0.18]), mesh(cylinder(0.2, 0.24, 0.3, 48), wall, [-middle + 0.34, floor(1) + 0.15, -0.18]), at(tree(0.44, '#6fc0a0'), -middle + 0.28, floor(1) + 0.34, -0.16), at(tree(0.32, c.lime), -middle + 0.43, floor(1) + 0.34, -0.12), mesh(new THREE.SphereGeometry(0.25, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), glass('#dff5f6', 0.16), [-middle + 0.34, floor(1) + 0.35, -0.18]));
  // Coding.
  const d = table(middle - 0.2, 1, 1.1, 0.3, [c.lime, c.aqua]), screen = group(mesh(box(0.86, 0.56, 0.06, 0.04), clay(c.chalk, 0.4), [0, 0.33, 0]), mesh(box(0.78, 0.48, 0.03, 0.02), lit('#143f55', '#1d6a7c', 0.5), [0, 0.33, 0.025]), mesh(box(0.1, 0.14, 0.05, 0.02), wall, [0, 0.07, 0]), mesh(box(0.3, 0.03, 0.18, 0.012), wall, [0, 0.015, 0.02]),
    ...[[0, 0, 0.26, c.lime], [0.09, 1, 0.34, c.aqua], [0.09, 2, 0.2, '#ffffff'], [0.18, 3, 0.3, c.periwinkle], [0.09, 4, 0.16, c.aqua], [0, 5, 0.22, c.lime]].map(([x, row, long, color]) => mesh(box(long, 0.036, 0.012, 0.005), lit(color, color, 1.6, 0.25), [-0.3 + x + long / 2, 0.5 - row * 0.068, 0.045]))); g.add(at(screen, middle - 0.2, d, 0.08, 0.06), mesh(box(0.42, 0.025, 0.12, 0.01), white(), [middle - 0.2, d + 0.01, 0.31]), at(sized(robot(), 1.16), middle + 0.65, floor(1), 0.26, -0.35));
  // The roof: a rail, plants in boxes, and a string of lamps.
  const roof = 2 * high + 0.09, rail = (from, to, count) => { g.add(rod([from[0], roof + 0.24, from[1]], [to[0], roof + 0.24, to[1]], 0.02, white())); for (let i = 0; i <= count; i++) { const x = from[0] + ((to[0] - from[0]) * i) / count, z = from[1] + ((to[1] - from[1]) * i) / count; g.add(rod([x, roof, z], [x, roof + 0.24, z], 0.014, white())); } };
  rail([-wide / 2, deep / 2], [wide / 2, deep / 2], 13); rail([wide / 2, deep / 2], [wide / 2, -deep / 2], 5); rail([-wide / 2, -deep / 2], [wide / 2, -deep / 2], 13);
  for (const [x, color, kind] of [[-1.5, '#7cc7a8', 'cloud'], [-0.95, '#a4d98f', 'ball'], [1.62, '#6fc0a0', 'ball']]) g.add(mesh(box(0.42, 0.17, 0.3, 0.04), clay(c.periwinkle, 0.6), [x, roof + 0.08, -0.3]), at(tree(0.8, color, kind), x, roof + 0.12, -0.3));
  g.add(at(sized(telescope(), 0.86), 0.92, roof, -0.05, 0.55), at(standing('dreamer', 0.19), 0.12, roof, 0.16, 0.5));
  const line = Array.from({ length: 21 }, (_, i) => [-wide / 2 + (i / 20) * wide, roof + 1.3 - 0.24 * 4 * (i / 20) * (1 - i / 20), 0.34]); g.add(tube(line, 0.01, white(), 90), rod([wide / 2, roof, 0.34], [wide / 2, roof + 1.32, 0.34], 0.026, white()), ...line.filter((_, i) => i % 2 && i < 20).map(([x, y, z]) => mesh(ball(0.045, 20), lit('#ffffff', '#f3ffc9', 2.4), [x, y - 0.04, z])), shine(0.2, roof + 0.7, 0.5, '#f0fbd6', 1.1, 2.4));
  // The stairs, below the same bell as the school's.
  const stairs = new THREE.Group(), w = 0.96, tall = 2.84, teal = clay('#2f8f8a', 0.55);
  stairs.add(mesh(box(w + 0.1, 0.12, w + 0.16, 0.03), clay(c.stone, 0.6), [0, 0.06, 0]), mesh(box(w, tall, w, 0.05), wall, [0, tall / 2 + 0.05, 0]), mesh(box(w + 0.12, 0.1, w + 0.12, 0.03), clay(c.stone, 0.6), [0, tall + 0.07, 0]), at(pane(0.44, 0.72, { color: c.teal, glow: c.glow, power: 0.5 }), 0, 0.12, w / 2), at(pane(0.26, 0.46, { bars: 1 }), 0, 1.72, w / 2), mesh(ball(0.028, 16), clay(c.lime), [0.13, 0.42, w / 2 + 0.04]));
  for (const y of [0.62, 1.72]) for (const s of [-1, 1]) { const p = pane(0.26, 0.46, { bars: 1 }); p.position.set(s * w / 2, y, 0); p.rotation.y = s * Math.PI / 2; stairs.add(p); }
  const sign = star(0.17); sign.position.set(0, 1.3, w / 2 + 0.06); stairs.add(sign); for (const x of [-1, 1]) for (const z of [-1, 1]) stairs.add(mesh(box(0.09, 0.5, 0.09, 0.02), wall, [x * 0.33, tall + 0.36, z * 0.33]));
  stairs.add(turned([[0.19, 0], [0.13, 0.14], [0.08, 0.27], [0, 0.29]], lit(c.lime, c.lime, 0.8, 0.25)).translateY(tall + 0.26), mesh(new THREE.ConeGeometry(0.72, 0.62, 4), teal, [0, tall + 0.92, 0], [0, Math.PI / 4, 0]), mesh(box(1.0, 0.07, 1.0, 0.03), teal, [0, tall + 0.62, 0]), mesh(ball(0.06, 20), gloss(c.lime), [0, tall + 1.24, 0]));
  g.add(at(stairs, -wide / 2 - w / 2 + 0.02, 0, 0.12)); return g;
}
/** A board with a disc for every week of the term. The ones that have been are lime. */
export const term = () => group(...[-0.42, 0.42].map((x) => rod([x, 0, 0], [x, 0.98, 0], 0.03, white())), mesh(box(1.2, 0.64, 0.07, 0.05), clay(c.periwinkle, 0.5), [0, 0.72, 0]), mesh(box(1.08, 0.52, 0.04, 0.03), white(), [0, 0.72, 0.03]), ...Array.from({ length: 10 }, (_, i) => mesh(cylinder(0.075, 0.075, 0.04, 36), i < 6 ? lit(c.lime, c.lime, 0.8, 0.1) : clay('#d3e3ea', 0.6), [-0.4 + (i % 5) * 0.2, 0.83 - Math.floor(i / 5) * 0.22, 0.06], [Math.PI / 2, 0, 0])));

export function clubhouse(turn = -0.3) {
  const g = island(4.35, 2.75, 2.7);
  g.add(patch([[-1.75, -1.72], [3.1, -1.72], [3.1, 0.12], [-0.75, 0.12], [-0.8, 1.2], [-0.5, 2.42], [-1.4, 2.46], [-1.6, 1.2], [-1.75, 0.2]], '#dcefe6'), at(openHouse(), 1.0, 0.03, -0.98));
  // A lamp and a battery, as large as the stairs are wide.
  const wired = sized(lab.circuit(), 0.62); wired.position.set(0, 1.12, 0); g.add(at(group(mesh(cylinder(1.12, 1.2, 0.16, 72), clay(c.chalk), [0, 0.08, 0]), mesh(cylinder(1.03, 1.03, 0.03, 72), clay(c.periwinkle, 0.7), [0, 0.165, 0]), wired, mesh(ball(0.2, 40), lit(c.lime, c.lime, 2.2, 0.3), [-0.465, 1.47, 0])), -2.92, 0, 0.36, 0.32), shine(-3.1, 1.5, 1.0, '#eefac6', 1.6, 2.6));
  // Everyone puts the jigsaw together. One piece is still on its way.
  const p = 0.66; g.add(at(roundPatch(1.18, '#d9f0cf'), 1.24, 0, 1.4), at(group(at(piece(p, [0, 1, 1, 0], c.teal), -p / 2, 0, p / 2), at(piece(p, [0, 0, -1, -1], c.lime), p / 2, 0, p / 2), at(piece(p, [-1, -1, 0, 0], c.periwinkle), -p / 2, 0, -p / 2)), 1.18, 0.04, 1.4, 0.24));
  const last = piece(p, [1, 0, 0, 1], c.aqua); last.position.set(1.9, 0.36, 0.94); last.rotation.set(0.5, 0.35, -0.3); g.add(last);
  g.add(at(standing('explorer', 0.2), 2.36, 0, 1.2, -0.35), at(standing('maker', 0.2), 0.08, 0, 1.52, 0.45));
  // Bags on the bench by the path, and the term on its board.
  g.add(at(group(mesh(box(1.2, 0.07, 0.3, 0.03), clay(c.periwinkle, 0.6), [0, 0.24, 0]), ...[-0.48, 0.48].map((x) => mesh(box(0.07, 0.22, 0.26, 0.02), white(), [x, 0.11, 0])), at(bag(c.teal, c.aqua), -0.38, 0.27, 0, 0.12), at(bag(c.lime, '#fbfdfc'), 0.02, 0.27, 0.01, -0.1), at(bag('#7f97d8', c.periwinkle), 0.4, 0.27, 0, 0.06)), -2.32, 0, 1.78, 0.3), at(term(), 3.42, 0, 1.02, -0.02));
  g.add(woods([[-3.62, -0.9, 1.1, 'cone', '#4f9f82'], [-2.92, -1.42, 1.25, 'ball', '#6fc0a0'], [-2.1, -1.82, 1.05, 'cloud', '#8fd0b0'], [3.55, -1.12, 0.95, 'cone', '#C9E76F'], [3.98, -0.32, 0.62, 'ball', '#a4d98f'], [-0.2, 2.46, 0.42, 'ball', '#7cc7a8'], [2.42, 2.06, 0.46, 'cloud', '#6fc0a0'], [-3.7, 1.0, 0.4, 'ball', '#a4d98f']]));
  for (const [x, z] of [[-0.42, 1.0], [-1.78, 1.3], [0.5, 2.36]]) g.add(rod([x, 0, z], [x, 0.24, z], 0.018, navy()), mesh(ball(0.065, 24), lit('#ffffff', '#f3ffc9', 2.2), [x, 0.28, z]), shine(x, 0.34, z, '#f0fbd6', 0.7, 1.7));
  g.add(shine(1.5, 1.0, 1.9, '#f0fbd6', 1.2, 2.6), shine(3.2, 1.0, 1.0, '#f0fbd6', 0.7, 1.8));
  return turnedBy(g, turn);
}

/* ---------- smaller things for the cards ---------- */
/** A volcano for the kitchen table: it foams over in lime and aqua. */
export function volcano() {
  const g = new THREE.Group(), layers = 11, shades = ['#168A87', '#39836C', '#4f9f82', '#7cc7a8', '#bce5ad'].map((x) => new THREE.Color(x)), wide = (t) => 0.36 + 0.98 * (1 - t) ** 1.5, step = 0.125;
  g.add(mesh(cylinder(1.62, 1.68, 0.1, 96), clay(c.chalk), [0, 0.05, 0]), mesh(new THREE.TorusGeometry(1.62, 0.045, 16, 96), clay(c.periwinkle), [0, 0.1, 0], [Math.PI / 2, 0, 0]));
  for (let k = 0; k < layers; k++) {
    const t = k / (layers - 1), s = new THREE.Shape(), f = t * 4, i = Math.min(Math.floor(f), 3); for (let j = 0; j < 160; j++) { const a = (j / 160) * Math.PI * 2, r = wide(t) * (1 + (1 - t * 0.6) * (0.05 * Math.sin(3 * a + k * 0.25) + 0.03 * Math.sin(5 * a - k * 0.3))); s[j ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    if (k > 7) { const hole = new THREE.Path(); hole.absarc(0, 0, 0.25, 0, Math.PI * 2, true); s.holes.push(hole); }
    const layer = new THREE.ExtrudeGeometry(s, { depth: step - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 4 }); layer.rotateX(-Math.PI / 2);
    g.add(mesh(layer, clay(`#${shades[i].clone().lerp(shades[i + 1], f - i).getHexString()}`, 0.75), [0, 0.115 + k * step, 0]));
  }
  const top = 0.1 + layers * step, lime = lit(c.lime, c.lime, 1, 0.12), aqua = lit(c.aqua, c.aqua, 1, 0.08), down = (a, long, r, material) => { // a stream that follows the slope
    const points = []; for (let i = 0; i <= 10; i++) { const u = (i / 10) * long, y = top - u * (layers * step), w = i < 2 ? 0.2 + i * 0.09 : wide(Math.min(1, (y - 0.1) / (layers * step))) + 0.05; points.push([Math.sin(a + Math.sin(u * 5) * 0.09) * w, y + (i < 2 ? 0.05 : 0), Math.cos(a + Math.sin(u * 5) * 0.09) * w]); }
    g.add(tube(points, r, material, 120), mesh(ball(r * 1.28), material, points.at(-1)));
  };
  down(0.15, 0.86, 0.085, lime); down(-0.62, 0.6, 0.07, aqua); down(0.95, 0.7, 0.075, aqua); down(1.7, 0.5, 0.06, lime); down(-1.35, 0.8, 0.07, lime);
  for (const [x, y, z, r, k] of [[0, 0.12, 0, 0.3, 0], [0.24, 0.08, 0.12, 0.2, 1], [-0.24, 0.1, 0.1, 0.22, 2], [0.05, 0.1, 0.26, 0.19, 3], [0.1, 0.42, 0, 0.23, 2], [-0.16, 0.38, 0.05, 0.19, 0], [0.02, 0.66, 0.03, 0.17, 3], [0.3, 0.32, -0.02, 0.14, 0], [-0.34, 0.34, 0, 0.11, 1], [0.2, 0.7, 0, 0.1, 1], [-0.2, 0.92, 0, 0.085, 0], [0.34, 1.0, 0, 0.065, 2], [0.02, 1.14, 0, 0.075, 1], [-0.42, 0.72, 0, 0.055, 3], [0.5, 0.62, 0.1, 0.05, 1]]) g.add(mesh(ball(r), [clay('#ffffff', 0.6), lime, clay(c.mint, 0.6), aqua][k], [x, top + y, z]));
  g.add(at(tree(0.8, '#4f9f82', 'cone'), -1.2, 0.1, 0.72), at(tree(0.62, '#a4d98f'), -0.92, 0.1, 1.05), at(tree(0.7, '#6fc0a0'), 1.28, 0.1, 0.5));
  return turnedBy(g, 0);
}
/** A present with the best part already on its way out. */
export function present() {
  const g = new THREE.Group(), wrap = clay(c.periwinkle, 0.5), ribbon = gloss(c.lime), inside = clay('#5f7fc0', 0.9), high = 0.98, wide = 1.36, wall = 0.05;
  for (const [x, z, turn] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) g.add(mesh(box(turn ? wall : wide, high, turn ? wide : wall, 0.02), wrap, [x * (wide - wall) / 2, high / 2, z * (wide - wall) / 2]), mesh(box(turn ? 0.02 : 0.24, high, turn ? 0.24 : 0.02, 0.006), ribbon, [x * (wide / 2 + 0.006), high / 2, z * (wide / 2 + 0.006)]));
  g.add(mesh(box(wide - 0.1, 0.04, wide - 0.1, 0.01), inside, [0, 0.72, 0]));
  const lid = group(mesh(box(wide + 0.14, 0.26, wide + 0.14, 0.05), clay('#b9c8ee', 0.5)), mesh(box(0.25, 0.27, wide + 0.16, 0.02), ribbon), mesh(box(wide + 0.16, 0.27, 0.25, 0.02), ribbon));
  for (const s of [-1, 1]) { const bow = mesh(new THREE.TorusGeometry(0.2, 0.062, 20, 60), ribbon, [s * 0.2, 0.28, 0], [0, 0.3, s * 0.5]); bow.scale.set(1.15, 0.72, 1.5); lid.add(bow); } lid.add(mesh(ball(0.1), ribbon, [0, 0.2, 0]));
  lid.position.set(-0.98, 0.62, -0.52); lid.rotation.set(-0.15, 0.2, 1.12); g.add(lid);
  const show = lab.atom(0.27); show.position.set(0.05, 1.78, 0); show.rotation.set(0.1, 0.2, 0.1); g.add(show);
  for (const [x, y, z, r, color] of [[-0.48, 1.34, 0.3, 0.13, c.lime], [0.62, 1.32, 0.28, 0.11, c.chalk], [0.86, 2.14, 0, 0.1, c.lime]]) { const s = star(r, color); s.position.set(x, y, z); s.rotation.set(0.1, 0.2, x); g.add(s); }
  for (const [x, y, z, r, color] of [[0.36, 1.1, 0.36, 0.17, c.aqua], [-0.2, 1.06, 0.42, 0.14, c.teal], [-0.68, 1.92, 0.1, 0.09, c.teal], [0.42, 2.62, 0, 0.08, c.aqua], [-0.36, 2.56, 0, 0.1, c.chalk]]) g.add(mesh(ball(r), gloss(color), [x, y, z]));
  [[-0.95, 2.3, c.periwinkle], [1.06, 1.66, c.teal], [-0.05, 2.86, c.lime], [0.92, 2.62, c.periwinkle], [-0.98, 1.46, c.lime]].forEach(([x, y, color], i) => g.add(mesh(new THREE.CapsuleGeometry(0.045, 0.13, 8, 16), clay(color), [x, y, 0], [i, i * 2, i * 1.3])));
  return turnedBy(g, -0.5);
}
/** A blackboard with a lesson on it, and what the lesson needs. */
export function board() {
  const g = new THREE.Group(), chalkLine = (points, r = 0.016, color = '#f2f8f4') => tube(points.map(([x, y]) => [x, y, 0.075]), r, clay(color, 0.95), 160), circle = (x, y, rx, ry, turn = 0) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, u = Math.cos(a) * rx, w = Math.sin(a) * ry; return [x + u * Math.cos(turn) - w * Math.sin(turn), y + u * Math.sin(turn) + w * Math.cos(turn)]; });
  const face = group(mesh(box(3, 2, 0.12, 0.05), white()), mesh(box(2.76, 1.76, 0.1, 0.03), clay('#14505a', 0.92), [0, 0, 0.022]), mesh(box(2.5, 0.07, 0.2, 0.03), white(), [0, -1.02, 0.1]),
    // an atom, a seedling and a rocket that has just left
    ...[0.5, 0.5 + 2.094, 0.5 + 4.189].map((t) => chalkLine(circle(-0.82, 0.3, 0.42, 0.15, t))), mesh(ball(0.07), clay(c.lime, 0.9), [-0.82, 0.3, 0.075]),
    chalkLine([[0.18, -0.62], [0.2, -0.3], [0.17, 0.02], [0.22, 0.3]]), chalkLine([[0.2, 0], [0.36, 0.2], [0.58, 0.16], [0.42, 0], [0.2, 0]], 0.016, c.lime), chalkLine([[0.18, -0.16], [0.02, 0.06], [-0.2, 0.04], [-0.04, -0.14], [0.18, -0.16]], 0.016, c.lime), chalkLine([[-0.16, -0.62], [0.52, -0.62]]),
    chalkLine([[0.98, -0.12], [0.92, 0.18], [1.06, 0.5], [1.2, 0.18], [1.14, -0.12], [0.98, -0.12]], 0.016, c.aqua), chalkLine(circle(1.06, 0.18, 0.05, 0.05), 0.012, c.aqua), chalkLine([[1.0, -0.22], [0.98, -0.42]]), chalkLine([[1.12, -0.22], [1.14, -0.36]]), chalkLine([[-1.16, -0.36], [-0.98, -0.3], [-0.8, -0.36], [-0.62, -0.3], [-0.46, -0.36]]), chalkLine([[-1.16, -0.56], [-0.98, -0.5], [-0.8, -0.56], [-0.66, -0.52]]),
  );
  face.position.set(0, 1.86, 0); face.rotation.x = -0.1; g.add(face);
  for (const s of [-1, 1]) g.add(rod([s * 1.24, 0, 0.02], [s * 1.0, 3.02, -0.4], 0.05, clay(c.periwinkle, 0.5))); g.add(rod([0, 0, -1.1], [0, 2.8, -0.4], 0.05, clay(c.periwinkle, 0.5)));
  for (const [x, color] of [[-0.62, '#ffffff'], [-0.42, c.lime], [-0.24, c.aqua]]) g.add(mesh(cylinder(0.034, 0.034, 0.17, 20), clay(color, 0.9), [x, 0.93, 0.26], [0, 0.2, Math.PI / 2])); g.add(mesh(box(0.34, 0.1, 0.14, 0.03), clay(c.teal, 0.8), [0.62, 0.95, 0.26]));
  return turnedBy(g, -0.34);
}
/** Three pencils, on their way to write something down. */
export function pencils() {
  const one = (color, x, y, turn, long) => { const p = pencil(long, color, 0.2); p.children.forEach((m) => { m.position.y -= long / 2; }); p.add(mesh(cylinder(0.205, 0.205, 0.16, 48), clay(c.chalk, 0.4), [0, -long / 2 - 0.08, 0]), mesh(new THREE.CapsuleGeometry(0.185, 0.12, 12, 40), clay(c.periwinkle, 0.7), [0, -long / 2 - 0.2, 0])); const g = group(p); g.position.set(x, y, 0); g.rotation.set(0, 0, turn); p.rotation.y = 0.35; return g; };
  return group(one(c.teal, -0.42, 0, 2.62, 2.3), one(c.lime, 0.28, 0.22, 2.44, 2.05));
}
/** A bank of clouds, as wide as the window, for the islands to rise from. */
export function clouds() {
  const g = new THREE.Group(), next = random(91);
  for (let i = 0; i < 26; i++) { const back = i % 2, u = i / 25 - 0.5, size = 1.25 + next() * 0.75 + Math.abs(u) * 0.7, one = cloud(1 + (i % 6)); one.scale.multiplyScalar(size); one.position.set(u * 19.4 + (next() - 0.5) * 0.7, (back ? 0.42 : -0.12) + (next() - 0.5) * 0.3 + Math.abs(u) * 0.75, back ? -1.6 : 0.4); g.add(one); }
  return g;
}
