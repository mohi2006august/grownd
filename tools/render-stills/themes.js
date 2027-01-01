// One object for each workshop theme, and the pieces that school, parents and GROWND put together.
// The eight share a size and a round plate, so they line up in their cards. Everything stands on y = 0 and faces +z.
import { THREE, c, clay, gloss, lit, glass, ball, box, cylinder, at, extrude, tree, mesh, group, rod, tube, turned, leaf } from './kit.js';
import { gear, props } from './props.js';
import { standing, star } from './crew.js';
import { plate, foaming, boilingFlask, pencil, sized, turnedBy, building, piece, bag, term, together } from './worlds.js';
import * as lab from './objects.js';

const white = () => clay('#fbfdfc', 0.5), navy = () => clay(c.navy, 0.4), v = (x, y, z) => new THREE.Vector3(x, y, z);
/** The thing itself on its plate, turned a little to the left like all the others. */
const shown = (ring, turn, ...things) => turnedBy(group(plate(1.62, ring), at(group(...things), 0, 0.1, 0)), turn);

/** A smooth body along a line, as thick as every point of the line says: [x, y, z, radius]. `tint` colours it: (height from -1 below to 1 above, how far along). */
function sweep(points, material, { segments = 180, sides = 56, wide = 1, tint } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)), false, 'catmullrom', 0.5), thick = new THREE.CatmullRomCurve3(points.map((p) => v(p[3], 0, 0)), false, 'catmullrom', 0.5);
  const position = [], colour = [], index = [], rings = []; let normal = v(0, 0, 1);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, p = line.getPoint(t), along = line.getTangent(t), r = Math.max(thick.getPoint(t).x, 0.002);
    normal = normal.clone().addScaledVector(along, -normal.dot(along)).normalize(); const over = v(0, 0, 0).crossVectors(normal, along).normalize(); rings.push({ p, r, normal, over });
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, out = normal.clone().multiplyScalar(Math.cos(a) * wide).addScaledVector(over, Math.sin(a)), q = p.clone().addScaledVector(out, r); position.push(q.x, q.y, q.z);
      if (tint) { const shade = tint(out.y, t); colour.push(shade.r, shade.g, shade.b); }
      if (i < segments) { const b = (k + 1) % sides, [e, f] = [i * sides, (i + 1) * sides]; index.push(e + k, f + k, e + b, f + k, f + b, e + b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals();
  const m = mesh(g, material);
  /** A spot on the skin and the way out of it. Angle 0 is the side towards us, a quarter turn is the top. */
  m.userData.skin = (t, a) => { const { p, r, normal: n, over } = rings[Math.round(t * segments)], out = n.clone().multiplyScalar(Math.cos(a) * wide).addScaledVector(over, Math.sin(a)); return [p.clone().addScaledVector(out, r), out.normalize()]; };
  return m;
}
const upright = (object, [spot, out], sink = 0) => { object.position.copy(spot).addScaledVector(out, -sink); object.quaternion.setFromUnitVectors(v(0, 1, 0), out); return object; };

/* ---------- Operation: Human Body ---------- */
/** A heart that wears a stethoscope, the way a doctor does. */
export function heart() {
  const R = 1, lift = 0.74, deep = 0.66, geometry = new THREE.SphereGeometry(1, 220, 160), p = geometry.attributes.position;
  const rise = (x) => lift * Math.sqrt(x * x + 0.012) ** 0.94; // both halves climb away from the middle, which makes the notch and the tip
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), slim = 1 - 0.16 * Math.max(-y, 0); p.setXYZ(i, x * 1.06 * R, (y * 1.02 + rise(x)) * R, z * deep * slim * R); }
  geometry.computeVertexNormals();
  const n = geometry.attributes.normal, row = 221; for (let j = 0; j <= 160; j++) { const a = j * row, b = a + 220, s = v(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, s.x, s.y, s.z); n.setXYZ(b, s.x, s.y, s.z); } // no seam at the side
  const heartMesh = mesh(geometry, gloss(c.periwinkle));
  const front = (x, y, r = 0.075) => { const u = x / (1.06 * R), w = (y / R - rise(u)) / 1.02, d = Math.sqrt(Math.max(1 - u * u - w * w, 0)); return [x, y, d * deep * (1 - 0.16 * Math.max(-w, 0)) * R + r * 0.8]; };
  const cord = gloss(c.navy), r = 0.068, neck = [0, 0.98, -0.66];
  const left = tube([neck, [-0.42, 1.24, -0.42], [-0.58, 1.38, 0.02], [-0.63, 1.24, 0.34], front(-0.64, 1.0), front(-0.6, 0.74), front(-0.47, 0.32), front(-0.26, 0.02), front(0.0, 0.0)], r, cord, 200);
  const y = front(0.62, 0.86), ends = [[0.38, 0.26], [0.76, 0.28]].map(([x, h]) => front(x, h, 0.12));
  const right = tube([neck, [0.42, 1.24, -0.42], [0.58, 1.38, 0.02], [0.63, 1.24, 0.34], y], r, cord, 160), yoke = mesh(ball(0.1), cord, y);
  const ears = ends.flatMap((end, i) => [tube([y, [y[0] + (i ? 0.17 : -0.18), y[1] - 0.2, y[2] + 0.03], [end[0] + (i ? 0.03 : -0.03), end[1] + 0.2, end[2] + 0.02], end], 0.036, white(), 80), mesh(ball(0.085), gloss(c.lime), end)]);
  const spot = front(0.0, 0.0, 0.1), piece = group(mesh(cylinder(0.25, 0.25, 0.1, 64), white(), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.25, 0.05, 20, 72), gloss(c.teal)), mesh(cylinder(0.17, 0.17, 0.12, 56), gloss(c.lime), [0, 0, 0.012], [Math.PI / 2, 0, 0]));
  piece.position.set(spot[0], spot[1], spot[2] + 0.03); piece.rotation.x = 0.16;
  const vessel = (points, thick, colour) => { const t = tube(points, thick, gloss(colour), 120), end = points.at(-1), way = t.userData.curve.getTangentAt(1), rim = mesh(new THREE.TorusGeometry(thick, 0.032, 16, 48), clay(c.chalk, 0.4), end); rim.quaternion.setFromUnitVectors(v(0, 0, 1), way); const inside = mesh(cylinder(thick * 0.86, thick * 0.86, 0.02, 40), navy(), end); inside.quaternion.setFromUnitVectors(v(0, 1, 0), way); return [t, rim, inside]; };
  const all = group(heartMesh, left, right, yoke, ...ears, piece, ...vessel([[0.02, 0.6, 0], [0.02, 1.1, 0], [0.06, 1.42, 0], [0.2, 1.72, 0]], 0.145, c.teal), ...vessel([[-0.1, 0.6, -0.1], [-0.14, 1.1, -0.1], [-0.3, 1.5, -0.08]], 0.105, c.aqua));
  all.position.y = 1.06; return shown(c.lime, -0.34, all);
}

