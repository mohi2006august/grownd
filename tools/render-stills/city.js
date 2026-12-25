// London, grown in a lab: every landmark is also an experiment.
// Each function returns one object standing on y = 0 and facing +z. One unit is about 100 pixels on a laptop.
import { THREE, c, clay, gloss, lit, glass, ball, box, cylinder, at, loft, softened, extrude, pane, windows, gable, testTube, tree, random, mesh, group, rod, tube, turned, leaf } from './kit.js';

const TURN = -0.42; // everything is seen from the same angle, like an architect's drawing
const turned3 = (object, turn = TURN) => { object.rotation.y = turn; return group(object); };
const chalk = () => clay(c.chalk), stone = () => clay(c.stone), teal = () => clay(c.teal, 0.42), navy = () => clay(c.navy, 0.4), peri = () => clay(c.periwinkle, 0.5);

/** The clock tower is a thermometer. */
export function clock() {
  const g = new THREE.Group(), face = 0.5;
  g.add(
    loft([[0, 0], [0.68, 0], [0.68, 0.24], [0.6, 0.34], [0.6, 0.5], [0.52, 0.58], [0, 0.58]], stone()),
    loft([[0, 0.5], [face, 0.5], [face, 3.0], [0, 3.0]], chalk()),
    loft([[0, 2.9], [face, 2.9], [0.66, 3.06], [0.66, 3.16], [0, 3.16]], stone()),
    loft([[0, 3.1], [0.6, 3.1], [0.6, 4.22], [0, 4.22]], chalk()),
    loft([[0, 4.16], [0.6, 4.16], [0.73, 4.3], [0.73, 4.4], [0, 4.4]], teal()),
    loft([[0, 4.36], [0.52, 4.36], [0.52, 4.86], [0, 4.86]], chalk()),
    loft([[0, 4.84], [0.64, 4.84], [0.62, 4.92], [0.42, 5.3], [0.27, 5.62], [0.27, 5.66], [0, 5.66]], teal()),
    loft([[0, 5.6], [0.22, 5.6], [0.22, 5.92], [0, 5.92]], chalk(), { corner: 0.02 }),
    loft([[0, 5.9], [0.3, 5.9], [0.28, 5.96], [0.1, 6.5], [0.012, 7.0], [0, 7.0]], teal(), { corner: 0.02 }),
    mesh(ball(0.075), gloss(c.lime), [0, 7.05, 0]),
  );
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    g.add(mesh(box(0.13, 2.45, 0.13, 0.035), stone(), [x * 0.47, 1.74, z * 0.47]), mesh(box(0.13, 1.06, 0.13, 0.035), stone(), [x * 0.57, 3.68, z * 0.57]));
    g.add(at(loft([[0, 0], [0.085, 0], [0.085, 0.02], [0.006, 0.36], [0, 0.36]], teal(), { corner: 0.01, segments: 40 }), x * 0.6, 4.4, z * 0.6));
  }
  // The scale and its glass tube, on the front.
  const gauge = new THREE.Group();
  const card = new THREE.Shape(); card.absarc(0, 0, 0.235, Math.PI, Math.PI * 2); card.lineTo(0.235, 1.86); card.absarc(0, 1.86, 0.235, 0, Math.PI);
  gauge.add(mesh(extrude(card, 0.03, 0.014), clay('#d3e9ef'), [0, 0.86, 0]));
  gauge.add(mesh(new THREE.CapsuleGeometry(0.056, 1.12, 10, 24), lit(c.lime, c.lime, 1.1, 0.12), [-0.04, 1.5, 0.09]), mesh(ball(0.135), lit(c.lime, c.lime, 1.1, 0.12), [-0.04, 0.9, 0.1]));
  const shell = mesh(new THREE.CapsuleGeometry(0.084, 1.66, 10, 32), glass(), [-0.04, 1.8, 0.09]); shell.renderOrder = 4; const bulb = mesh(ball(0.165), glass(), [-0.04, 0.9, 0.1]); bulb.renderOrder = 4; gauge.add(shell, bulb);
  for (let i = 0; i <= 12; i++) gauge.add(mesh(box(i % 3 ? 0.055 : 0.095, 0.02, 0.02, 0.006), navy(), [0.115 + (i % 3 ? -0.02 : 0), 1.2 + i * 0.115, 0.05]));
  g.add(at(gauge, 0, 0, face));
  // Tall windows down the side.
  const side = windows({ columns: 2, rows: 4, w: 0.15, h: 0.4, dx: 0.32, dy: 0.58, y: 0.74, seed: 4 }); side.position.x = face; side.rotation.y = Math.PI / 2; g.add(side);
  // Clock faces on the two sides we can see. The hands are added on the page, so they can turn.
  for (const [x, z, a] of [[0, 0.6, 0], [0.6, 0, Math.PI / 2]]) {
    const dial = group(
      mesh(cylinder(0.44, 0.44, 0.05, 64), lit('#fbfdf4', '#f3f9cf', 1.05), [0, 0, 0.02], [Math.PI / 2, 0, 0]),
      mesh(new THREE.TorusGeometry(0.44, 0.045, 16, 72), teal(), [0, 0, 0.04]),
    );
    for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6; dial.add(mesh(box(0.026, i % 3 ? 0.06 : 0.1, 0.02, 0.008), navy(), [Math.sin(t) * 0.345, Math.cos(t) * 0.345, 0.05], [0, 0, -t])); }
    dial.position.set(x, 3.66, z); dial.rotation.y = a; g.add(dial);
    const louvres = windows({ columns: 3, rows: 1, w: 0.17, h: 0.3, dx: 0.27, dy: 1, seed: a ? 8 : 2 }); louvres.position.set(x ? 0.52 : 0, 4.44, z ? 0.52 : 0); louvres.rotation.y = a; g.add(louvres);
  }
  const out = turned3(g); out.userData.marks = {};
  for (const [name, x, z, a] of [['front', 0, 0.68, 0], ['side', 0.68, 0, Math.PI / 2]]) {
    const p = (u, v) => new THREE.Vector3(x + Math.cos(a) * u, 3.66 + v, z - Math.sin(a) * u).applyAxisAngle(new THREE.Vector3(0, 1, 0), TURN);
    Object.assign(out.userData.marks, { [`${name}`]: p(0, 0), [`${name}X`]: p(1, 0), [`${name}Y`]: p(0, 1) });
  }
  return out;
}

