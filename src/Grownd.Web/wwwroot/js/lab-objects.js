// Soft 3D science objects in the GROWND palette.
// Used live by hero-lab.js, and by tools/render-stills to make the still images.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const palette = {
  navy: '#102F46', blue: '#397FA6', teal: '#168A87', green: '#39836C', mint: '#A8DCCB',
  lime: '#C9E76F', periwinkle: '#A9BCE8', aqua: '#79D8DB', sorbet: '#BCE5AD',
  ivory: '#FAFAF5', sage: '#E5F0E8', sky: '#DCEEF5', white: '#FFFFFF',
};

export function soft(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, ...extra,
  });
}

// Plain transparency instead of true transmission: looks close, costs far less on phones.
export function glass(extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: '#e9fbfb', transparent: true, opacity: 0.24, roughness: 0.04, clearcoat: 1,
    clearcoatRoughness: 0.03, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide, ...extra,
  });
}

export function mesh(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...position);
  m.rotation.set(...rotation);
  m.castShadow = m.receiveShadow = !material.transparent;
  return m;
}

export function group(...children) {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const sphere = (r) => new THREE.SphereGeometry(r, 48, 32);

export function rod(from, to, radius, material) {
  const a = v(...from), b = v(...to);
  const m = mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 24), material);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// Smooth surface of revolution through a few [radius, height] points.
export function turned(points, material, segments = 72) {
  const curve = new THREE.CatmullRomCurve3(points.map(([r, y]) => v(r, y)), false, 'centripetal');
  const profile = curve.getPoints(90).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y));
  return mesh(new THREE.LatheGeometry(profile, segments), material);
}

export function tube(points, radius, material, segments = 90) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => v(...p)));
  const m = mesh(new THREE.TubeGeometry(curve, segments, radius, 14), material);
  m.userData.curve = curve;
  return m;
}

export function prepare(renderer, scene) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();

  const key = new THREE.DirectionalLight('#ffffff', 2.3);
  key.position.set(-5, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 1, far: 28 });
  scene.add(key, new THREE.HemisphereLight('#e8f7ff', '#a8dccb', 0.7));
  return key;
}

/* ---------- objects ---------- */

export function leaf(length, material) {
  const g = new THREE.SphereGeometry(1, 40, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 1) / 2;                       // 0 at the stem, 1 at the tip
    const width = 0.62 * Math.pow(Math.sin(Math.PI * Math.min(u * 0.92 + 0.05, 1)), 0.75);
    const z = p.getZ(i) * width * 0.62;
    p.setXYZ(i, u, p.getY(i) * 0.055 + 0.34 * Math.sin(u * 2.3) * u + Math.abs(z) * 0.28, z);
  }
  g.scale(length, length, length);
  g.computeVertexNormals();
  return mesh(g, material);
}

export function atom(radius = 0.34) {
  const core = mesh(sphere(radius), soft(palette.lime, { emissive: palette.lime, emissiveIntensity: 0.22 }));
  const rings = [palette.teal, palette.periwinkle, palette.aqua].map((color, i) => {
    const r = radius * 2.35;
    const orbit = group(
      mesh(new THREE.TorusGeometry(r, radius * 0.075, 16, 96), soft(color)),
      mesh(sphere(radius * 0.24), soft(color), [r, 0, 0]),
    );
    const tilt = group(orbit);
    tilt.rotation.set(1.15, (i * Math.PI) / 3 - 0.5, i * 1.05);
    tilt.userData.orbit = orbit;
    return tilt;
  });
  const g = group(core, ...rings);
  g.userData = { core, rings };
  return g;
}

