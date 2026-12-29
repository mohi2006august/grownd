// The crew on the team page: three small astronauts, each with their own way to fly.
// Each is drawn in layers, because the page moves the head, the arm and the ride against each other. The helmet has a real opening: the photo sits behind it.
// The middle of every suit is (0, 0). A suit is about 4.6 units tall, and its helmet is 2.6 of them.
import { THREE, c, clay, gloss, lit, glass, ball, box, cylinder, mesh, group, rod, turned, leaf, tree, random, extrude } from './kit.js';
import { clock, shard, rocketTower, powerStation, observatory, school, wheelRing, wheelLegs, cloud } from './city.js';

const R = 1.3, HEAD = [0, 1.02, 0], OPENING = 0.9; // the helmet's radius, its middle, and how wide its window opens (radians from straight ahead)
const looks = {
  explorer: { main: c.teal, trim: c.mint, glove: c.teal },
  maker: { main: c.periwinkle, trim: c.aqua, glove: '#8fa6dd' },
  dreamer: { main: c.lime, trim: c.periwinkle, glove: c.lime },
};
const v = (p) => new THREE.Vector3(...p);
const bright = clay('#fbfdfb', 0.5).clone(); bright.emissive.set('#e9f3f6'); bright.emissiveIntensity = 0.13; const white = () => bright; // keeps the shaded side of a suit clean

// A bent arm or leg: a smooth tube with round ends.
function limb(points, r, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(v)), g = group(mesh(new THREE.TubeGeometry(curve, 60, r, 36), material));
  for (const p of [points[0], points.at(-1)]) g.add(mesh(ball(r), material, p));
  g.userData.curve = curve; return g;
}
// A ring around a limb, `t` of the way along it.
function band(curve, t, r, thick, material) {
  const m = mesh(new THREE.TorusGeometry(r, thick, 20, 56), material); m.position.copy(curve.getPointAt(t));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t)); return m;
}
// Three fingers and a thumb. `turn` points the fingers: 0 is straight up. `side` is where the thumb goes.
function hand(position, turn, side, material) {
  const finger = (x, y, lean, r, l) => mesh(new THREE.CapsuleGeometry(r, l, 12, 28), material, [x, y, 0], [0, 0, lean]);
  const palm = mesh(ball(0.27), material); palm.scale.set(1, 1.02, 0.78);
  const g = group(palm, finger(-0.17, 0.27, 0.3, 0.098, 0.17), finger(0, 0.33, 0, 0.102, 0.2), finger(0.17, 0.27, -0.3, 0.098, 0.17), finger(side * 0.29, 0.03, side * -1.1, 0.095, 0.15));
  g.position.set(...position); g.rotation.z = turn; return g;
}
function arm(points, turn, side, look) {
  const sleeve = limb(points, 0.225, white()), { curve } = sleeve.userData, end = points.at(-1), push = curve.getTangentAt(1);
  return group(sleeve, band(curve, 0.4, 0.215, 0.05, gloss(look.main)), band(curve, 0.96, 0.21, 0.085, gloss(look.trim)), hand([end[0] + push.x * 0.27, end[1] + push.y * 0.27, end[2] + push.z * 0.1], turn, side, gloss(look.glove)));
}
function leg(points, toe, look) {
  const trouser = limb(points, 0.285, white()), { curve } = trouser.userData, [x, y, z] = points.at(-1);
  const boot = group(mesh(box(0.56, 0.42, 0.78, 0.19), gloss(look.main), [0, -0.1, 0.1]), mesh(box(0.6, 0.13, 0.84, 0.06), clay(c.navy), [0, -0.29, 0.1]));
  boot.position.set(x, y - 0.1, z); boot.rotation.set(...toe);
  return group(trouser, band(curve, 0.52, 0.275, 0.05, gloss(look.main)), band(curve, 0.93, 0.27, 0.085, gloss(look.trim)), boot);
}