/** The big wheel, in parts: a ring that spins, pods that stay level, and the legs that hold it. Seen square on. */
export const WHEEL = 1.62;
export function wheelRing() {
  const g = new THREE.Group(), n = 28, white = chalk();
  g.add(mesh(new THREE.TorusGeometry(WHEEL, 0.04, 14, 160), white), mesh(new THREE.TorusGeometry(WHEEL - 0.17, 0.024, 12, 160), lit(c.aqua, '#5fd9d4', 0.75)));
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, b = ((i + 1) / (n * 2)) * Math.PI * 2, r = (k) => (k % 2 ? WHEEL : WHEEL - 0.17);
    g.add(rod([Math.cos(a) * r(i), Math.sin(a) * r(i), 0], [Math.cos(b) * r(i + 1), Math.sin(b) * r(i + 1), 0], 0.012, white));
  }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = a + 0.5; g.add(rod([Math.cos(b) * 0.13, Math.sin(b) * 0.13, 0], [Math.cos(a) * (WHEEL - 0.17), Math.sin(a) * (WHEEL - 0.17), 0], 0.0075, clay('#9fc4cf'))); }
  g.add(mesh(cylinder(0.2, 0.2, 0.2), teal(), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(cylinder(0.12, 0.12, 0.3), chalk(), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(ball(0.085), lit(c.lime, c.lime, 1.3), [0, 0, 0.15]));
  for (let i = 0; i < n * 2; i++) { const a = ((i + 0.5) / (n * 2)) * Math.PI * 2; g.add(mesh(ball(0.03, 20), lit(c.chalk, i % 2 ? '#8ff0e6' : c.glow, 2.4), [Math.cos(a) * WHEEL, Math.sin(a) * WHEEL, 0.045])); } // lamps round the rim
  return g;
}
export function wheelPod(color) {
  const r = 0.19, g = new THREE.Group(), half = new THREE.SphereGeometry(r * 0.88, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  g.add(mesh(half, lit(color, color, 0.75)), mesh(cylinder(r * 0.87, r * 0.87, 0.006), clay(new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.5).getStyle())));
  const shell = mesh(ball(r), glass('#eefafa', 0.16)); shell.renderOrder = 4; g.add(shell, mesh(new THREE.TorusGeometry(r, 0.014, 10, 48), chalk(), [0, 0, 0], [Math.PI / 2, 0, 0]));
  return g;
}
export function wheelLegs() {
  const g = new THREE.Group(), drop = 2.32, white = chalk();
  for (const s of [-1, 1]) {
    g.add(rod([0, 0, 0], [s * 0.98, -drop, 0], 0.062, white), rod([s * 0.42, -1, 0], [0, -1.5, 0], 0.022, white), rod([s * 0.63, -1.5, 0], [0, -1.5, 0], 0.026, white));
    g.add(mesh(ball(0.1), teal(), [s * 0.97, -drop + 0.04, 0]));
  }
  g.add(mesh(cylinder(0.13, 0.13, 0.24), white, [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.add(at(loft([[0, 0], [1.42, 0], [1.42, 0.12], [1.34, 0.2], [0, 0.2]], stone(), { square: 10, depth: 0.3 }), 0, -drop - 0.14), at(loft([[0, 0], [1.1, 0], [1.1, 0.12], [0, 0.12]], chalk(), { square: 10, depth: 0.26 }), 0, -drop));
  return g;
}

// Glass diamonds in a white net, wound round the tower in spirals.
function lattice() {
  const make = () => { const k = document.createElement('canvas'); k.width = 2048; k.height = 2048; return [k, k.getContext('2d')]; };
  const [color, a] = make(), [glow, b] = make(), [bump, h] = make(), K = 16, rows = 26, W = 2048 / K, H = 2048 / rows, next = random(11);
  b.fillStyle = '#000'; b.fillRect(0, 0, 2048, 2048); h.fillStyle = '#000'; h.fillRect(0, 0, 2048, 2048);
  for (let j = -1; j <= rows + 1; j++) for (let i = -1; i <= K; i++) {
    const x = (i + (((j % 2) + 2) % 2) / 2) * W, y = 2048 - j * H, spiral = ((((2 * ((i + K) % K) + (((j % 2) + 2) % 2) - j) / 2) % 4) + 4) % 4;
    const diamond = (g) => { g.beginPath(); g.moveTo(x, y - H); g.lineTo(x + W / 2, y); g.lineTo(x, y + H); g.lineTo(x - W / 2, y); g.closePath(); };
    const shade = [c.deep, '#6fcfd0', '#a9e3e3', '#2fa29c'][Math.floor(spiral)];
    diamond(a); a.fillStyle = shade; a.fill(); a.strokeStyle = '#fbfdfc'; a.lineWidth = 17; a.stroke();
    const n = next(); diamond(b); b.fillStyle = n < 0.34 ? '#eef8b0' : n < 0.5 ? '#5fc9c6' : '#04161f'; b.fill(); b.strokeStyle = '#0a2a34'; b.lineWidth = 17; b.stroke();
    diamond(h); h.strokeStyle = '#fff'; h.lineWidth = 15; h.stroke();
  }
  const texture = (k, srgb) => { const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshPhysicalMaterial({ map: texture(color, true), emissiveMap: texture(glow, true), bumpMap: texture(bump), bumpScale: 1.6, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08 });
  m.userData.night = { color: '#ffffff', power: 1.25, day: 0 }; return m;
}
/** The tall glass "gherkin" is a rocket. */
export function rocketTower() {
  const outline = [[0.6, 0], [0.66, 0.32], [0.78, 1.0], [0.82, 1.62], [0.77, 2.3], [0.62, 2.92], [0.42, 3.36]], ship = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(outline.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'), points = curve.getSpacedPoints(80).map((p) => new THREE.Vector2(p.x, p.y));
  ship.add(mesh(new THREE.LatheGeometry(points, 96), lattice()));
  ship.add(turned([[0.425, 3.34], [0.3, 3.6], [0.14, 3.82], [0, 3.9]], gloss(c.lime)), mesh(new THREE.TorusGeometry(0.425, 0.04, 14, 72), chalk(), [0, 3.35, 0], [Math.PI / 2, 0, 0]));
  ship.add(mesh(new THREE.TorusGeometry(0.61, 0.055, 14, 72), chalk(), [0, 0.03, 0], [Math.PI / 2, 0, 0]), mesh(cylinder(0.36, 0.5, 0.26), navy(), [0, -0.12, 0]));
  // A big round window, so it reads as a rocket at a glance.
  const port = group(mesh(new THREE.TorusGeometry(0.24, 0.07, 20, 64), chalk()), mesh(ball(0.23), lit('#9fe6ee', '#dff7b4', 1.3)));
  port.children[1].scale.z = 0.35; port.position.set(-0.12, 2.26, 0.775); port.rotation.set(-0.16, -0.15, 0); ship.add(port);
  const fin = new THREE.Shape(); fin.moveTo(0, 0.95); fin.bezierCurveTo(0.42, 0.75, 0.66, 0.2, 0.62, -0.5); fin.bezierCurveTo(0.46, -0.16, 0.24, -0.04, 0, -0.02); fin.closePath();
  const blade = extrude(fin, 0.07, 0.035, 40); blade.translate(0.6, 0.18, -0.035);
  for (const a of [0.35, 0.35 + (Math.PI * 2) / 3, 0.35 + (Math.PI * 4) / 3]) ship.add(mesh(blade, clay(c.periwinkle, 0.35), [0, 0, 0], [0, a, 0]));
  ship.position.y = 0.42; const out = group(ship); out.userData.marks = { window: new THREE.Vector3(-0.12, 2.68, 0.86) }; return out;
}

/** The glass "shard" is a growing crystal. */
function crystal(h, r, sides, seed, tip = [0, 0]) {
  const next = random(seed * 131), ring = (y, size) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2 + 0.3; return [Math.cos(a) * r * size * (0.86 + widths[i]), y, Math.sin(a) * r * size * (0.86 + widths[i])]; });
  const widths = Array.from({ length: sides }, () => next() * 0.3), shoulder = Array.from({ length: sides }, () => (next() - 0.5) * 0.16 * h);
  const rings = [ring(0, 0.92), ring(h * 0.1, 1), ring(h * 0.7, 0.56).map((p, i) => [p[0], p[1] + shoulder[i], p[2]])], apex = [tip[0], h, tip[1]], tri = [], low = new THREE.Color('#2fa9b4'), high = new THREE.Color('#b4c3f3'), tint = [];
  const push = (...pts) => pts.forEach((p) => { tri.push(...p); const k = low.clone().lerp(high, Math.min((p[1] / h) * 1.15, 1)); tint.push(k.r, k.g, k.b); });
  for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides, [p, q, s, t] = [rings[j][i], rings[j][n], rings[j + 1][i], rings[j + 1][n]]; push(p, s, q); push(q, s, t); }
  for (let i = 0; i < sides; i++) push(rings[2][i], apex, rings[2][(i + 1) % sides]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.computeVertexNormals();
  const skin = (side, opacity, extra) => { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity, side, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, depthWrite: false, ...extra }); m.userData.night = { color: '#6fd6e0', power: 0.34 }; return m; };
  const back = mesh(g, skin(THREE.BackSide, 0.85)), front = mesh(g, skin(THREE.FrontSide, 0.46)); back.renderOrder = 1; front.renderOrder = 3; front.castShadow = true;
  const core = mesh(g, lit('#8fd9e2', '#bff3ee', 0.75)); core.scale.set(0.42, 0.9, 0.42); core.castShadow = false;
  const out = group(back, core, front), edge = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }); edge.userData.night = { color: '#bfe9f0', power: 0.5 };
  const line = (p, q, w = 0.0085) => { const e = rod(p, q, w, edge); e.renderOrder = 4; e.castShadow = false; out.add(e); };
  for (let i = 0; i < sides; i++) { const n = (i + 1) % sides; line(rings[0][i], rings[1][i]); line(rings[1][i], rings[2][i]); line(rings[2][i], apex); line(rings[1][i], rings[1][n]); line(rings[2][i], rings[2][n]); }
  return out;
}
export function shard() {
  const g = new THREE.Group(), lean = (o, x, z, tiltX, tiltZ) => { o.position.set(x, 0, z); o.rotation.set(tiltX, 0, tiltZ); return o; };
  g.add(lean(crystal(4.5, 0.62, 6, 3, [0.08, 0.05]), 0, 0, 0, 0), lean(crystal(3.0, 0.4, 6, 8, [0.03, 0]), 0.62, 0.12, 0.05, -0.15), lean(crystal(2.2, 0.36, 5, 5, [0, 0.02]), -0.62, 0.2, 0.08, 0.17),
    lean(crystal(1.45, 0.28, 6, 12, [0, 0]), 0.98, 0.42, 0.14, -0.34), lean(crystal(1.15, 0.26, 5, 9, [0, 0]), -0.98, 0.48, 0.16, 0.36), lean(crystal(0.8, 0.2, 6, 4, [0, 0]), 0.3, 0.72, 0.3, -0.08));
  g.add(at(loft([[0, 0], [1.25, 0], [1.2, 0.1], [0.9, 0.2], [0, 0.22]], stone(), { square: 0, depth: 0.72, corner: 0.05 }), 0, -0.05, 0.15));
  return turned3(g, -0.2);
}