// The hero piece: a flask whose plant flowers into an atom.
export function growingFlask() {
  const g = new THREE.Group();
  const shell = turned([[0, -1.3], [0.6, -1.17], [1.1, -0.7], [1.3, 0], [1.12, 0.66], [0.66, 1.1], [0.42, 1.38], [0.38, 1.75], [0.38, 2.2], [0.48, 2.3]], glass());
  shell.renderOrder = 3;
  const lip = mesh(new THREE.TorusGeometry(0.46, 0.055, 18, 64), glass({ opacity: 0.6 }), [0, 2.31, 0], [Math.PI / 2, 0, 0]);
  lip.renderOrder = 4;

  const level = 0.16, inner = 1.21, profile = [];
  const top = Math.asin(level / inner);
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI / 2 + (top + Math.PI / 2) * (i / 40);
    profile.push(new THREE.Vector2(Math.max(Math.cos(a) * inner, 0), Math.sin(a) * inner));
  }
  const liquidMaterial = soft(palette.aqua, { transparent: true, opacity: 0.8, roughness: 0.16, clearcoat: 1 });
  const liquid = mesh(new THREE.LatheGeometry(profile, 72), liquidMaterial);
  liquid.renderOrder = 1;
  const surfaceMaterial = soft(palette.aqua, { transparent: true, opacity: 0.72, roughness: 0.12, side: THREE.DoubleSide });
  const surface = mesh(new THREE.CircleGeometry(Math.cos(top) * inner, 72), surfaceMaterial, [0, level, 0], [-Math.PI / 2, 0, 0]);
  surface.renderOrder = 2;

  const green = soft(palette.green), leafy = soft('#58ab86'), fresh = soft('#8fd0a5');
  const stem = tube([[0, -0.75, 0], [0.09, 0.1, 0], [-0.06, 1.1, 0], [0.02, 2.2, 0], [0.16, 3, 0], [-0.02, 3.75, 0]], 0.062, green, 120);
  const leaves = [[0.6, 0.95, 0.35, leafy], [0.7, 1.12, 3.4, fresh], [0.8, 0.78, 0.9, fresh], [0.88, 0.62, 3.7, leafy]].map(([t, length, turn, material]) => {
    const l = leaf(length, material);
    l.position.copy(stem.userData.curve.getPointAt(t));
    l.rotation.y = turn;
    l.userData.t = t;
    return l;
  });
  const bloom = atom(0.3);
  const stand = mesh(new THREE.TorusGeometry(0.86, 0.17, 24, 80), soft(palette.white), [0, -1.16, 0], [Math.PI / 2, 0, 0]);

  g.add(stand, liquid, surface, stem, ...leaves, bloom, shell, lip);

  const indexCount = stem.geometry.index.count;
  // growth 0..1 pushes the stem up; open 0..1 unfolds the atom.
  g.userData = {
    liquidMaterial, surfaceMaterial, surface, bloom, leaves, level, inner,
    setGrowth(growth, open) {
      stem.geometry.setDrawRange(0, Math.floor((indexCount * growth) / 6) * 6);
      for (const l of leaves) {
        const s = THREE.MathUtils.smoothstep(growth, l.userData.t, l.userData.t + 0.12);
        l.scale.setScalar(Math.max(s, 0.001));
      }
      bloom.position.copy(stem.userData.curve.getPointAt(Math.min(growth, 1)));
      bloom.position.y += 0.2;
      bloom.userData.core.scale.setScalar(0.72 + 0.28 * open);
      for (const ring of bloom.userData.rings) ring.scale.setScalar(0.5 + 0.5 * open);
    },
  };
  g.userData.setGrowth(1, 1);
  return g;
}

export function molecule() {
  const stick = soft(palette.white);
  const points = [[0, 0, 0, 0.42, palette.teal], [0.95, 0.42, 0.1, 0.27, palette.mint], [-0.8, 0.55, 0.15, 0.3, palette.periwinkle], [0.05, -0.98, 0.1, 0.25, palette.lime], [1.55, -0.2, 0.05, 0.19, palette.white]];
  const links = [[0, 1], [0, 2], [0, 3], [1, 4]];
  return group(
    ...links.map(([a, b]) => rod(points[a].slice(0, 3), points[b].slice(0, 3), 0.075, stick)),
    ...points.map(([x, y, z, r, c]) => mesh(sphere(r), soft(c), [x, y, z])),
  );
}

export function planet() {
  const ring = mesh(new THREE.TorusGeometry(1.12, 0.11, 24, 96), soft(palette.white), [0, 0, 0], [Math.PI / 2, 0, 0]);
  ring.scale.z = 0.35;
  const outer = mesh(new THREE.TorusGeometry(1.38, 0.05, 16, 96), soft(palette.aqua), [0, 0, 0], [Math.PI / 2, 0, 0]);
  const g = group(mesh(sphere(0.74), soft(palette.periwinkle)), ring, outer);
  g.rotation.set(0.35, 0, -0.35);
  return group(g);
}

export function magnet() {
  const arc = mesh(new THREE.TorusGeometry(0.55, 0.2, 28, 64, Math.PI), soft(palette.blue));
  const leg = (x) => mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 32), soft(palette.blue), [x, -0.25, 0]);
  const tip = (x) => mesh(new THREE.CylinderGeometry(0.203, 0.203, 0.24, 32), soft(palette.white), [x, -0.6, 0]);
  return group(arc, leg(-0.55), leg(0.55), tip(-0.55), tip(0.55));
}

export function hills(definitions) {
  return group(...definitions.map(([x, y, z, sx, sy, sz, color]) => {
    const h = mesh(new THREE.SphereGeometry(1, 96, 48), soft(color, { roughness: 0.75, clearcoat: 0 }), [x, y, z]);
    h.scale.set(sx, sy, sz);
    h.castShadow = false;
    return h;
  }));
}

