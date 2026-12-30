// Small floating objects that fill the quiet parts of the site. Rendered to wwwroot/img/props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as lab from './objects.js';
const { palette: c, soft, glass, mesh, group, rod, tube, turned, leaf } = lab;
const ball = (r) => new THREE.SphereGeometry(r, 48, 32);
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 8, r);
const turn = (object, x, y, z) => { object.rotation.set(x, y, z); return group(object); };

function sprout() {
  const leafy = soft('#ffffff', { vertexColors: true });
  const grow = (length, y, angle) => { const l = leaf(length, leafy); l.position.y = y; l.rotation.y = angle; return l; };
  return group(
    turned([[0, -1.2], [0.6, -1.2], [0.7, -1.1], [0.88, -0.2], [0.9, -0.1]], soft(c.white)),
    mesh(new THREE.TorusGeometry(0.88, 0.11, 24, 80), soft(c.periwinkle), [0, -0.1, 0], [Math.PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.1, 64), soft(c.navy, { roughness: 1, clearcoat: 0 }), [0, -0.12, 0]),
    tube([[0, -0.2, 0], [0.08, 0.4, 0], [0, 1.05, 0]], 0.07, soft('#3b9476')),
    grow(1.25, 1, 0.25), grow(1.1, 1, 3.3), grow(0.6, 0.5, 0.6),
  );
}
export function gear(teeth, r, color) {
  const shape = new THREE.Shape(), step = (Math.PI * 2) / teeth, t = 0.2;
  for (let i = 0; i < teeth; i++) {
    [[0, r], [0.42, r], [0.52, r + t], [0.9, r + t]].forEach(([f, d], k) => {
      const a = (i + f) * step; shape[i + k ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    });
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.36, 0, Math.PI * 2, true); shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 8, curveSegments: 48 });
  g.translate(0, 0, -0.11);
  return group(mesh(g, soft(color)), mesh(new THREE.TorusGeometry(r * 0.62, 0.05, 16, 64), soft(c.white), [0, 0, 0.17]));
}
function gears() {
  const a = gear(12, 0.92, c.teal), b = gear(9, 0.62, c.periwinkle), d = gear(7, 0.42, c.lime);
  b.position.set(1.5, 0.92, 0); b.rotation.z = 0.28; d.position.set(1.28, -0.8, 0.02); d.rotation.z = 0.2;
  return turn(group(a, b, d), -0.25, -0.5, 0);
}
function arm() {
  const white = soft(c.white), teal = soft(c.teal), navy = soft(c.navy);
  const joint = (x, y, r) => mesh(new THREE.CylinderGeometry(r, r, 0.62, 48), teal, [x, y, 0], [Math.PI / 2, 0, 0]);
  const claw = (s) => tube([[1.36, 0.5, s * 0.1], [1.36 + 0.02, 0.28, s * 0.36], [1.36, 0, s * 0.36], [1.36, -0.18, s * 0.2]], 0.06, navy);
  return turn(group(
    mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.34, 64), soft(c.periwinkle), [-0.6, -1.4, 0]),
    rod([-0.6, -1.3, 0], [-0.6, -0.8, 0], 0.26, white), joint(-0.6, -0.72, 0.36),
    rod([-0.6, -0.72, 0], [-0.25, 0.85, 0], 0.2, white), joint(-0.25, 0.9, 0.31),
    rod([-0.25, 0.9, 0], [1.3, 0.75, 0], 0.16, white), joint(1.36, 0.72, 0.2),
    claw(1), claw(-1), mesh(ball(0.27), soft(c.lime, { emissive: c.lime, emissiveIntensity: 0.2 }), [1.36, -0.05, 0]),
  ), 0.12, -0.45, 0);
}
function plane() {
  const tri = (points, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.computeVertexNormals();
    return mesh(g, soft(color, { side: THREE.DoubleSide, roughness: 0.6, clearcoat: 0 }));
  };
  const nose = [1.7, 0, 0], tail = [-1.1, 0, 0], keel = [-0.95, -0.55, 0];
  return turn(group(
    tri([nose, [-1.2, 0.28, 1.15], [-1.1, 0, 0.09]], c.aqua), tri([nose, [-1.1, 0, -0.09], [-1.2, 0.28, -1.15]], c.mint),
    tri([nose, keel, [-1.1, 0, 0.09]], c.teal), tri([nose, tail, keel], c.blue),
  ), 0.95, -0.45, 0.42);
}
function chat() {
  const bubble = (w, h, color, tail, dots) => group(
    mesh(box(w, h, 0.42, 0.2), soft(color)),
    mesh(new THREE.ConeGeometry(0.2, 0.5, 32), soft(color), [tail * w * 0.27, -h / 2 - 0.12, 0], [Math.PI, 0, tail * -0.35]),
    ...[-1, 0, 1].map((i) => mesh(ball(0.12), soft(dots), [i * 0.38, 0, 0.23])),
  );
  const a = bubble(1.9, 1.15, c.teal, -1, c.white), b = bubble(1.6, 0.98, c.white, 1, c.periwinkle);
  a.position.set(-0.4, 0.5, 0); b.position.set(0.62, -0.62, 0.45);
  return turn(group(a, b), 0.1, -0.35, 0.04);
}
function clipboard() {
  const row = (y, color, w) => group(
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 40), soft(color), [-0.55, y, 0.2], [Math.PI / 2, 0, 0]),
    tube([[-0.63, y + 0.01, 0.27], [-0.57, y - 0.06, 0.27], [-0.47, y + 0.08, 0.27]], 0.028, soft(c.navy), 20),
    mesh(box(w, 0.11, 0.06, 0.03), soft(c.periwinkle), [-0.24 + w / 2, y, 0.18]),
  );
  return turn(group(
    mesh(box(2, 2.6, 0.2, 0.1), soft(c.teal)), mesh(box(1.7, 2.2, 0.08, 0.04), soft(c.white, { roughness: 0.7 }), [0, -0.1, 0.12]),
    mesh(box(0.8, 0.3, 0.26, 0.1), soft(c.navy), [0, 1.2, 0.14]),
    row(0.5, c.lime, 0.9), row(-0.08, c.mint, 0.7), row(-0.66, c.lime, 0.82),
  ), 0.02, -0.5, 0.1);
}
function magnifier() {
  return turn(group(
    mesh(new THREE.TorusGeometry(0.85, 0.14, 28, 96), soft(c.white)),
    mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 64), glass({ color: c.aqua, opacity: 0.32 }), [0, 0, 0], [Math.PI / 2, 0, 0]),
    rod([0, -0.95, 0], [0, -1.25, 0], 0.1, soft(c.navy)), rod([0, -1.2, 0], [0, -2.2, 0], 0.19, soft(c.teal)), mesh(ball(0.19), soft(c.teal), [0, -2.2, 0]),
  ), 0, -0.45, 0.72);
}
function tubes() {
  const one = (x, color, fill) => {
    const shell = turned([[0, -1.1], [0.16, -1.05], [0.25, -0.86], [0.25, 0], [0.25, 0.9], [0.31, 0.98]], glass({ opacity: 0.12 })); shell.renderOrder = 3;
    const g = group(turned([[0, -1.04], [0.14, -1], [0.21, -0.84], [0.21, fill], [0, fill]], soft(color, { roughness: 0.15 })), shell);
    g.position.x = x; return g;
  };
  const rail = (y) => [0.33, -0.33].map((z) => mesh(box(2.3, 0.18, 0.13, 0.06), soft(c.white), [0, y, z]));
  return turn(group(one(-0.72, c.teal, 0.05), one(0, c.lime, 0.45), one(0.72, c.periwinkle, -0.25), ...rail(0.15), ...rail(-0.85),
    ...[-1.15, 1.15].map((x) => mesh(box(0.16, 1.5, 0.85, 0.07), soft(c.navy), [x, -0.5, 0]))), 0.2, -0.45, 0.05);
}
export const props = {
  sprout, gears, arm, plane, chat, clipboard, magnifier, tubes,
  ship: () => lab.rocket().children[0],
  atom: () => turn(lab.atom(0.5), 0.1, 0.3, 0),
  planet: lab.planet, molecule: () => turn(lab.molecule(), 0, -0.3, 0.1), magnet: () => turn(lab.magnet(), 0.1, -0.5, 2.6),
};