const poses = {
  // Hanging from balloons, legs dangling.
  explorer: { lean: [0.02, 0.16, 0.05], head: [0, 0.1, 0.06], wave: [[-0.6, -0.42, 0], [-1.22, -0.62, 0.1], [-1.6, -0.02, 0.2]], rest: [[0.6, -0.42, 0], [1.16, -0.78, 0.1], [1.6, -0.5, 0.3]], restTurn: [-0.95, -1],
    legs: [[[-0.32, -1.32, 0], [-0.46, -1.68, 0.22], [-0.44, -2.02, 0.02]], [[0.32, -1.32, 0], [0.5, -1.62, 0.26], [0.62, -1.96, -0.04]]], toes: [[0.35, -0.2, 0.08], [0.5, 0.25, 0.14]] },
  // Riding a paper plane like a surfboard.
  maker: { lean: [0.04, -0.2, -0.05], head: [0, -0.1, -0.07], wave: [[0.6, -0.42, 0], [1.22, -0.62, 0.1], [1.6, -0.02, 0.2]], rest: [[-0.6, -0.42, 0], [-1.2, -0.56, 0.05], [-1.74, -0.34, 0.15]], restTurn: [1.3, 1],
    legs: [[[-0.32, -1.32, 0], [-0.72, -1.55, 0.26], [-0.86, -1.98, 0.08]], [[0.32, -1.32, 0], [0.74, -1.52, 0.3], [0.92, -1.98, 0.1]]], toes: [[0.05, -0.45, 0], [0.05, 0.45, 0]] },
  // Afloat, reaching for the stars.
  dreamer: { lean: [0.05, 0.14, 0.09], head: [0, 0.08, 0.1], wave: [[-0.6, -0.42, 0], [-1.22, -0.6, 0.1], [-1.62, -0.02, 0.2]], rest: [[0.6, -0.42, 0], [1.2, -0.42, 0.05], [1.66, 0.08, 0.1]], restTurn: [-0.45, -1],
    legs: [[[-0.3, -1.32, 0], [-0.42, -1.66, 0.3], [-0.34, -2, 0.02]], [[0.3, -1.32, 0], [0.5, -1.56, 0.36], [0.6, -1.92, 0.12]]], toes: [[0.62, -0.1, 0.02], [0.75, 0.2, 0.1]] },
};

// Something that throws its shadow without being in the picture itself.
function unseen(object) {
  object.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); o.castShadow = true; o.receiveShadow = false; } });
  return object;
}
const posed = (who, ...parts) => { const g = group(...parts); g.rotation.set(...poses[who].lean); return group(g); };

/** The arm that waves. It turns about the shoulder. */
export const wave = (who) => { const { wave: points } = poses[who], side = Math.sign(points[0][0]), whole = posed(who, arm(points, side * -0.2, -side, looks[who])); whole.userData.marks = { shoulder: v(points[0]) }; return whole; };

export function body(who) {
  const look = looks[who], pose = poses[who], main = gloss(look.main), trim = gloss(look.trim), navy = gloss(c.navy);
  const torso = turned([[0, -1.52], [0.4, -1.5], [0.66, -1.3], [0.76, -0.95], [0.72, -0.5], [0.6, -0.2], [0.5, 0.05]], white());
  const panel = group(
    mesh(box(0.74, 0.46, 0.16, 0.075), navy), mesh(box(0.3, 0.2, 0.05, 0.03), lit(c.aqua, c.aqua, 1, 0.35), [-0.15, 0.06, 0.08]),
    ...[[0.13, 0.09, c.lime], [0.26, 0.09, c.mint], [0.13, -0.07, c.periwinkle], [0.26, -0.07, c.aqua]].map(([x, y, colour]) => mesh(ball(0.05), lit(colour, colour, 1, 0.3), [x, y, 0.085])),
    mesh(box(0.3, 0.05, 0.04, 0.02), clay(c.periwinkle), [-0.15, -0.12, 0.08]),
  );
  panel.position.set(0, -0.72, 0.72); panel.rotation.x = -0.1;
  const pack = group(mesh(box(1.62, 1.3, 0.62, 0.26), main, [0, -0.62, -0.78]), ...[-0.86, 0.86].map((x) => mesh(new THREE.CapsuleGeometry(0.2, 0.72, 16, 36), white(), [x, -0.66, -0.72])));
  return posed(who, pack, torso,
    mesh(new THREE.TorusGeometry(0.62, 0.15, 28, 96), main, [0, -0.14, 0], [Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.71, 0.075, 20, 96), main, [0, -1.2, 0], [Math.PI / 2, 0, 0]), mesh(box(0.3, 0.2, 0.12, 0.05), trim, [0, -1.2, 0.73]),
    panel, arm(pose.rest, ...pose.restTurn, look), ...pose.legs.map((points, i) => leg(points, pose.toes[i], look)),
    unseen(shell(who)), unseen(arm(pose.wave, 0, 1, look)));
}