/** The power station: its four chimneys are test tubes. */
export function powerStation() {
  const g = new THREE.Group(), W = 3.1, D = 1.3;
  g.add(mesh(box(W + 0.2, 0.2, D + 0.3, 0.05), stone(), [0, 0.1, 0]), mesh(box(W, 1.2, D, 0.05), chalk(), [0, 0.76, 0]), mesh(box(W * 0.62, 0.46, D * 0.72, 0.05), chalk(), [0, 1.5, 0]), mesh(box(W * 0.66, 0.08, D * 0.78, 0.03), teal(), [0, 1.74, 0]));
  for (let i = 0; i < 13; i++) g.add(mesh(box(0.05, 0.98, 0.05, 0.015), stone(), [-0.9 + i * 0.15, 0.8, D / 2 + 0.01]));
  g.add(windows({ columns: 5, rows: 1, w: 0.19, h: 0.66, dx: 0.3, dy: 1, y: 0.42, z: D / 2 + 0.03, bars: 3, seed: 2 }));
  g.add(windows({ columns: 6, rows: 1, w: 0.13, h: 0.18, dx: 0.27, dy: 1, y: 1.42, z: D * 0.36 + 0.01, seed: 9 }));
  const tubes = [[-1, 1, c.teal, 0.62], [1, 1, c.lime, 0.44], [-1, -1, c.periwinkle, 0.52], [1, -1, c.aqua, 0.72]], x = W / 2 - 0.26, z = D / 2 - 0.2;
  tubes.forEach(([sx, sz, color, fill], i) => {
    const px = sx * x, pz = sz * z;
    g.add(at(loft([[0, 0], [0.39, 0], [0.39, 1.62], [0.32, 1.7], [0.32, 1.86], [0.26, 1.92], [0, 1.92]], chalk()), px, 0.1, pz));
    g.add(at(loft([[0, 0], [0.42, 0], [0.42, 0.07], [0, 0.07]], teal(), { corner: 0.02 }), px, 1.68, pz));
    g.add(at(windows({ columns: 1, rows: 2, w: 0.16, h: 0.42, dx: 1, dy: 0.62, seed: i + 3 }), px, 0.42, pz + 0.39));
    if (sx > 0) { const s = windows({ columns: 1, rows: 2, w: 0.16, h: 0.42, dx: 1, dy: 0.62, seed: i + 6 }); s.position.set(px + 0.39, 0.42, pz); s.rotation.y = Math.PI / 2; g.add(s); }
    g.add(at(testTube(0.225, 1.85, color, fill, { seed: i * 17 + 5, bubbles: 7 }), px, 1.86, pz));
  });
  const out = turned3(g, -0.34); out.userData.marks = Object.fromEntries(tubes.map(([sx, sz], i) => [`tube${i}`, new THREE.Vector3(sx * x, 3.72, sz * z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.34)]));
  return out;
}