/* ---------- Mad Chemists ---------- */
/** A flask that foams over, and two more that wait for their turn. */
export function chemistry() {
  const big = sized(foaming(), 0.9), round = sized(boilingFlask(c.lime), 2.3), tubeLike = sized(boilingFlask(c.periwinkle), 1.5);
  const drops = [[0.62, 2.62, 0.2, 0.1, c.lime], [-0.66, 2.5, 0.1, 0.075, c.aqua], [0.84, 2.22, 0.1, 0.06, c.teal], [-0.42, 2.96, 0, 0.06, c.lime]].map(([x, y, z, r, colour]) => mesh(ball(r), gloss(colour), [x - 0.22, y, z]));
  const pool = mesh(ball(1, 60), gloss('#c5efe6'), [-0.78, 0, 0.72]); pool.scale.set(0.44, 0.045, 0.26);
  return shown(c.periwinkle, -0.3, at(big, -0.28, 0, -0.18), at(round, 0.98, 0, 0.2), at(tubeLike, 0.42, 0, 0.98), pool, ...drops);
}

/* ---------- Mission: Space ---------- */
/** Lift-off: a rocket above its smoke, and a planet that waits for it. */
export function mission() {
  const ship = lab.rocket().children[0]; ship.position.set(0, 0, 0); ship.rotation.set(0.06, -0.2, 0); ship.scale.setScalar(0.69);
  const flame = turned([[0, -0.62], [0.09, -0.44], [0.19, -0.18], [0.2, 0.02], [0.16, 0.12], [0, 0.14]], lit(c.lime, c.lime, 1.8, 0.35)), core = turned([[0, -0.36], [0.06, -0.22], [0.1, -0.04], [0.09, 0.08], [0, 0.1]], lit('#fbffe8', '#fbffe8', 1.8, 0.5));
  const lifted = group(ship, at(flame, 0, -1.22, 0.02), at(core, 0, -1.2, 0.16)); lifted.position.set(0.14, 1.86, 0); lifted.rotation.z = -0.13;
  const smoke = [[0, 0.2, 0, 0.34], [-0.44, 0.22, 0.12, 0.34], [0.46, 0.22, 0.06, 0.36], [-0.86, 0.17, 0.04, 0.27], [0.9, 0.18, 0.1, 0.27], [-0.18, 0.24, 0.5, 0.32], [0.34, 0.2, 0.52, 0.28], [-0.62, 0.15, 0.56, 0.22], [0.76, 0.13, 0.58, 0.19], [0.1, 0.26, -0.46, 0.36], [-0.55, 0.2, -0.42, 0.28], [0.62, 0.2, -0.42, 0.28], [-1.14, 0.11, 0.3, 0.16], [1.16, 0.1, 0.36, 0.15], [0.02, 0.12, 0.86, 0.17]].map(([x, y, z, r], i) => mesh(ball(r), clay(['#ffffff', c.sky, '#ffffff', '#cfeee3'][i % 4], 0.75), [x, y, z]));
  const world = sized(lab.planet(), 0.42); world.position.set(-1.08, 2.42, -0.3);
  const stars = [[1.12, 2.5, 0.13, c.lime], [-0.78, 1.42, 0.09, c.aqua], [1.2, 1.4, 0.08, c.chalk]].map(([x, y, r, colour]) => { const s = star(r, colour); s.position.set(x, y, 0.1); s.rotation.set(0, 0.2, x); return s; });
  return shown(c.aqua, -0.18, lifted, ...smoke, world, ...stars);
}