// The helmet itself, around (0, 0): a ball without the part in front of the face.
function shell(who) {
  const look = looks[who], ballWithWindow = new THREE.SphereGeometry(R, 128, 96, 0, Math.PI * 2, OPENING, Math.PI - OPENING); ballWithWindow.rotateX(Math.PI / 2);
  const r = R * Math.sin(OPENING), z = R * Math.cos(OPENING), g = group(
    mesh(ballWithWindow, gloss('#fbfdfb')),
    mesh(new THREE.TorusGeometry(r + 0.03, 0.125, 32, 160), gloss(look.main), [0, 0, z]), mesh(new THREE.TorusGeometry(r - 0.075, 0.045, 20, 160), gloss(look.trim), [0, 0, z + 0.05]),
    ...[-1, 1].flatMap((side) => [
      mesh(cylinder(0.4, 0.44, 0.24, 72), gloss(look.main), [side * (R + 0.03), 0, 0], [0, 0, -side * Math.PI / 2]),
      mesh(cylinder(0.24, 0.27, 0.12, 64), gloss(look.trim), [side * (R + 0.17), 0, 0], [0, 0, -side * Math.PI / 2]),
    ]), toppers[who]());
  g.scale.set(1.03, 0.97, 1); g.position.set(...HEAD); g.rotation.set(...poses[who].head); return g;
}
const leafy = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.4 });
const toppers = {
  // Curiosity that grows.
  explorer: () => {
    const grow = (length, y, angle, roll) => { const l = leaf(length, leafy()); l.position.set(0, y, 0); l.rotation.set(0, angle, roll); return l; };
    return group(mesh(cylinder(0.17, 0.22, 0.1, 48), gloss(c.teal), [0, R - 0.02, 0]), rod([0, R, 0], [0.02, R + 0.34, 0], 0.045, clay('#3b9476')), grow(0.78, R + 0.32, 0.35, 0.1), grow(0.66, R + 0.32, 3.4, 0.1));
  },
  // The propeller is a picture of its own, so that it can spin.
  maker: () => group(mesh(cylinder(0.17, 0.24, 0.1, 48), gloss('#8fa6dd'), [0, R - 0.02, 0]), rod([0, R, 0], [0, R + 0.24, 0], 0.045, clay(c.navy))),
  dreamer: () => { const s = star(0.3); s.position.set(0.03, R + 0.58, 0); s.rotation.set(0, 0.2, 0.18); return group(mesh(cylinder(0.17, 0.22, 0.1, 48), gloss(c.lime), [0, R - 0.02, 0]), rod([0, R, 0], [0.02, R + 0.36, 0], 0.04, clay(c.navy)), s); },
};
export function star(r, colour = c.lime) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.56 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelThickness: r * 0.28, bevelSize: r * 0.26, bevelSegments: 10 }); g.translate(0, 0, -r * 0.125);
  return mesh(g, lit(colour, c.glow, 1.4, 0.18));
}
export const helmet = (who) => group(shell(who));

const cap = (r, material) => { const g = new THREE.SphereGeometry(R * r, 96, 64, 0, Math.PI * 2, 0, OPENING - 0.02); g.rotateX(Math.PI / 2); const m = mesh(g, material); m.position.set(...HEAD); return group(m); };
/** Only the reflections on the window, mostly clear. They lie over the photo. */
export const shine = () => cap(0.985, glass('#eafcff', 0.03, '#79D8DB'));
/** The mirrored visor that covers the face, and slides up to say hello. */
export const visor = () => cap(0.985, new THREE.MeshPhysicalMaterial({ color: '#2b93a6', metalness: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }));