/** The dome is an observatory. */
export function observatory() {
  const g = new THREE.Group();
  g.add(mesh(box(2.7, 0.16, 1.7, 0.04), stone(), [0, 0.08, 0]), mesh(box(2.4, 0.86, 1.3, 0.05), chalk(), [0, 0.58, 0]), mesh(box(2.54, 0.11, 1.44, 0.04), stone(), [0, 1.05, 0]));
  g.add(windows({ columns: 1, rows: 1, w: 0.2, h: 0.46, dx: 1, dy: 1, x: -0.92, y: 0.36, z: 0.65, seed: 1 }), windows({ columns: 1, rows: 1, w: 0.2, h: 0.46, dx: 1, dy: 1, x: 0.92, y: 0.36, z: 0.65, seed: 1 }));
  const side = windows({ columns: 3, rows: 1, w: 0.2, h: 0.46, dx: 0.38, dy: 1, seed: 3 }); side.position.set(1.2, 0.36, 0); side.rotation.y = Math.PI / 2; g.add(side);
  for (let i = 0; i < 6; i++) g.add(at(loft([[0, 0], [0.075, 0], [0.075, 0.05], [0.055, 0.08], [0.048, 0.7], [0.075, 0.74], [0.075, 0.8], [0, 0.8]], chalk(), { square: 0, corner: 0.012, segments: 32 }), -0.6 + i * 0.24, 0.16, 0.92));
  g.add(mesh(box(1.42, 0.1, 0.42, 0.03), stone(), [0, 1.0, 0.82])); const top = gable(0.4, 0.34, 1.46, chalk()); top.rotation.y = Math.PI / 2; g.add(at(top, 0, 1.05, 0.82, Math.PI / 2));
  g.add(at(pane(0.3, 0.6, { glow: c.glow }), 0, 0.17, 0.66));
  g.add(at(loft([[0, 0], [0.86, 0], [0.86, 0.12], [0.76, 0.16], [0.76, 0.62], [0.88, 0.68], [0.88, 0.76], [0, 0.76]], chalk(), { square: 0 }), 0, 1.1, -0.05));
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.add(at(mesh(cylinder(0.034, 0.034, 0.46, 20), stone()), Math.cos(a) * 0.82, 1.49, Math.sin(a) * 0.82 - 0.05)); if (i % 2) { const w = pane(0.09, 0.24, { border: 0.016, glow: i % 4 === 1 ? c.glow : '#8fe0dc' }); w.position.set(Math.sin(a) * 0.76, 1.36, Math.cos(a) * 0.76 - 0.05); w.rotation.y = a; g.add(w); } }
  const dome = new THREE.Group(), shell = mesh(new THREE.SphereGeometry(0.82, 72, 40, 0, Math.PI * 2, 0, Math.PI / 2), clay(c.teal, 0.36)); dome.add(shell);
  for (let i = 0; i < 14; i++) { const rib = mesh(new THREE.TorusGeometry(0.822, 0.014, 8, 48, Math.PI / 2), clay('#4fb0a8', 0.4)); rib.rotation.y = (i / 14) * Math.PI * 2; dome.add(rib); }
  const aim = 1.05, open = 0.44, slot = mesh(new THREE.SphereGeometry(0.834, 24, 40, Math.PI / 2 + aim - open / 2, open, 0.05, 1.36), lit('#12394a', '#c9f0c0', 0.8)); dome.add(slot);
  for (const s of [-1, 1]) { const rail = mesh(new THREE.TorusGeometry(0.85, 0.028, 10, 60, 1.4), chalk()); rail.rotation.z = 0.1; const holder = group(rail); holder.rotation.y = aim + (s * open) / 2 - Math.PI / 2; dome.add(holder); }
  const scope = group(mesh(cylinder(0.13, 0.12, 0.9), chalk(), [0, 0.35, 0]), mesh(cylinder(0.165, 0.165, 0.5), chalk(), [0, 0.98, 0]), mesh(cylinder(0.175, 0.175, 0.07), clay(c.periwinkle, 0.4), [0, 0.78, 0]), mesh(cylinder(0.19, 0.19, 0.12), navy(), [0, 1.22, 0]), mesh(cylinder(0.165, 0.165, 0.02), lit(c.aqua, '#c8f7f2', 1.2), [0, 1.285, 0]));
  const look = new THREE.Vector3(Math.sin(aim) * 0.74, 0.68, Math.cos(aim) * 0.74).normalize(); scope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), look); scope.position.copy(look).multiplyScalar(0.3); dome.add(scope);
  dome.add(mesh(ball(0.07), gloss(c.lime), [0, 0.88, 0])); g.add(at(dome, 0, 1.86, -0.05));
  return turned3(g);
}