export function rocket() {
  const white = soft(palette.white), teal = soft(palette.teal), peri = soft(palette.periwinkle);
  const body = turned([[0.42, -1.25], [0.62, -0.9], [0.74, -0.1], [0.66, 0.7], [0.5, 1.12]], white);
  const nose = turned([[0.505, 1.1], [0.36, 1.45], [0.16, 1.74], [0, 1.84]], teal);
  const band = turned([[0.635, -0.92], [0.69, -0.72], [0.71, -0.56]], teal);
  const nozzle = mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.28, 48), soft(palette.navy), [0, -1.38, 0]);
  const windowRim = mesh(new THREE.TorusGeometry(0.27, 0.075, 20, 64), peri, [0, 0.35, 0.69], [-0.06, 0, 0]);
  const pane = mesh(sphere(0.26), soft(palette.aqua, { roughness: 0.08, clearcoat: 1 }), [0, 0.35, 0.63]);
  pane.scale.z = 0.4;
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0.55); finShape.bezierCurveTo(0.5, 0.35, 0.72, -0.1, 0.66, -0.72); finShape.bezierCurveTo(0.45, -0.42, 0.2, -0.36, 0, -0.36);
  const finGeometry = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 8, curveSegments: 32 });
  finGeometry.translate(0.52, -0.72, -0.04);
  const fins = [0, 2, 4].map((k) => mesh(finGeometry, peri, [0, 0, 0], [0, 2.1 + (Math.PI * k) / 3, 0]));
  const ship = group(body, nose, band, nozzle, windowRim, pane, ...fins);
  ship.position.y = 1.15; ship.rotation.set(0.08, -0.25, -0.16);
  const puffs = [[0, -0.72, 0.1, 0.5], [-0.62, -1, 0.1, 0.46], [0.6, -1.02, 0, 0.5], [-1.2, -1.2, 0, 0.32], [1.2, -1.2, 0.1, 0.34], [0.1, -1.1, 0.5, 0.42], [-0.45, -1.15, 0.65, 0.34], [0.75, -1.2, 0.6, 0.3]]
    .map(([x, y, z, r], i) => mesh(sphere(r), soft([palette.white, palette.sky, palette.white, palette.mint][i % 4], { roughness: 0.8, clearcoat: 0 }), [x, y, z]));
  return group(ship, ...puffs);
}

export function circuit() {
  const bulbGlass = turned([[0.34, -0.72], [0.4, -0.5], [0.74, 0], [0.86, 0.42], [0.72, 0.9], [0.36, 1.18], [0, 1.24]], glass({ opacity: 0.32 }));
  bulbGlass.renderOrder = 3;
  const glow = mesh(sphere(0.3), soft(palette.lime, { emissive: palette.lime, emissiveIntensity: 0.55 }), [0, 0.42, 0]);
  const supports = [-0.16, 0.16].map((x) => rod([x * 0.8, -0.7, 0], [x, 0.3, 0], 0.028, soft(palette.navy)));
  const screw = [0, 1, 2, 3].map((i) => mesh(new THREE.TorusGeometry(0.33 - i * 0.012, 0.075, 16, 48), soft(palette.blue), [0, -0.8 - i * 0.13, 0], [Math.PI / 2, 0, 0]));
  const holder = mesh(new RoundedBoxGeometry(1.3, 0.34, 1.1, 8, 0.14), soft(palette.white), [0, -1.36, 0]);
  const bulb = group(glow, ...supports, ...screw, holder, bulbGlass);
  bulb.position.set(-0.75, 0.15, 0);

  const battery = group(
    mesh(new THREE.CapsuleGeometry(0.4, 0.95, 16, 48), soft(palette.teal)),
    mesh(new THREE.CylinderGeometry(0.407, 0.407, 0.42, 48), soft(palette.mint), [0, 0.32, 0]),
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 32), soft(palette.white), [0, 0.94, 0]),
  );
  battery.position.set(1.42, -0.42, 0.25); battery.rotation.z = -0.14;
  const wires = [
    tube([[-0.15, -1.2, 0.3], [0.4, -1.32, 1], [1.1, -1.32, 1.15], [1.75, -1.3, 0.8], [1.34, -1.24, 0.3]], 0.055, soft(palette.periwinkle)),
    tube([[-0.35, -1.15, -0.3], [0.2, 0.1, -0.7], [0.75, 1.15, -0.5], [1.4, 1.2, 0], [1.56, 0.5, 0.25]], 0.055, soft(palette.navy)),
  ];
  return group(bulb, battery, ...wires);
}