/* ---------- Jurassic Explorers ---------- */
/** An ammonite: it grows as it winds. */
function ammonite(size = 1) {
  const turns = 2.75 * Math.PI * 2, from = 0.034, grow = Math.log(0.46 / from) / turns, spot = (a) => from * Math.exp(grow * a), points = Array.from({ length: 64 }, (_, i) => { const a = (i / 63) * turns, r = spot(a); return [Math.cos(a) * r, Math.sin(a) * r, 0, r * 0.36]; });
  points.push([points[63][0] - 0.02, points[63][1] + 0.05, 0, 0.13]);
  const g = group(sweep(points, clay('#eef4ea', 0.55), { segments: 420, sides: 32, wide: 0.86 })), rib = clay('#cfe0d3', 0.6);
  for (let i = 0; i < 44; i++) { const a = turns * (0.26 + 0.735 * (i / 43) ** 0.8), r = spot(a), ring = mesh(new THREE.TorusGeometry(r * 0.36, 0.0075 + r * 0.016, 10, 36), rib, [Math.cos(a) * r, Math.sin(a) * r, 0]); ring.quaternion.setFromUnitVectors(v(0, 0, 1), v(-Math.sin(a), Math.cos(a), 0)); g.add(ring); }
  g.scale.setScalar(size); return g;
}
/** A long-necked dinosaur of the Jurassic, and something from its sea. */
export function dinosaur() {
  const back = new THREE.Color('#17918a'), side = new THREE.Color('#3fb3a0'), belly = new THREE.Color('#d9f3df'), shade = new THREE.Color();
  const skin = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const tint = (up) => { const u = THREE.MathUtils.smoothstep(up, -0.72, -0.18), w = THREE.MathUtils.smoothstep(up, -0.1, 0.8); return shade.copy(belly).lerp(side, u).lerp(back, w).clone(); };
  const body = sweep([[-1.5, 2.36, 0, 0.02], [-1.46, 2.37, 0, 0.12], [-1.3, 2.42, 0, 0.19], [-1.08, 2.5, 0, 0.235], [-0.88, 2.42, 0, 0.2], [-0.76, 2.12, 0, 0.17], [-0.68, 1.74, 0, 0.2], [-0.48, 1.36, 0, 0.34], [-0.1, 1.1, 0, 0.53], [0.32, 1.03, 0, 0.57], [0.72, 0.97, 0, 0.45], [1.04, 0.8, 0.02, 0.28], [1.3, 0.56, 0.14, 0.17], [1.42, 0.36, 0.42, 0.11], [1.28, 0.27, 0.76, 0.075], [0.98, 0.26, 0.98, 0.04], [0.82, 0.32, 1.02, 0.012]], skin, { segments: 300, sides: 64, wide: 0.9, tint });
  const limb = clay('#2ba295', 0.45), nail = clay('#e6f7d8', 0.5), leg = (x, z, high) => group(turned([[0, 0], [0.17, 0], [0.205, 0.05], [0.17, 0.2], [0.165, high * 0.6], [0.23, high], [0.12, high + 0.18], [0, high + 0.2]], limb, 56), ...[-0.5, 0, 0.5].map((a) => { const t = mesh(ball(0.058, 24), nail, [-Math.cos(a) * 0.175, 0.045, Math.sin(a) * 0.175]); t.scale.set(1, 0.85, 1); return t; })).translateX(x).translateZ(z);
  const legs = [leg(-0.24, 0.27, 0.62), leg(-0.16, -0.29, 0.62), leg(0.62, 0.27, 0.6), leg(0.7, -0.29, 0.6)];
  const { skin: on } = body.userData, spike = clay(c.lime, 0.42), crest = Array.from({ length: 13 }, (_, i) => { const t = 0.3 + i * 0.046, s = 0.6 + 0.62 * Math.sin(Math.PI * Math.min(1, (i + 1.2) / 13)); return upright(sized(turned([[0.1, -0.05], [0.095, 0.04], [0.055, 0.14], [0.018, 0.19], [0, 0.195]], spike, 40), s), on(t, Math.PI / 2), 0.02); });
  const dots = [[0.4, 0.75, 0.062], [0.455, 0.4, 0.085], [0.5, 0.92, 0.075], [0.525, 0.32, 0.066], [0.565, 0.72, 0.09], [0.605, 0.28, 0.07], [0.64, 0.8, 0.06], [0.67, 0.45, 0.05], [0.33, 0.45, 0.04]].map(([t, a, r]) => { const d = mesh(ball(r, 28), clay('#a9dfb6', 0.5)); d.scale.y = 0.26; return upright(d, on(t, a), r * 0.08); });
  const eyes = [1, -1].map((s) => group(mesh(ball(0.075), gloss(c.navy)), mesh(ball(0.023, 16), white(), [-0.032, 0.034, s * 0.058])).translateX(-1.17).translateY(2.56).translateZ(s * 0.178)), smile = tube([[-1.46, 2.3, 0.085], [-1.36, 2.275, 0.155], [-1.22, 2.29, 0.19], [-1.12, 2.345, 0.2]], 0.014, navy(), 40), nose = mesh(ball(0.017, 14), navy(), [-1.485, 2.415, 0.06]);
  const shell = ammonite(0.94), slab = mesh(ball(0.36, 48), clay('#bcd9cf', 0.8), [0, 0.02, 0]); shell.position.set(0, 0.56, 0.06); shell.rotation.set(-0.2, 0.1, 0.35); slab.scale.set(1.35, 0.34, 0.8);
  const leafy = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6 }), fern = group(...[0.2, 1.3, 2.5, 3.6, 4.6, 5.5].map((a, i) => { const l = leaf(0.66 - (i % 2) * 0.14, leafy); l.rotation.set(0, a, 0.35, 'YXZ'); l.position.y = 0.02; return l; }));
  const animal = group(body, ...legs, ...crest, ...dots, ...eyes, smile, nose); animal.position.set(0.02, 0, -0.14);
  return shown(c.lime, 0.26, animal, at(group(slab, shell), -0.98, 0, 0.82, -0.15), at(fern, -0.98, 0, -0.52));
}