/** The river bridge: its walkway is a strand of DNA. */
export function bridge() {
  const g = new THREE.Group(), X = 1.42, steel = clay('#8fc7dd', 0.45), white = chalk();
  for (const s of [-1, 1]) {
    const t = new THREE.Group();
    t.add(loft([[0, -0.9], [0.62, -0.9], [0.62, 0.3], [0.5, 0.42], [0, 0.42]], stone(), { depth: 0.86 }));
    t.add(loft([[0, 0.4], [0.42, 0.4], [0.42, 2.06], [0, 2.06]], white, { depth: 0.86 }), at(loft([[0, 0], [0.47, 0], [0.47, 0.09], [0, 0.09]], teal(), { corner: 0.02, depth: 0.88 }), 0, 1.96));
    t.add(at(loft([[0, 0], [0.4, 0], [0.38, 0.05], [0.09, 0.82], [0.02, 0.96], [0, 0.96]], teal(), { corner: 0.02, depth: 0.86 }), 0, 2.05), mesh(ball(0.05), gloss(c.lime), [0, 3.05, 0]));
    for (const x of [-1, 1]) for (const z of [-1, 1]) t.add(at(loft([[0, 0], [0.105, 0], [0.105, 1.86], [0.135, 1.9], [0.135, 1.96], [0.1, 2.0], [0.012, 2.46], [0, 2.46]], white, { square: 0, corner: 0.015, segments: 36 }), x * 0.41, 0.4, z * 0.35), at(loft([[0, 0], [0.122, 0], [0.01, 0.5], [0, 0.5]], teal(), { square: 0, corner: 0.01, segments: 36 }), x * 0.41, 2.39, z * 0.35));
    t.add(at(pane(0.26, 0.62, { bars: 2, glow: c.glow }), 0, 1.16, 0.362), at(windows({ columns: 3, rows: 1, w: 0.09, h: 0.2, dx: 0.17, dy: 1, seed: s + 5, border: 0.018 }), 0, 0.82, 0.362));
    t.position.x = s * X; g.add(t);
    // Towers at the banks, and the chains between.
    const end = new THREE.Group(); end.add(loft([[0, -0.9], [0.3, -0.9], [0.3, 0.42], [0.2, 0.46], [0.2, 1.06], [0.25, 1.1], [0.25, 1.16], [0, 1.16]], white, { corner: 0.02, segments: 56 }), at(loft([[0, 0], [0.22, 0], [0.012, 0.42], [0, 0.42]], teal(), { corner: 0.012, segments: 56 }), 0, 1.15), at(pane(0.12, 0.26, { border: 0.018 }), 0, 0.66, 0.2)); end.position.x = s * 3.3; g.add(end);
    for (const z of [0.27, -0.27]) {
      const at1 = (u) => [s * (X + 0.42 + u * (3.3 - X - 0.6)), 1.72 - 1.02 * (1 - (1 - u) ** 2) + 0.12 * u ** 4, z];
      g.add(tube(Array.from({ length: 9 }, (_, i) => at1(i / 8)), 0.035, steel, 60));
      for (let i = 1; i < 9; i++) { const p = at1(i / 9.4); g.add(rod(p, [p[0], 0.6, z], 0.011, steel)); }
    }
  }
  // Road, with a slim railing.
  g.add(mesh(box(7.6, 0.13, 0.66, 0.03), white, [0, 0.52, 0]), mesh(box(7.6, 0.05, 0.7, 0.02), teal(), [0, 0.45, 0]));
  for (const z of [0.31, -0.31]) { g.add(mesh(box(7.5, 0.025, 0.025, 0.01), steel, [0, 0.74, z])); for (let i = 0; i <= 74; i++) g.add(mesh(box(0.014, 0.16, 0.014, 0.004), steel, [-3.7 + i * 0.1, 0.66, z])); }
  // The strand of DNA between the towers.
  const strand = (phase, color) => tube(Array.from({ length: 49 }, (_, i) => { const u = i / 48, a = u * Math.PI * 5 + phase; return [-X + 0.36 + u * (X * 2 - 0.72), 1.66 + Math.sin(a) * 0.17, Math.cos(a) * 0.17]; }), 0.034, clay(color, 0.4), 260);
  g.add(strand(0, c.periwinkle), strand(Math.PI, c.teal));
  for (let i = 1; i < 20; i++) {
    const u = i / 20, a = u * Math.PI * 5, x = -X + 0.36 + u * (X * 2 - 0.72), p = [x, 1.66 + Math.sin(a) * 0.17, Math.cos(a) * 0.17], q = [x, 1.66 - Math.sin(a) * 0.17, -Math.cos(a) * 0.17], m = [x, 1.66, 0];
    const [k, n] = i % 2 ? [c.lime, c.aqua] : [c.chalk, c.mint]; g.add(rod(p, m, 0.017, lit(k, k, 0.5)), rod(m, q, 0.017, lit(n, n, 0.5)));
  }
  return turned3(g, -0.17);
}