export function party() {
  const flask = turned([[0, -1.3], [0.85, -1.3], [1.08, -1.2], [1.02, -0.98], [0.42, 0.42], [0.34, 0.62], [0.34, 0.98], [0.42, 1.04]], glass({ opacity: 0.3 }));
  flask.renderOrder = 3;
  const brew = turned([[0, -1.25], [0.8, -1.25], [1.0, -1.16], [0.95, -0.98], [0.62, -0.2], [0, -0.2]], soft(palette.aqua, { transparent: true, opacity: 0.88, roughness: 0.15, clearcoat: 1 }));
  brew.renderOrder = 1;
  const foam = [[0, 0.95, 0, 0.36], [0.3, 1.18, 0.1, 0.3], [-0.3, 1.2, 0, 0.32], [0.02, 1.48, 0.05, 0.36], [0.42, 0.85, 0.2, 0.22], [-0.46, 0.8, 0.18, 0.25], [-0.55, 0.42, 0.25, 0.18], [0.3, 1.62, 0, 0.2], [-0.27, 1.64, 0.1, 0.18], [0.1, 1.15, 0.36, 0.24], [0.56, 0.5, 0.2, 0.14]]
    .map(([x, y, z, r], i) => mesh(sphere(r), soft([palette.white, palette.mint, palette.white, palette.sky][i % 4], { roughness: 0.65 }), [x, y, z]));
  const balloon = (color, x, y, z, s) => {
    const b = group(
      turned([[0, 0.74], [0.4, 0.62], [0.62, 0.22], [0.52, -0.26], [0.22, -0.62], [0.06, -0.74]], soft(color, { roughness: 0.22, clearcoat: 1 })),
      mesh(new THREE.ConeGeometry(0.1, 0.12, 24), soft(color), [0, -0.78, 0]),
      tube([[0, -0.8, 0], [0.08, -1.2, 0], [-0.06, -1.65, 0], [0.04, -2.1, 0]], 0.014, soft(palette.navy), 40),
    );
    b.position.set(x, y, z); b.scale.setScalar(s);
    b.traverse((o) => { o.castShadow = false; });
    return b;
  };
  const confetti = [[-1.2, 1.7, 0.4, palette.lime], [0.95, 2.1, 0.2, palette.teal], [-0.6, 2.35, 0, palette.periwinkle], [0.5, 2.6, 0.1, palette.lime], [1.7, -0.6, 0.6, palette.aqua], [-1.55, -0.7, 0.6, palette.teal]]
    .map(([x, y, z, c], i) => mesh(new THREE.CapsuleGeometry(0.055, 0.14, 8, 16), soft(c), [x, y, z], [i, i * 2, i * 1.3]));
  return group(brew, ...foam, flask, balloon(palette.periwinkle, -1.45, 1.05, -0.7, 1), balloon(palette.teal, 1.5, 1.4, -0.7, 0.92), ...confetti);
}

export function microscope() {
  const white = soft(palette.white), teal = soft(palette.teal), navy = soft(palette.navy);
  const base = mesh(new RoundedBoxGeometry(2.1, 0.32, 1.35, 8, 0.15), teal, [0.1, -1.4, 0]);
  const arm = tube([[0.75, -1.3, 0], [1.05, -0.6, 0], [0.98, 0.3, 0], [0.55, 0.95, 0], [0.1, 1.05, 0]], 0.2, white);
  const barrel = group(
    mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.25, 48), white),
    mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.2, 48), soft(palette.periwinkle), [0, 0.2, 0]),
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 48), navy, [0, 0.8, 0]),
    mesh(new THREE.TorusGeometry(0.2, 0.05, 16, 48), navy, [0, 1.02, 0], [Math.PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.31, 0.24, 0.2, 48), teal, [0, -0.7, 0]),
    mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.4, 40), navy, [0, -0.95, 0]),
  );
  barrel.position.set(-0.16, 0.82, 0); barrel.rotation.z = 0.16;
  const stage = mesh(new RoundedBoxGeometry(1.25, 0.13, 1.05, 6, 0.06), navy, [0.1, -0.6, 0]);
  const slide = mesh(new RoundedBoxGeometry(0.72, 0.04, 0.3, 4, 0.02), soft(palette.aqua, { roughness: 0.1, clearcoat: 1 }), [0, -0.5, 0.12]);
  const specimen = mesh(sphere(0.1), soft(palette.lime), [0, -0.47, 0.12]); specimen.scale.y = 0.35;
  const lamp = mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 48), soft(palette.lime, { emissive: palette.lime, emissiveIntensity: 0.35 }), [0, -1.18, 0]);
  const knobs = [0.3, -0.3].map((z) => mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 48), soft(palette.periwinkle), [1.02, -0.2, z], [Math.PI / 2, 0, 0]));
  return group(base, arm, barrel, stage, slide, specimen, lamp, ...knobs);
}