/* ---------- The Great Science Mystery ---------- */
/** Someone has knocked over a flask. A magnifying glass with a detective's hat is on the case. */
export function mystery() {
  const ink = lit(c.teal, '#4fd8cc', 0.9), lens = group(
    mesh(new THREE.TorusGeometry(0.94, 0.135, 32, 128), gloss('#fbfdfb')), mesh(new THREE.TorusGeometry(0.83, 0.035, 16, 128), clay(c.periwinkle, 0.4), [0, 0, 0.06]),
    mesh(cylinder(0.84, 0.84, 0.05, 96), glass('#bfeef0', 0.5, c.aqua), [0, 0, -0.03], [Math.PI / 2, 0, 0]),
    rod([0, -1.03, 0], [0, -1.3, 0], 0.1, gloss(c.navy)), rod([0, -1.24, 0], [0, -2.06, 0], 0.17, gloss(c.teal)), mesh(ball(0.17), gloss(c.teal), [0, -2.06, 0]), mesh(new THREE.TorusGeometry(0.17, 0.045, 16, 56), clay(c.lime, 0.4), [0, -1.32, 0], [Math.PI / 2, 0, 0]));
  // The lines of a fingertip: loops around loops, each with a gap or two.
  const line = (k, from, to) => { const r = 0.075 + k * 0.103, points = []; for (let i = 0; i <= 40; i++) { const a = from + ((to - from) * i) / 40; points.push([Math.cos(a) * r * 0.86 + 0.02 * Math.sin(a * 2 + k), Math.sin(a) * r * 1.08 - 0.05, 0.05]); } return tube(points, 0.0265, ink, 120); };
  const print = group(...[[0, -0.9, 4.0], [1, -0.4, 3.5], [1, 3.95, 5.4], [2, -0.75, 1.9], [2, 2.2, 4.4], [3, -0.35, 3.75], [3, 4.2, 5.5], [4, -0.75, 1.15], [4, 1.4, 4.1], [5, -0.3, 2.5], [5, 2.75, 3.5], [6, 0.1, 1.3], [6, 1.55, 3.0]].map((x) => line(...x))); print.rotation.z = -0.12; print.scale.setScalar(1.02); lens.add(print);
  lens.scale.setScalar(0.87); lens.position.set(-0.16, 1.74, 0.02); lens.rotation.set(-0.06, 0, 0.5);
  const felt = clay(c.periwinkle, 0.7), hat = group(turned([[0.385, 0.02], [0.365, 0.12], [0.335, 0.27], [0.28, 0.345], [0.2, 0.35], [0.1, 0.29], [0, 0.31]], felt), turned([[0.36, 0.03], [0.5, 0.0], [0.62, 0.035], [0.67, 0.07], [0.655, 0.095], [0.6, 0.065], [0.48, 0.035], [0.36, 0.06]], felt), turned([[0.383, 0.03], [0.392, 0.04], [0.383, 0.13], [0.37, 0.135]], clay(c.navy, 0.5)), mesh(ball(0.05, 28), gloss(c.lime), [0.3, 0.09, 0.27]));
  hat.scale.set(0.98, 1, 0.86); hat.position.set(-0.27, 2.57, 0.04); hat.rotation.set(0.13, 0.2, 0.17);
  const spilt = group(turned([[0, 0], [0.24, 0], [0.31, 0.04], [0.29, 0.11], [0.12, 0.5], [0.1, 0.56], [0.1, 0.68], [0.125, 0.7]], glass('#dff5f6', 0.16)), turned([[0, 0.02], [0.23, 0.02], [0.28, 0.06], [0.265, 0.11], [0.2, 0.26], [0, 0.26]], lit(c.lime, c.lime, 0.9, 0.05))); spilt.rotation.set(0, 0, -1.47); spilt.position.set(-1.42, 0.29, 0.5); spilt.scale.setScalar(1.06);
  const pool = mesh(ball(1, 60), gloss(c.lime), [-0.62, 0, 0.8]); pool.scale.set(0.42, 0.045, 0.36);
  const drops = [[-0.1, 1.12, 0.1], [0.2, 0.98, 0.075], [0.46, 1.1, 0.06], [0.68, 0.98, 0.045], [-0.86, 1.18, 0.09]].map(([x, z, r]) => { const d = mesh(ball(r, 32), gloss(c.lime), [x, 0.005, z]); d.scale.set(1.25, 0.5, 1); return d; });
  return shown(c.periwinkle, -0.22, lens, hat, spilt, pool, ...drops);
}

