// Three small astronauts. On the About page they stand in for people without a photo, and they visit the two islands (worlds.js).
// The middle of every suit is (0, 0). A suit is about 4.6 units tall, and its helmet is 2.6 of them.
import { THREE, c, clay, gloss, lit, glass, ball, box, cylinder, mesh, group, rod, turned, softened, leaf } from './kit.js';

const R = 1.3, HEAD = [0, 1.02, 0], OPENING = 0.9, FEET = 2.475; // the helmet's radius, its middle, how wide its window opens (radians from straight ahead), and how far down the soles are
const looks = {
  explorer: { main: c.teal, trim: c.mint, glove: c.teal, wave: -1, lean: 0.04 },
  maker: { main: c.periwinkle, trim: c.aqua, glove: '#8fa6dd', wave: 1, lean: -0.05 },
  dreamer: { main: c.lime, trim: c.periwinkle, glove: c.lime, wave: -1, lean: 0.05 },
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
function leg(side, look) {
  const trouser = limb([[side * 0.32, -1.32, 0], [side * 0.37, -1.68, 0.03], [side * 0.39, -2.02, 0]], 0.285, white()), { curve } = trouser.userData;
  const boot = group(mesh(box(0.56, 0.42, 0.78, 0.19), gloss(look.main), [0, -0.1, 0.1]), mesh(box(0.6, 0.13, 0.84, 0.06), clay(c.navy), [0, -0.29, 0.1]));
  boot.position.set(side * 0.39, -2.12, 0); boot.rotation.y = side * 0.2;
  return group(trouser, band(curve, 0.52, 0.275, 0.05, gloss(look.main)), band(curve, 0.93, 0.27, 0.085, gloss(look.trim)), boot);
}

export function star(r, colour = c.lime) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.56 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelThickness: r * 0.28, bevelSize: r * 0.26, bevelSegments: 10 }); g.translate(0, 0, -r * 0.125);
  return mesh(g, lit(colour, c.glow, 1.4, 0.18));
}
const leafy = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.4 });
const toppers = {
  // Curiosity that grows.
  explorer: () => {
    const grow = (length, y, angle, roll) => { const l = leaf(length, leafy()); l.position.set(0, y, 0); l.rotation.set(0, angle, roll); return l; };
    return group(mesh(cylinder(0.17, 0.22, 0.1, 48), gloss(c.teal), [0, R - 0.02, 0]), rod([0, R, 0], [0.02, R + 0.34, 0], 0.045, clay('#3b9476')), grow(0.78, R + 0.32, 0.35, 0.1), grow(0.66, R + 0.32, 3.4, 0.1));
  },
  maker: () => {
    const blade = (side) => { const b = mesh(ball(0.36), gloss(side < 0 ? c.aqua : c.lime), [side * 0.4, 0, 0], [side * 0.5, 0, 0]); b.scale.set(1.12, 0.1, 0.42); return b; };
    const propeller = group(blade(-1), blade(1), mesh(ball(0.12), gloss(c.navy))); propeller.position.y = R + 0.3; propeller.rotation.y = 0.35;
    return group(mesh(cylinder(0.17, 0.24, 0.1, 48), gloss('#8fa6dd'), [0, R - 0.02, 0]), rod([0, R, 0], [0, R + 0.24, 0], 0.045, clay(c.navy)), propeller);
  },
  dreamer: () => { const s = star(0.3); s.position.set(0.03, R + 0.58, 0); s.rotation.set(0, 0.2, 0.18); return group(mesh(cylinder(0.17, 0.22, 0.1, 48), gloss(c.lime), [0, R - 0.02, 0]), rod([0, R, 0], [0.02, R + 0.36, 0], 0.04, clay(c.navy)), s); },
};

// The helmet, around (0, 0): a ball with a mirrored window in front of the face.
function helmet(who) {
  const look = looks[who], open = new THREE.SphereGeometry(R, 128, 96, 0, Math.PI * 2, OPENING, Math.PI - OPENING), visor = new THREE.SphereGeometry(R * 0.985, 96, 64, 0, Math.PI * 2, 0, OPENING - 0.02);
  open.rotateX(Math.PI / 2); visor.rotateX(Math.PI / 2);
  const r = R * Math.sin(OPENING), z = R * Math.cos(OPENING), g = group(
    mesh(open, gloss('#fbfdfb')), mesh(visor, new THREE.MeshPhysicalMaterial({ color: '#2b93a6', metalness: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 })),
    mesh(new THREE.TorusGeometry(r + 0.03, 0.125, 32, 160), gloss(look.main), [0, 0, z]), mesh(new THREE.TorusGeometry(r - 0.075, 0.045, 20, 160), gloss(look.trim), [0, 0, z + 0.05]),
    ...[-1, 1].flatMap((side) => [
      mesh(cylinder(0.4, 0.44, 0.24, 72), gloss(look.main), [side * (R + 0.03), 0, 0], [0, 0, -side * Math.PI / 2]),
      mesh(cylinder(0.24, 0.27, 0.12, 64), gloss(look.trim), [side * (R + 0.17), 0, 0], [0, 0, -side * Math.PI / 2]),
    ]), toppers[who]());
  g.scale.set(1.03, 0.97, 1); g.position.set(...HEAD); g.rotation.set(0, -look.wave * 0.1, look.lean * 1.3); return g;
}