export function school() {
  const g = new THREE.Group(), roof = clay('#2f8f8a', 0.55);
  g.add(mesh(box(3.3, 0.12, 1.5, 0.03), stone(), [0, 0.06, 0]));
  for (const s of [-1, 1]) {
    g.add(mesh(box(1.05, 0.92, 1.05, 0.04), chalk(), [s * 1.05, 0.56, 0]), at(gable(1.16, 0.52, 1.24, roof), s * 1.05, 1.0, 0));
    g.add(at(windows({ columns: 3, rows: 1, w: 0.2, h: 0.5, dx: 0.3, dy: 1, bars: 2, seed: s + 4 }), s * 1.05, 0.34, 0.53));
  }
  const side = windows({ columns: 2, rows: 1, w: 0.2, h: 0.5, dx: 0.36, dy: 1, bars: 2, seed: 7 }); side.position.set(1.58, 0.34, 0); side.rotation.y = Math.PI / 2; g.add(side);
  g.add(mesh(box(1.12, 1.3, 1.3, 0.04), chalk(), [0, 0.75, 0.04])); const front = gable(1.42, 0.56, 1.3, roof); front.rotation.y = Math.PI / 2; g.add(at(front, 0, 1.38, 0.04, Math.PI / 2));
  const wedge = new THREE.Shape(); wedge.moveTo(-0.55, 0); wedge.lineTo(0.55, 0); wedge.lineTo(0, 0.48); wedge.closePath(); g.add(mesh(extrude(wedge, 0.03, 0.01), chalk(), [0, 1.4, 0.75]));
  g.add(at(pane(0.34, 0.6, { color: c.teal, glow: c.glow, power: 0.5 }), 0, 0.12, 0.7), at(windows({ columns: 3, rows: 1, w: 0.17, h: 0.34, dx: 0.28, dy: 1, seed: 1 }), 0, 0.92, 0.7));
  g.add(mesh(new THREE.TorusGeometry(0.12, 0.024, 12, 40), teal(), [0, 1.57, 0.8]), mesh(cylinder(0.11, 0.11, 0.02), lit('#ffffff', c.glow, 1), [0, 1.57, 0.79], [Math.PI / 2, 0, 0]));
  g.add(mesh(box(0.62, 0.06, 0.3, 0.02), stone(), [0, 0.03, 0.95]));
  // Bell tower
  g.add(at(loft([[0, 0], [0.22, 0], [0.22, 0.22], [0, 0.22]], chalk(), { corner: 0.02 }), 0, 1.86, -0.1)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(box(0.05, 0.32, 0.05, 0.012), chalk(), [x * 0.17, 2.22, -0.1 + z * 0.17]));
  g.add(turned([[0.12, 0], [0.08, 0.1], [0.05, 0.19], [0, 0.2]], lit(c.lime, c.lime, 0.8, 0.25)).translateY(2.12).translateZ(-0.1), at(loft([[0, 0], [0.27, 0], [0.26, 0.04], [0.02, 0.44], [0, 0.44]], roof, { corner: 0.015 }), 0, 2.36, -0.1));
  // Flag
  const wave = new THREE.PlaneGeometry(0.52, 0.3, 30, 8), p = wave.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.26) * 10) * 0.045); wave.computeVertexNormals();
  g.add(rod([1.05, 1.3, -0.1], [1.05, 2.5, -0.1], 0.016, chalk()), mesh(wave, new THREE.MeshPhysicalMaterial({ color: c.periwinkle, side: THREE.DoubleSide, roughness: 0.6 }), [1.32, 2.33, -0.1]), mesh(ball(0.035), gloss(c.lime), [1.05, 2.52, -0.1]));
  return turned3(g, -0.36);
}

export function bus() {
  const g = new THREE.Group(), body = clay(c.teal, 0.36), pane = lit('#bfe6ee', c.glow, 1.1), white = chalk();
  g.add(mesh(box(1.34, 0.9, 0.44, 0.1), body, [0, 0.57, 0]), mesh(box(1.26, 0.05, 0.36, 0.025), white, [0, 1.02, 0]), mesh(box(1.345, 0.05, 0.445, 0.02), white, [0, 0.61, 0]));
  for (let i = 0; i < 6; i++) g.add(mesh(box(0.17, 0.19, 0.45, 0.03), pane, [-0.5 + i * 0.2, 0.79, 0]));
  for (let i = 0; i < 4; i++) g.add(mesh(box(0.17, 0.2, 0.45, 0.03), pane, [-0.3 + i * 0.2, 0.43, 0]));
  g.add(mesh(box(0.14, 0.36, 0.45, 0.03), lit('#8fd3d8', c.glow, 0.6), [-0.52, 0.36, 0]), mesh(box(1.35, 0.2, 0.34, 0.04), pane, [0, 0.79, 0]), mesh(box(1.35, 0.22, 0.34, 0.04), pane, [0, 0.42, 0]), mesh(box(1.355, 0.07, 0.24, 0.02), lit(c.lime, c.lime, 0.9), [0, 0.63, 0]));
  for (const z of [0.14, -0.14]) g.add(mesh(cylinder(0.032, 0.032, 0.02, 24), lit('#ffffff', '#f6fbd0', 2), [0.675, 0.22, z], [0, 0, Math.PI / 2]));
  for (const x of [-0.4, 0.42]) for (const z of [0.18, -0.18]) g.add(mesh(cylinder(0.125, 0.125, 0.1, 40), navy(), [x, 0.125, z], [Math.PI / 2, 0, 0]), mesh(cylinder(0.055, 0.055, 0.11, 30), white, [x, 0.125, z], [Math.PI / 2, 0, 0]));
  return turned3(g, -0.17);
}