/* ---------- Earth Explorers ---------- */
/** A volcano cut open: a chamber below, a pipe up the middle, and layer upon layer around them. */
export function insideVolcano() {
  const g = new THREE.Group(), layers = 14, step = 0.128, shades = ['#0f6f73', '#168A87', '#39836C', '#5fb39a', '#8fd0b0', '#cdeec0'].map((x) => new THREE.Color(x)), wide = (t) => 0.36 + 1.08 * (1 - t) ** 1.42, open = [-1.72, -0.3];
  const edge = (a, k, t) => wide(t) * (1 + (1 - t * 0.6) * (0.045 * Math.sin(3 * a + k * 0.22) + 0.026 * Math.sin(5 * a - k * 0.3)));
  for (let k = 0; k < layers; k++) {
    const t = k / (layers - 1), s = new THREE.Shape(), n = 200, f = t * (shades.length - 1), i = Math.min(Math.floor(f), shades.length - 2); s.moveTo(0, 0);
    for (let j = 0; j <= n; j++) { const a = open[1] + ((Math.PI * 2 - (open[1] - open[0])) * j) / n, r = edge(a, k, t); s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    const layer = new THREE.ExtrudeGeometry(s, { depth: step - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.028, bevelOffset: -0.028, bevelSegments: 4 }); layer.rotateX(-Math.PI / 2);
    g.add(mesh(layer, clay(`#${shades[i].clone().lerp(shades[i + 1], f - i).offsetHSL(0, 0, k % 2 ? 0.045 : -0.02).getHexString()}`, 0.72), [0, 0.015 + k * step, 0]));
  }
  // Where it is cut, every layer shows its own colour.
  const strata = ['#cfe3f1', '#a9bce8', '#e4eefb', '#a8dccb', '#eaf6ee', '#8fd3dc', '#dcf1ea', '#bccaf0', '#f1f8f4', '#a8dccb', '#dbeaf6', '#b7e4d6', '#eef7f1', '#cbd7f4'];
  for (let k = 0; k < layers; k++) for (const [n, a] of open.entries()) { const long = edge(a, k, k / (layers - 1)) - 0.03, slab = mesh(box(long, step - 0.008, 0.03, 0.006), clay(strata[k], 0.8), [long / 2, 0, n ? -0.006 : 0.006]), g2 = group(slab); g2.position.y = (k + 0.5) * step; g2.rotation.y = a; g.add(g2); }
  const top = layers * step, lime = lit(c.lime, c.lime, 1.4, 0.2), aqua = lit(c.aqua, c.aqua, 1, 0.08), hall = mesh(ball(0.52, 72), lime, [0, 0.4, 0]); hall.scale.set(1, 0.6, 1);
  g.add(hall, turned([[0.26, 0.56], [0.13, 0.8], [0.105, 1.1], [0.105, 1.5], [0.22, top + 0.02], [0, top + 0.04]], lime, 64));
  const down = (a, long, r, material) => { const points = []; for (let i = 0; i <= 10; i++) { const u = (i / 10) * long, y = top - u * top, w = i < 2 ? 0.18 + i * 0.09 : wide(Math.max(Math.min(1, y / top), 0)) + 0.045; points.push([Math.sin(a + Math.sin(u * 5) * 0.08) * w, y + (i < 2 ? 0.05 : 0), Math.cos(a + Math.sin(u * 5) * 0.08) * w]); } g.add(tube(points, r, material, 120), mesh(ball(r * 1.28), material, points.at(-1))); };
  down(-0.42, 0.84, 0.082, lime); down(-1.02, 0.62, 0.068, aqua); down(-1.6, 0.78, 0.07, lime); down(1.75, 0.6, 0.068, aqua);
  for (const [x, y, z, r, k] of [[0, 0.1, 0, 0.29, 1], [0.24, 0.06, 0.12, 0.19, 0], [-0.24, 0.08, 0.1, 0.21, 2], [0.05, 0.08, 0.25, 0.18, 3], [0.1, 0.4, 0, 0.22, 0], [-0.16, 0.36, 0.05, 0.18, 1], [0.02, 0.63, 0.03, 0.16, 2], [0.3, 0.32, -0.02, 0.13, 3], [-0.33, 0.34, 0, 0.1, 1], [0.22, 0.7, 0, 0.09, 1], [-0.2, 0.86, 0, 0.075, 0], [0.32, 0.96, 0, 0.055, 2]]) g.add(mesh(ball(r), [clay('#ffffff', 0.6), lime, clay(c.mint, 0.6), aqua][k], [x, top + y, z]));
  const rock = (x, z, r, colour) => { const m = mesh(new THREE.DodecahedronGeometry(r, 1), clay(colour, 0.8), [x, r * 0.62, z], [x, z, 1]); m.scale.y = 0.8; return m; };
  g.add(rock(1.18, 0.78, 0.15, '#7fb7c4'), rock(0.94, 1.0, 0.1, c.periwinkle), rock(1.32, 0.52, 0.09, c.mint), at(tree(0.78, '#4f9f82', 'cone'), -1.3, 0, 0.5), at(tree(0.6, '#a4d98f'), -1.12, 0, 0.92));
  return shown(c.periwinkle, -0.12, g);
}

/* ---------- Inventors' Workshop ---------- */
/** Turn the handle, and the gears light the lamp. */
export function machine() {
  const g = new THREE.Group(), y = 0.74, z = 0.47, gears = [[12, 0.92, c.teal, 0, 0, 0.06], [9, 0.62, c.lime, 1.5, 0.92, 0.28], [7, 0.42, c.periwinkle, 1.28, -0.8, 0.2]];
  g.add(mesh(box(2.02, 1.12, 0.94, 0.16), gloss('#f6fbf8'), [0, y, 0]), mesh(box(2.06, 0.13, 0.98, 0.06), clay(c.periwinkle, 0.45), [0, 0.26, 0]), ...[-0.8, 0.8].flatMap((x) => [-0.32, 0.32].map((d) => mesh(cylinder(0.12, 0.14, 0.2, 40), navy(), [x, 0.1, d]))));
  for (const [teeth, r, colour, gx, gy, turn] of gears) { const w = sized(gear(teeth, r, colour), 0.38); w.position.set(gx * 0.38 - 0.42, gy * 0.38 + y, z + 0.1); w.rotation.z = turn; g.add(w, mesh(cylinder(r * 0.12, r * 0.12, 0.26, 32), navy(), [w.position.x, w.position.y, z + 0.06], [Math.PI / 2, 0, 0])); }
  // The handle.
  g.add(mesh(cylinder(0.16, 0.16, 0.08, 48), clay(c.teal, 0.45), [1.04, y, 0], [0, 0, Math.PI / 2]), rod([1.0, y, 0], [1.26, y, 0], 0.06, navy()), rod([1.24, y, 0], [1.24, y + 0.42, 0.14], 0.055, navy()), mesh(ball(0.055), navy(), [1.24, y, 0]), rod([1.24, y + 0.42, 0.14], [1.5, y + 0.42, 0.14], 0.045, navy()), mesh(new THREE.CapsuleGeometry(0.1, 0.16, 12, 36), gloss(c.lime), [1.5, y + 0.42, 0.14], [0, 0, Math.PI / 2]));
  // The lamp.
  const roof = y + 0.56, bulb = group(mesh(cylinder(0.32, 0.38, 0.12, 56), clay(c.teal, 0.45), [0, 0.05, 0]), ...[0, 1, 2].map((i) => mesh(new THREE.TorusGeometry(0.235 - i * 0.004, 0.052, 16, 56), clay('#5d93b4', 0.35), [0, 0.15 + i * 0.09, 0], [Math.PI / 2, 0, 0])),
    ...[-1, 1].map((s) => tube([[s * 0.07, 0.36, 0], [s * 0.1, 0.62, 0], [s * 0.17, 0.86, 0]], 0.018, navy(), 40)), tube(Array.from({ length: 25 }, (_, i) => [-0.17 + (i / 24) * 0.34, 0.88 + Math.sin(i * 1.57) * 0.055, Math.cos(i * 1.57) * 0.03]), 0.026, lit(c.lime, c.lime, 2.4, 0.9), 160), mesh(ball(0.24, 48), glass('#eaf9b8', 0.42, c.lime), [0, 0.9, 0]));
  const shell = turned([[0.235, 0.36], [0.26, 0.46], [0.44, 0.68], [0.53, 0.94], [0.46, 1.2], [0.25, 1.38], [0, 1.43]], glass('#f1fbe0', 0.14)); shell.renderOrder = 3; bulb.add(shell); g.add(at(bulb, 0.36, roof, -0.04));
  // The pipe, and what bubbles out of it.
  g.add(tube([[-0.56, roof - 0.05, -0.02], [-0.56, roof + 0.36, -0.02], [-0.6, roof + 0.52, 0.02], [-0.74, roof + 0.6, 0.06]], 0.095, clay(c.aqua, 0.4), 80), mesh(new THREE.TorusGeometry(0.115, 0.04, 16, 48), white(), [-0.75, roof + 0.605, 0.06], [0, Math.PI / 2 - 0.3, 0]), mesh(new THREE.TorusGeometry(0.11, 0.035, 16, 48), clay(c.teal), [-0.56, roof + 0.03, -0.02], [Math.PI / 2, 0, 0]));
  for (const [x, h, r, colour] of [[-0.94, 0.72, 0.12, '#ffffff'], [-0.84, 0.98, 0.1, c.mint], [-1.06, 1.14, 0.075, c.aqua], [-0.86, 1.32, 0.06, c.lime], [-1.0, 1.52, 0.045, '#ffffff']]) g.add(mesh(ball(r), clay(colour, 0.5), [x, roof + h, 0.08]));
  // Three buttons, and the pencil that drew it all.
  g.add(...[[0.62, c.lime], [0.78, c.aqua], [0.62, null]].filter(([, colour]) => colour).map(([x, colour]) => mesh(ball(0.055, 28), lit(colour, colour, 1.4, 0.2), [x, 0.42, z + 0.01])));
  const drawn = pencil(0.86, c.teal, 0.075); drawn.rotation.set(0, 0, Math.PI / 2 - 0.02); g.position.set(-0.08, 0, -0.18);
  return shown(c.lime, -0.36, g, at(group(drawn), 0.42, 0.075, 1.02, 0.22));
}

/* ---------- The Science of Ice ---------- */
/** A crystal of snow above ice that has begun to melt. */
export function ice() {
  const clear = new THREE.MeshPhysicalMaterial({ color: '#86d9e8', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }), pale = new THREE.MeshPhysicalMaterial({ color: '#e9f9fd', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }), flake = new THREE.Group();
  const six = (r, long, material, tip = 0.11) => { const s = new THREE.Shape(), w = r; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w * 0.86, long - tip); s.lineTo(0, long); s.lineTo(-w * 0.86, long - tip); s.closePath(); const e = extrude(s, r * 0.9, r * 0.42); e.translate(0, 0, -r * 0.45); return mesh(e, material); };
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 3; arm.add(six(0.085, 1.24, clear));
    for (const [y, long] of [[0.44, 0.4], [0.72, 0.33], [0.96, 0.2]]) for (const s of [-1, 1]) { const twig = six(0.06, long, y === 0.72 ? pale : clear, 0.08); twig.position.y = y; twig.rotation.z = (s * Math.PI) / 3; arm.add(twig); }
    flake.add(arm);
  }
  const hexagon = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r); s.closePath(); return s; };
  const core = extrude(hexagon(0.3), 0.14, 0.05); core.translate(0, 0, -0.07); const jewel = extrude(hexagon(0.17), 0.2, 0.04); jewel.translate(0, 0, -0.1); flake.add(mesh(core, pale), mesh(jewel, gloss(c.periwinkle)));
  flake.position.set(0.02, 1.86, -0.3); flake.rotation.set(-0.04, 0, 0.1);
  const cube = (size, x, z, turn, lean = 0) => { const shell = mesh(box(size, size * 0.94, size, size * 0.17), glass('#7fd3e4', 0.6, '#2f93ad')), air = [[0.2, 0.2, 0.3, 5], [-0.24, 0.1, 0.36, 3.5], [0.06, -0.24, 0.4, 6], [-0.12, 0.28, 0.32, 4], [-0.06, 0.02, 0.4, 7], [0.26, -0.08, 0.34, 3], [-0.26, -0.2, 0.36, 4], [0.1, 0.06, 0.42, 3]].map(([px, py, pz, r]) => mesh(ball(size * r * 0.01, 24), clay('#ffffff'), [px * size, py * size, pz * size])); shell.renderOrder = 3; const g = group(...air, shell); g.position.set(x, size * 0.47, z); g.rotation.set(0, turn, lean); return g; };
  const pool = (x, z, rx, rz) => { const m = mesh(ball(1, 72), new THREE.MeshPhysicalMaterial({ color: '#6fcfdc', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }), [x, 0, z]); m.scale.set(rx, 0.05, rz); return m; };
  return shown(c.aqua, -0.24, flake, pool(0.1, 0.52, 1.18, 0.66), pool(-1.02, 0.86, 0.24, 0.14), cube(0.78, 0.04, -0.08, 0.3), cube(0.56, 0.78, 0.5, -0.32), cube(0.42, -0.62, 0.62, 0.5), ...[[1.24, 0.86, 0.06], [-1.3, 0.5, 0.05], [0.06, 1.3, 0.055]].map(([x, z, r]) => { const d = mesh(ball(r, 24), gloss('#6fcfdc'), [x, 0.01, z]); d.scale.y = 0.6; return d; }));
}