export const propeller = () => {
  const blade = (side) => { const b = mesh(ball(0.36), gloss(side < 0 ? c.aqua : c.lime), [side * 0.4, 0, 0], [side * 0.5, 0, 0]); b.scale.set(1.12, 0.1, 0.42); return b; };
  return group(blade(-1), blade(1), mesh(ball(0.12), gloss(c.navy)));
};

/* ---------- the big round window with someone's photo ---------- */
const RIM = 2.36;
function rim(who) {
  const look = looks[who], bolts = Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) * (Math.PI / 6); return mesh(ball(0.075), gloss('#fbfdfb'), [Math.cos(a) * RIM, Math.sin(a) * RIM, 0.17]); });
  return group(mesh(new THREE.TorusGeometry(RIM, 0.2, 48, 240), gloss(look.main)), mesh(new THREE.TorusGeometry(RIM - 0.2, 0.055, 20, 240), gloss(look.trim), [0, 0, 0.07]), ...bolts);
}
// The room behind the photo goes back in steps, like our hills do, and gets lighter towards the middle.
const rooms = { explorer: ['#6fbfa4', '#95d3bd', '#b9e4d5', '#d9f2e9'], maker: ['#8ba3dc', '#a9bce8', '#c6d3f3', '#e1e9fb'], dreamer: ['#a6cc4c', '#c1e066', '#d6ee93', '#eaf8c6'] };
function room(who) {
  const round = (r, i) => new THREE.Path(Array.from({ length: 160 }, (_, k) => { const a = (k / 160) * Math.PI * 2, wide = r * (1 + 0.045 * Math.sin(3 * a + i * 2.1) + 0.03 * Math.sin(5 * a + i * 4 + 1)); return new THREE.Vector2(Math.cos(a) * wide, Math.sin(a) * wide); }));
  return group(...rooms[who].map((colour, i) => {
    const plate = new THREE.Shape(); plate.absarc(0, 0, RIM, 0, Math.PI * 2); if (i < 3) plate.holes.push(round([1.98, 1.52, 1.02][i], i));
    return mesh(extrude(plate, 0.13, 0.03, 96), clay(colour), [0, 0, -0.24 - i * 0.2]);
  }));
}
const onRim = (degrees, ...parts) => { const g = group(...parts), a = THREE.MathUtils.degToRad(degrees); g.position.set(Math.sin(a) * (RIM + 0.17), Math.cos(a) * (RIM + 0.17), 0); g.rotation.z = -a; return group(g); };
const extras = {
  explorer: () => { const grow = (length, angle, roll) => { const l = leaf(length, leafy()); l.position.set(0, 0.42, 0); l.rotation.set(0, angle, roll); return l; }; return onRim(-40, mesh(cylinder(0.2, 0.27, 0.12, 48), gloss(c.teal)), rod([0, 0, 0], [0.02, 0.44, 0], 0.055, clay('#3b9476')), grow(0.95, 0.35, 0.1), grow(0.8, 3.4, 0.1)); },
  maker: () => onRim(-40, mesh(cylinder(0.2, 0.28, 0.12, 48), gloss('#8fa6dd')), rod([0, 0, 0], [0, 0.3, 0], 0.055, clay(c.navy))),
  dreamer: () => { const s = star(0.38); s.position.set(0, 0.72, 0); s.rotation.set(0, 0.2, 0.18); return onRim(40, mesh(cylinder(0.2, 0.27, 0.12, 48), gloss(c.lime)), rod([0, 0, 0], [0, 0.46, 0], 0.05, clay(c.navy)), s); },
};
export const photoWindow = (who) => group(room(who), rim(who), extras[who]());