export function boat() {
  const paper = (pts, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return mesh(g, new THREE.MeshPhysicalMaterial({ color, side: THREE.DoubleSide, roughness: 0.7, emissive: color, emissiveIntensity: 0.14 })); };
  const L = [-0.62, 0.3, 0], R = [0.62, 0.3, 0], F = [0, 0, 0.17], B = [0, 0, -0.17], T = [0, 0.62, 0], l = [-0.34, 0.02, 0], r = [0.34, 0.02, 0], f = [0, 0.26, 0.24], b = [0, 0.26, -0.24];
  return turned3(group(paper([L, l, f, l, r, f, r, R, f], '#ffffff'), paper([L, b, l, l, b, r, r, b, R], '#e3f1f5'), paper([[-0.27, 0.2, 0], [0.27, 0.2, 0], T], c.mint), paper([f, [0.27, 0.2, 0], T], '#d3f0e4')), -0.3);
}

/** A hot-air balloon whose basket is a beaker. */
// The balloon's cloth. After dark the burner lights it from below, like a lantern.
function silk(color, glow, power) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.5 }), canvas = Object.assign(document.createElement('canvas'), { width: 4, height: 256 }), g = canvas.getContext('2d'), fade = g.createLinearGradient(0, 256, 0, 0);
  fade.addColorStop(0, '#ffffff'); fade.addColorStop(0.42, '#d2d2d2'); fade.addColorStop(1, '#4a4a4a'); g.fillStyle = fade; g.fillRect(0, 0, 4, 256);
  m.emissiveMap = new THREE.CanvasTexture(canvas); m.userData.night = { color: glow, power }; return m;
}
export function balloon() {
  const cloth = [[c.chalk, c.glow, 0.95], [c.teal, '#1fb5ac', 0.9], [c.chalk, c.glow, 0.95], [c.periwinkle, '#94a6ff', 0.95]].map((x) => silk(...x));
  const g = new THREE.Group(), outline = [[0.09, -0.92], [0.2, -0.72], [0.56, -0.24], [0.72, 0.2], [0.6, 0.62], [0.3, 0.86], [0, 0.93]], stripes = 16;
  const curve = new THREE.CatmullRomCurve3(outline.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'), points = curve.getSpacedPoints(60).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y));
  for (let i = 0; i < stripes; i++) g.add(mesh(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(p.x * (1 + 0.0), p.y)), 8, (i / stripes) * Math.PI * 2, (Math.PI * 2) / stripes), cloth[i % 4]));
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.024, 12, 40), chalk(), [0, -0.92, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; g.add(rod([Math.cos(a) * 0.1, -0.93, Math.sin(a) * 0.1], [Math.cos(a) * 0.13, -1.26, Math.sin(a) * 0.13], 0.006, navy())); }
  const beaker = mesh(cylinder(0.15, 0.13, 0.24, 48), glass('#dff5f6', 0.2)); beaker.position.y = -1.37; beaker.renderOrder = 4; g.add(beaker, mesh(cylinder(0.128, 0.115, 0.13, 40), lit(c.lime, c.lime, 0.8), [0, -1.415, 0]));
  return group(g);
}

export function cloud(seed = 1) {
  const next = random(seed * 77), g = new THREE.Group(), white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.95, emissive: '#f4fafc', emissiveIntensity: 0.42 }), n = 7;
  for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5, r = 0.34 * (1 - Math.abs(u) * 1.15) + 0.13 + next() * 0.1; g.add(mesh(ball(r), white, [u * 1.9, r * 0.42 + next() * 0.06, (next() - 0.5) * 0.3])); }
  for (let i = 0; i < 9; i++) { const u = next() - 0.5, r = 0.14 + next() * 0.12; g.add(mesh(ball(r), white, [u * 1.7, 0.1 + (1 - Math.abs(u) * 1.7) * 0.42 * next() + r * 0.3, 0.16 + next() * 0.16])); }
  g.scale.set(1, 0.82, 0.8); return g;
}

export function moon() {
  const next = random(23), g = new THREE.SphereGeometry(1, 260, 180), p = g.attributes.position, v = new THREE.Vector3();
  const dents = Array.from({ length: 24 }, () => { const a = (0.14 + next() * 0.72) * Math.PI, e = (next() - 0.5) * 1.5, r = 0.07 + next() ** 2 * 0.24; return [new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - e * e), e, Math.sin(a) * Math.sqrt(1 - e * e)), r]; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let h = 0;
    for (const [d, r] of dents) { const t = v.angleTo(d) / r; if (t < 1.5) h += t < 1 ? (t * t - 1) * r * 0.26 + r * 0.05 : r * 0.05 * (1 - (t - 1) * 2); }
    v.multiplyScalar(1 + h); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); const skin = new THREE.MeshPhysicalMaterial({ color: '#e9eeff', roughness: 0.95 });
  return group(mesh(g, skin));
}

export function puff(seed = 1) {
  const next = random(seed * 53), g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 1, emissive: '#eef7fb', emissiveIntensity: 0.32 });
  for (let i = 0; i < 11; i++) { const a = next() * Math.PI * 2, r = 0.2 + next() * 0.24; g.add(mesh(ball(r), m, [Math.cos(a) * 0.42 * next(), Math.sin(a) * 0.34 * next(), (next() - 0.5) * 0.5])); } return g;
}
export function flame() {
  const layer = (s, color, power) => { const m = lit(color, color, power, power * 0.8); const t = turned([[0, -1.35], [0.09, -0.95], [0.25, -0.4], [0.3, -0.05], [0.2, 0.12], [0, 0.16]], m); t.scale.setScalar(s); t.castShadow = false; return t; };
  const outer = layer(1, '#79D8DB', 0.6), mid = layer(0.72, '#d9f3a0', 0.9), core = layer(0.44, '#ffffff', 1.2); mid.position.z = 0.16; core.position.z = 0.3; return group(outer, mid, core);
}