/* ---------- the clubs: who does what, and how it works ---------- */
const enrolment = (size) => { const list = props.clipboard(); list.children[0].rotation.set(-0.16, 0, 0); list.scale.setScalar(size); list.position.y = 1.31 * size; return group(list); };
/** Three pieces of a jigsaw that fit together: the school, GROWND in the middle, and the parents. */
export function partners() {
  const size = 1.86, high = 0.26, on = (x, ...things) => at(group(...things), x, high, 0), flask = sized(lab.growingFlask(), 0.33); flask.position.set(-0.3, 0.44, -0.12);
  const drawn = pencil(0.8, c.lime, 0.075); drawn.rotation.z = -0.2;
  return turnedBy(group(
    at(piece(size, [0, 1, 0, 0], '#8fd3b9', high), -size, 0, 0), at(piece(size, [0, 1, 0, -1], c.teal, high), 0, 0, 0), at(piece(size, [0, 0, 0, -1], c.periwinkle, high), size, 0, 0),
    on(-size, at(sized(building(), 0.5), 0, 0, -0.16), at(tree(0.72, '#4f9f82', 'cone'), -0.74, 0, 0.5), at(tree(0.56, '#a4d98f'), -0.42, 0, 0.72), at(tree(0.5, '#6fc0a0', 'cloud'), 0.72, 0, 0.56)),
    on(0, flask, at(standing('explorer', 0.235), 0.5, 0, 0.3, -0.1)),
    on(size, at(enrolment(0.52), -0.12, 0, -0.2, 0.12), at(sized(bag('#fbfdfc', c.lime), 1.3), 0.6, 0, 0.32, -0.3), at(group(drawn), -0.66, 0.02, 0.42)),
  ), -0.3);
}
/** The four steps of a club, each on a plate like the themes. */
export const steps = {
  school: () => shown(c.lime, -0.3, at(sized(building(), 0.86), 0, 0, -0.16), at(tree(0.95, '#4f9f82', 'cone'), -1.22, 0, 0.62), at(tree(0.72, '#a4d98f'), -0.86, 0, 0.98), at(tree(0.7, '#6fc0a0', 'cloud'), 1.18, 0, 0.66)),
  enrol: () => { const drawn = pencil(1.25, c.lime, 0.11); drawn.rotation.z = -0.2; return shown(c.aqua, -0.16, at(enrolment(0.86), -0.18, 0, -0.24, 0.1), at(group(drawn), 0.96, 0.02, 0.36)); },
  weekly: () => shown(c.periwinkle, -0.2, at(sized(term(), 1.9), 0, 0, -0.42), at(sized(bag(c.teal, c.aqua), 1.7), -0.72, 0, 0.62, 0.22), at(sized(bag(c.lime, '#fbfdfc'), 1.7), 0.08, 0, 0.78, -0.12)),
  discover: together,
};