/* ---------- the rides ---------- */
export function balloon(colour) {
  const skin = gloss(colour), g = group(
    turned([[0.06, -1.02], [0.2, -0.95], [0.5, -0.68], [0.76, -0.24], [0.83, 0.24], [0.68, 0.7], [0.34, 0.97], [0, 1.02]], skin, 112),
    mesh(new THREE.ConeGeometry(0.12, 0.16, 32), skin, [0, -1.07, 0]), mesh(new THREE.TorusGeometry(0.075, 0.03, 14, 32), skin, [0, -1.14, 0], [Math.PI / 2, 0, 0]));
  return group(g);
}
/** A big paper plane, nose towards us, flat enough to stand on. */
export function paperPlane() {
  const sheet = (points, colour) => {
    const top = points.map(v), n = new THREE.Vector3().crossVectors(top[1].clone().sub(top[0]), top[2].clone().sub(top[0])).normalize().multiplyScalar(0.035), under = top.map((p) => p.clone().sub(n)), position = [];
    const face = (...f) => f.forEach((p) => position.push(p.x, p.y, p.z)); face(...top); face(under[0], under[2], under[1]);
    top.forEach((p, i) => { const j = (i + 1) % 3; face(p, under[i], under[j]); face(p, under[j], top[j]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.computeVertexNormals();
    const m = clay(colour, 0.7); m.side = THREE.DoubleSide; return mesh(g, m);
  };
  // Half a wing: a white outside, and an inside folded up against the middle.
  const nose = [2.85, 0, 0], wing = (s) => [sheet([nose, [-1.9, 0.12, s * 0.85], [-2.1, 0.34, s * 2.1]], '#fbfdfc'), sheet([nose, [-1.7, 0, s * 0.07], [-1.9, 0.12, s * 0.85]], s > 0 ? c.mint : c.aqua)];
  const g = group(...wing(-1), ...wing(1), sheet([nose, [-1.7, 0, 0.07], [-1.5, -0.8, 0]], c.teal), sheet([nose, [-1.5, -0.8, 0], [-1.7, 0, -0.07]], c.blue));
  g.rotation.set(0.6, -0.5, 0.1); return group(g);
}
/** Half of a ring, like the ones around a planet: the half behind the astronaut, or the half in front. The two meet exactly. */
export function ring(front) {
  const half = (r, tube, colour, flat = 1) => { const m = mesh(new THREE.TorusGeometry(r, tube, 36, 200, Math.PI + 0.04).rotateZ(-0.02), gloss(colour), [0, 0, 0], [Math.PI / 2, 0, 0]); m.scale.z = flat; return m; };
  const flat = group(half(2.02, 0.15, '#fbfdfb', 0.5), half(2.38, 0.055, c.aqua), half(1.72, 0.045, c.periwinkle)); flat.rotation.y = front ? 0 : Math.PI;
  const g = group(flat); g.rotation.set(0.3, 0, -0.2); return group(g);
}
export const moon = (colour) => group(mesh(ball(0.24), gloss(colour)));

/* ---------- home, seen from up there ---------- */
const WORLD = 2.6;
// Smooth random hills all over a ball.
const next = random(4242), dots = Array.from({ length: 512 }, () => next());
function noise(x, y, z) {
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), i = [x, y, z].map(Math.floor), f = [x - i[0], y - i[1], z - i[2]].map(fade);
  const at = (a, b, d) => dots[(((i[0] + a) * 73) ^ ((i[1] + b) * 151) ^ ((i[2] + d) * 283)) & 511], mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), f[0]), mix(at(0, 1, 0), at(1, 1, 0), f[0]), f[1]), mix(mix(at(0, 0, 1), at(1, 0, 1), f[0]), mix(at(0, 1, 1), at(1, 1, 1), f[0]), f[1]), f[2]);
}
const spot = (degrees, lean) => { const a = THREE.MathUtils.degToRad(degrees); return new THREE.Vector3(Math.sin(a) * Math.cos(lean), Math.cos(a) * Math.cos(lean), Math.sin(lean)); };
// What stands around the edge: [degrees from the top, how far it leans towards us, height].
const sights = [[clock, 0, 0.13, 1.5], [school, 38, 0.24, 0.72], [shard, 74, 0.12, 1.35], [observatory, 113, 0.22, 0.95], [rocketTower, 154, 0.12, 1.4], [powerStation, 199, 0.22, 0.92],
  [() => group(wheelLegs(), wheelRing()), 246, 0.13, 1.3], [school, 288, 0.24, 0.6], [shard, 322, 0.13, 1.05]].map(([make, degrees, lean, height]) => ({ make, height, place: spot(degrees, lean) }));