// Floating liquid, painted by shader code that sets the colour from p, a direction from its middle.
function liquid(geometry, uniforms, paint) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.onBeforeCompile = (shader) => {
    for (const [name, value] of Object.entries(uniforms)) shader.uniforms[name] = { value };
    shader.vertexShader = 'varying vec3 vP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    shader.fragmentShader = 'varying vec3 vP; uniform vec3 uA, uB, uNew; uniform float uT;\n' + shader.fragmentShader.replace('#include <color_fragment>', `vec3 p = normalize(vP); ${paint}`);
  };
  m.customProgramCacheKey = () => paint; // otherwise every drop would reuse the first one's colours
  return mesh(geometry, m);
}
const TEAL = new THREE.Color('#19a19b'), LIME = new THREE.Color('#cdea72'), DROP = 0.49, BALL = 0.62;
export const drop = (color) => group(liquid(ball(DROP, 128), { uA: color === 'teal' ? TEAL : LIME, uB: LIME, uNew: LIME, uT: 0 }, 'diffuseColor.rgb = uA;'));

// Two round drops, `apart` from their middle, flowing into one another where they are closer than `reach`. Returns the outline of each separate piece as [radius, across].
function merged(apart, reach) {
  const inside = (x, r) => { const a = Math.hypot(x - apart, r) - DROP, b = Math.hypot(x + apart, r) - DROP, h = Math.max(reach - Math.abs(a - b), 0) / reach; return Math.min(a, b) - (h * h * reach) / 4 < 0; };
  const last = (from, to, test) => { for (let i = 0; i < 40; i++) { const mid = (from + to) / 2; if (test(mid)) from = mid; else to = mid; } return from; };
  const joined = inside(0, 0), start = joined ? 0 : last(apart, 0, (x) => inside(x, 0)), end = last(apart, 3, (x) => inside(x, 0));
  const half = Array.from({ length: 121 }, (_, i) => { const x = start + ((end - start) * (1 - Math.cos((Math.PI * i) / 120))) / 2; return [i === 120 || (i === 0 && !joined) ? 0 : last(0, 2, (r) => inside(x, r)), x]; });
  const mirror = half.map(([r, x]) => [r, -x]).reverse();
  return joined ? [[...mirror.slice(0, -1), ...half]] : [mirror, half];
}
/** t runs from 0, two drops about to touch, through one ball with both colours swirling in it, to 1, a new colour that glows. */
export function mixing(t) {
  const join = Math.min(t / 0.34, 1), swirl = Math.min(Math.max((t - 0.18) / 0.82, 0), 1), after = Math.max(t - 0.28, 0);
  const pieces = merged(0.515 * (1 - join ** 1.7), 0.03 + 0.42 * Math.min(join * 1.6, 1));
  const volume = pieces.flat().reduce((sum, [r, x], i, all) => (i && x > all[i - 1][1] ? sum + (Math.PI * (r * r + all[i - 1][0] ** 2) * (x - all[i - 1][1])) / 2 : sum), 0), wanted = (4 / 3) * Math.PI * (2 * DROP ** 3 * (1 - join) + BALL ** 3 * join);
  const size = Math.cbrt(wanted / volume), long = 1 - 0.2 * Math.exp(-6 * after) * Math.sin(16 * after), loose = Math.min(Math.max((t - 0.22) / 0.2, 0), 1), w = 1.4 + t * 5, g = new THREE.Group();
  for (const piece of pieces) {
    const shape = new THREE.LatheGeometry(piece.map(([r, x]) => new THREE.Vector2((r * size) / Math.sqrt(long), x * size * long)), 160, Math.PI).rotateZ(-Math.PI / 2), points = shape.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [points.getX(i) / BALL, points.getY(i) / BALL, points.getZ(i) / BALL], k = BALL * (1 + loose * (0.045 * Math.sin(2.1 * x + w * 2) + 0.04 * Math.cos(2.7 * y + w) + 0.03 * Math.sin(3.3 * z + w * 3)));
      points.setXYZ(i, x * k, y * k, z * k);
    }
    if (loose) shape.computeVertexNormals();
    g.add(liquid(shape, { uA: TEAL, uB: LIME, uNew: new THREE.Color('#a2ee92'), uT: swirl }, `
      float turn = 11.0 * smoothstep(0.0, 1.0, uT) * (1.25 - length(p.xy)) + uT * 2.0 + 0.7 * uT * sin(2.4 * p.z + 4.0 * uT);
      float side = cos(turn) * p.x - sin(turn) * p.y, soft = 0.018 + 1.5 * pow(uT, 3.2), done = smoothstep(0.55, 1.0, uT);
      diffuseColor.rgb = mix(mix(uA, uB, smoothstep(-soft, soft, side)), uNew, done); totalEmissiveRadiance += uNew * 0.34 * done;`));
  }
  return g;
}

/** A firework: rays with glowing tips, going every way. */
export function burst(tip, tail) {
  const g = new THREE.Group(), next = random(77), n = 62, end = lit(tip, tip, 2.2), line = lit(tail, tail, 0.75);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y), way = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), long = 0.86 + next() * 0.2, p = (k) => way.clone().multiplyScalar(k * long).toArray();
    g.add(rod(p(0.34), p(0.93), 0.0075, line), mesh(ball(0.026 + next() * 0.014, 20), end, p(1)));
    if (i % 2) g.add(mesh(ball(0.013, 14), end, p(0.6)));
  }
  return g;
}

export { tree, leaf };