/** One of the three, standing and waving. */
export function figure(who) {
  const look = looks[who], main = gloss(look.main), trim = gloss(look.trim), navy = gloss(c.navy), up = look.wave, down = -up;
  const torso = turned([[0, -1.52], [0.4, -1.5], [0.66, -1.3], [0.76, -0.95], [0.72, -0.5], [0.6, -0.2], [0.5, 0.05]], white());
  const panel = group(
    mesh(box(0.74, 0.46, 0.16, 0.075), navy), mesh(box(0.3, 0.2, 0.05, 0.03), lit(c.aqua, c.aqua, 1, 0.35), [-0.15, 0.06, 0.08]),
    ...[[0.13, 0.09, c.lime], [0.26, 0.09, c.mint], [0.13, -0.07, c.periwinkle], [0.26, -0.07, c.aqua]].map(([x, y, colour]) => mesh(ball(0.05), lit(colour, colour, 1, 0.3), [x, y, 0.085])),
    mesh(box(0.3, 0.05, 0.04, 0.02), clay(c.periwinkle), [-0.15, -0.12, 0.08]),
  );
  panel.position.set(0, -0.72, 0.72); panel.rotation.x = -0.1;
  const pack = group(mesh(box(1.62, 1.3, 0.62, 0.26), main, [0, -0.62, -0.78]), ...[-0.86, 0.86].map((x) => mesh(new THREE.CapsuleGeometry(0.2, 0.72, 16, 36), white(), [x, -0.66, -0.72])));
  const suit = group(pack, torso,
    mesh(new THREE.TorusGeometry(0.62, 0.15, 28, 96), main, [0, -0.14, 0], [Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.71, 0.075, 20, 96), main, [0, -1.2, 0], [Math.PI / 2, 0, 0]), mesh(box(0.3, 0.2, 0.12, 0.05), trim, [0, -1.2, 0.73]),
    panel, arm([[up * 0.6, -0.42, 0], [up * 1.22, -0.62, 0.1], [up * 1.6, -0.02, 0.2]], up * -0.2, -up, look), arm([[down * 0.6, -0.42, 0], [down * 0.98, -0.86, 0.08], [down * 1.04, -1.3, 0.2]], Math.PI, down, look),
    leg(-1, look), leg(1, look), helmet(who));
  return group(suit);
}
/** What their passes hang on: a round peg in the wall, in the colours of their suit. It looks straight at you, and its middle is (0, 0). */
export function peg(who) {
  const look = looks[who], round = (points, material, z) => { const m = turned(softened(points, 0.07), material); m.rotation.x = Math.PI / 2; m.position.z = z; return m; };
  return group(
    round([[0, 0], [0.3, 0], [0.3, 0.4], [0, 0.4]], white(), 0),
    round([[0, 0], [0.56, 0], [0.64, 0.1], [0.64, 0.2], [0.5, 0.33], [0, 0.36]], gloss(look.main), 0.36),
    round([[0, 0], [0.3, 0], [0.3, 0.1], [0.2, 0.15], [0, 0.16]], gloss(look.trim), 0.68),
  );
}
/** The clip between a strap and a pass. The strap ends at (0, 0), and the loop at the bottom goes through the hole in the pass. */
export function clip() {
  const steel = new THREE.MeshPhysicalMaterial({ color: '#eef6f9', metalness: 0.62, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });
  const clamp = mesh(new THREE.CapsuleGeometry(0.19, 0.46, 24, 64), steel, [0, -0.17, 0], [0, 0, Math.PI / 2]), stud = mesh(ball(0.12), steel, [0, -1, 0.08]); stud.scale.z = 0.5;
  return group(clamp, mesh(cylinder(0.085, 0.085, 0.2), steel, [0, -0.42, 0]), mesh(new THREE.TorusGeometry(0.17, 0.055, 24, 72), steel, [0, -0.62, 0.02]), mesh(box(0.34, 0.7, 0.09, 0.045), gloss('#f7fcfa'), [0, -1.01, 0]), stud);
}
/** The same, with both feet on y = 0. */
export const standing = (who, size) => { const f = figure(who); f.scale.setScalar(size); f.position.y = FEET * size; return group(f); };