// How high the land is, from 0 to 1, and level around everything that stands there. The land goes up in four steps.
const land = (d) => {
  const near = Math.min(...sights.map((s) => s.place.angleTo(d))), flat = Math.max(0, Math.min((0.36 - near) / 0.12, 1)), wild = (noise(d.x * 1.7 + 9, d.y * 1.7 + 5, d.z * 1.7 + 7) * 0.72 + noise(d.x * 4 + 3, d.y * 4 + 8, d.z * 4 + 1) * 0.28 - 0.42) * 2.6 + 0.2;
  return wild + (0.5 - wild) * flat;
};
const SHORE = [0.2, 0.42, 0.62, 0.8], steps = (d) => SHORE.filter((level) => land(d) > level).length, height = (step) => WORLD + (step ? 0.02 + step * 0.055 : 0);

/** A little planet with the city standing on it. */
export function planet() {
  // Each step of the land is a pile of thin shells, cut out along the shore by a map of the heights. That keeps every shore line smooth.
  const w = 1536, h = 768, heights = new Float32Array(w * h * 4), d = new THREE.Vector3();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const up = ((y + 0.5) / h) * Math.PI, round = ((x + 0.5) / w) * Math.PI * 2; heights[(y * w + x) * 4 + 1] = land(d.set(-Math.cos(round) * Math.sin(up), -Math.cos(up), Math.sin(round) * Math.sin(up))); }
  const map = new THREE.DataTexture(heights, w, h, THREE.RGBAFormat, THREE.FloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = THREE.RepeatWrapping; map.needsUpdate = true;
  const ground = (colour, extra) => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.5, ...extra });
  const world = group(mesh(ball(WORLD, 200), new THREE.MeshPhysicalMaterial({ color: '#8fdbe2', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.25 })));
  ['#39836C', '#4f9f82', '#7cc79f', '#bfe09a'].forEach((colour, i) => {
    const from = height(i), to = height(i + 1), shells = Math.ceil((to - from) / 0.008);
    for (let k = 1; k <= shells; k++) world.add(mesh(ball(from + ((to - from) * k) / shells, 200), ground(k > shells - 2 ? colour : new THREE.Color(colour).multiplyScalar(0.8), { alphaMap: map, alphaTest: SHORE[i] })));
  });
  const stand = (object, place, tall) => {
    const size = new THREE.Box3().setFromObject(object), scale = tall / (size.max.y - size.min.y), front = new THREE.Vector3(0, 0, 1).addScaledVector(place, -place.z).normalize(), holder = group(object);
    object.scale.multiplyScalar(scale); object.position.y -= size.min.y * scale;
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(place, front), place, front)); holder.position.copy(place).multiplyScalar(height(steps(place)) - 0.02); world.add(holder);
  };
  for (const { make, height: tall, place } of sights) stand(make(), place, tall);
  const chance = random(77), kinds = ['ball', 'cone', 'cloud'], greens = ['#39836C', '#4f9f82', '#a4d98f', '#C9E76F', '#2f8f86'];
  for (let i = 0; i < 420; i++) {
    const place = new THREE.Vector3(chance() * 2 - 1, chance() * 2 - 1, chance() * 1.15 - 0.15), long = place.length(); place.normalize();
    if (long > 1 || long < 0.2 || !steps(place) || sights.some((s) => s.place.angleTo(place) < 0.2)) continue;
    stand(tree(0.5, greens[Math.floor(chance() * 5)], kinds[Math.floor(chance() * 3)]), place, 0.2 + chance() * 0.16);
  }
  for (const [degrees, lean, size, seed] of [[18, 0.75, 0.34, 1], [150, 0.62, 0.4, 2], [262, 0.7, 0.36, 3], [330, 1.1, 0.3, 2]]) { const puff = cloud(seed), at = spot(degrees, lean).multiplyScalar(WORLD + 0.7); puff.scale.setScalar(size); puff.position.copy(at); puff.rotation.z = -THREE.MathUtils.degToRad(degrees); world.add(puff); }
  world.rotation.x = -Math.PI / 2; return group(world); // drawn from above, so that the light is the same all the way round and it can turn
}
