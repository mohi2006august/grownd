// Shapes made of marbles. Each builder describes a solid object; sample() scatters evenly
// spaced points over its surface and fits it to a common size, so any shape can become any other.
import * as THREE from 'three';
import { group, mesh, palette, rocket, rod, soft, tube, turned } from './lab-objects.js';

const TAU = Math.PI * 2;
const paint = (hex) => new THREE.Color(hex);
const c = Object.fromEntries(Object.entries(palette).map(([k, hex]) => [k, paint(hex)]));
const lilac = paint('#8d9fe0'), deepAqua = paint('#4fc3c9'), cloud = paint('#eef6f8');
const ball = (r, color, at) => mesh(new THREE.SphereGeometry(r, 32, 24), soft(color), at);
const flatRing = (r, thick, color) => {
  const m = mesh(new THREE.TorusGeometry(r, thick, 12, 96), soft(color), [0, 0, 0], [Math.PI / 2, 0, 0]);
  m.scale.z = 0.3;
  return m;
};

// live(k, count, time, out) moves a share of the marbles for ever: lava, exhaust, electrons.
// It returns a 0..1 loop position when the path has an end, or nothing when it is a closed orbit.
const builders = {
  planet: () => ({
    object: group(ball(1.35, palette.periwinkle), flatRing(2.02, 0.22, palette.teal), flatRing(2.52, 0.09, palette.aqua)),
    color(p, out) {
      if (Math.hypot(p.x, p.y, p.z) > 1.4) return;
      const band = Math.sin(p.y * 5.2 + Math.sin(Math.atan2(p.z, p.x) * 2) * 0.55);
      out.copy(band > 0.62 ? c.white : band > -0.2 ? c.periwinkle : lilac);
    },
    size: 4.6, spin: 0.35, tilt: -0.42,
  }),
  dna() {
    const strand = (phase, color) => tube(Array.from({ length: 40 }, (_, i) => {
      const a = (i / 39) * TAU * 1.5 + phase;
      return [Math.cos(a) * 1.05, (i / 39 - 0.5) * 5.4, Math.sin(a) * 1.05];
    }), 0.2, soft(color), 160);
    const rungs = Array.from({ length: 13 }, (_, i) => {
      const t = (i + 0.5) / 13, a = t * TAU * 1.5, y = (t - 0.5) * 5.4;
      const end = (s) => [Math.cos(a) * 0.95 * s, y, Math.sin(a) * 0.95 * s];
      return [rod(end(1), [0, y, 0], 0.09, soft(i % 2 ? palette.lime : palette.aqua)), rod([0, y, 0], end(-1), 0.09, soft(i % 2 ? palette.mint : palette.white))];
    }).flat();
    return { object: group(strand(0, palette.teal), strand(Math.PI, lilac), ...rungs), size: 4.9, spin: 0.7, tilt: 0.34 };
  },
  volcano: () => ({
    object: group(turned([[2.2, -1.4], [1.6, -0.85], [1.05, 0], [0.66, 0.8], [0.52, 1.0], [0.36, 0.9], [0, 0.7]], soft(palette.teal))),
    color(p, out) {
      const a = Math.atan2(p.z, p.x);
      const lava = p.y > 0.86 || (Math.sin(a * 5 + Math.sin(p.y * 4) * 0.7) > 0.72 && p.y > -1 + Math.sin(a * 3) * 0.4);
      if (lava) out.copy(c.lime); else out.copy(c.green).lerp(c.blue, THREE.MathUtils.smoothstep(p.y, -1.3, 0.9));
    },
    live(k, n, time, out) {
      const t = (k / n * 7.3 + time * (0.42 + (k % 5) * 0.03)) % 1, a = k * 2.4, throwOut = 0.35 + (k * 0.618 % 1) * 1.5;
      out.set(Math.cos(a) * throwOut * t, 0.8 + (3.3 + (k * 0.37 % 1) * 1.6) * t - 4.6 * t * t, Math.sin(a) * throwOut * t);
      out.scale = Math.min(t * 8, (1 - t) * 5, 1) * 1.25;
      return t;
    },
    liveShare: 0.16, liveColors: [c.lime, c.aqua, c.lime, c.white],
    size: 4.4, lift: -0.45, spin: 0.22, tilt: 0,
  }),
  question: () => ({
    object: group(
      tube([[-0.92, 0.85, 0], [-0.68, 1.5, 0], [0, 1.82, 0], [0.68, 1.55, 0], [0.92, 0.92, 0], [0.62, 0.32, 0], [0.12, -0.08, 0], [0, -0.72, 0]], 0.31, soft(palette.teal), 140),
      ball(0.31, palette.teal, [-0.92, 0.85, 0]), ball(0.31, palette.teal, [0, -0.72, 0]), ball(0.4, palette.lime, [0, -1.62, 0]),
    ),
    color(p, out) {
      if (p.y < -1.15) return;
      const t = (p.y + 1) / 3.1;
      out.copy(c.teal).lerp(c.aqua, Math.min(t * 1.7, 1)).lerp(lilac, THREE.MathUtils.smoothstep(t, 0.5, 1));
    },
    live(k, n, time, out) {
      const a = (k / n) * TAU + time * 0.5, r = 1.68 + Math.sin(k * 7.1) * 0.16;
      out.set(Math.cos(a) * r, 0.1 + Math.sin(a + 0.6) * 0.75 + Math.cos(k * 3.3) * 0.1, Math.sin(a) * r);
      out.scale = 0.45 + (k * 0.618 % 1) * 0.7;
    },
    liveShare: 0.09, liveColors: [c.lime, c.aqua, c.periwinkle, c.white],
    size: 4.5, spin: 0, tilt: 0,
  }),
  rocket() {
    const ship = rocket().children[0];
    ship.position.set(0, 0, 0); ship.rotation.set(0, -0.35, 0);
    return {
      object: ship,
      color(p, out) { if (out.r > 0.95) out.copy(cloud); },
      live(k, n, time, out) {
        const t = (k * 0.618 + time * (1.1 + (k % 7) * 0.09)) % 1, a = k * 2.4, spread = 0.16 + t * (0.25 + (k * 0.37 % 1) * 0.55);
        out.set(Math.cos(a) * spread, -1.45 - t * 1.75, Math.sin(a) * spread);
        out.scale = Math.min(t * 9, 1) * (1 - t * 0.75) * 1.5;
        return t;
      },
      liveShare: 0.15, liveColors: [c.lime, c.white, c.aqua, c.lime],
      size: 3.9, lift: 0.45, spin: 0, tilt: -0.24,
    };
  },
  bulb: () => ({
    object: group(
      turned([[0.36, -0.75], [0.42, -0.5], [0.76, 0], [0.9, 0.45], [0.75, 0.95], [0.38, 1.24], [0, 1.31]], soft(palette.lime)),
      ...[0, 1, 2, 3].map((i) => mesh(new THREE.TorusGeometry(0.35 - i * 0.02, 0.09, 12, 48), soft(i % 2 ? palette.aqua : palette.blue), [0, -0.87 - i * 0.15, 0], [Math.PI / 2, 0, 0])),
      ball(0.2, palette.blue, [0, -1.44, 0]),
    ),
    color(p, out) { if (p.y > -0.72) out.copy(c.lime).lerp(c.sorbet, THREE.MathUtils.smoothstep(p.y, 0.3, 1.3)); },
    live(k, n, time, out) {
      const orbit = k % 3, a = (k / n) * TAU + time * (0.75 + orbit * 0.12), r = 1.72 + Math.sin(k * 5.7) * 0.03, lean = 0.5 + orbit * 1.047;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      out.set(x * Math.cos(lean) - z * 0.25 * Math.sin(lean), 0.3 + x * Math.sin(lean) * 0.95 + z * 0.25 * Math.cos(lean), z * 0.97);
      out.scale = k % 24 < 3 ? 2.1 : 0.55;
    },
    liveShare: 0.13, liveColors: [c.aqua, c.periwinkle, c.white],
    size: 4.1, spin: 0.25, tilt: 0,
  }),
};

// Evenly spaced points on an object's surface, coloured like the object.
function sample(object, count, color) {
  object.updateMatrixWorld(true);
  const triangles = [], ends = [];
  let area = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), cross = new THREE.Vector3();
  object.traverse((o) => {
    if (!o.isMesh) return;
    const { index, attributes: { position } } = o.geometry;
    const at = (v, i) => v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = 0; i < (index ? index.count : position.count); i += 3) {
      at(a, i); at(b, i + 1).sub(a); at(d, i + 2).sub(a);
      const size = cross.crossVectors(b, d).length() / 2;
      if (size < 1e-9) continue;
      area += size; ends.push(area);
      triangles.push([a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z, o.material.color]);
    }
  });
  const candidates = Array.from({ length: count * 5 }, () => {
    const pick = Math.random() * area;
    let lo = 0, hi = ends.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ends[m] < pick) lo = m + 1; else hi = m; }
    const t = triangles[lo];
    let u = Math.random(), w = Math.random();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const p = { x: t[0] + t[3] * u + t[6] * w, y: t[1] + t[4] * u + t[7] * w, z: t[2] + t[5] * u + t[8] * w, color: t[9].clone() };
    color?.(p, p.color);
    return p;
  });
  // Keep only points with elbow room; tighten the spacing until there are enough.
  let gap = Math.sqrt((area / count) * 1.05), kept = [];
  for (let tries = 0; tries < 9; tries++, gap *= 0.92) {
    kept = [];
    const grid = new Map(), cell = (n) => Math.floor(n / gap) + 512;
    next: for (const p of candidates) {
      const x = cell(p.x), y = cell(p.y), z = cell(p.z);
      for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) for (let k = z - 1; k <= z + 1; k++) {
        for (const q of grid.get(i * 1048576 + j * 1024 + k) ?? []) {
          if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < gap * gap) continue next;
        }
      }
      const id = x * 1048576 + y * 1024 + z;
      if (grid.has(id)) grid.get(id).push(p); else grid.set(id, [p]);
      kept.push(p);
      if (kept.length === count) return { points: kept, gap };
    }
  }
  while (kept.length < count) kept.push(candidates[kept.length]);
  return { points: kept, gap };
}

function galaxy(count) {
  const position = new Float32Array(count * 3), size = new Float32Array(count), color = new Float32Array(count * 3), tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count, r = 0.2 + 3.3 * u ** 0.75, loose = () => (Math.random() + Math.random() - 1);
    const a = (i % 3) * (TAU / 3) + r * 1.25 + loose() * 0.5;
    position.set([Math.cos(a) * r, loose() * (0.55 - u * 0.35), Math.sin(a) * r], i * 3);
    size[i] = 0.035 + Math.random() ** 3 * 0.1;
    tint.copy(c.lime).lerp(c.aqua, Math.min(u * 3, 1)).lerp(i % 4 ? lilac : c.teal, THREE.MathUtils.smoothstep(u, 0.35, 0.9));
    color.set([tint.r, tint.g, tint.b], i * 3);
  }
  return { position, size, color, liveFrom: count, spin: 1.5, tilt: -0.3 };
}

export function createShapes(count) {
  const cache = { galaxy: galaxy(count) };
  return function shape(name) {
    if (cache[name]) return cache[name];
    const { object, color: tint, live, liveShare = 0, liveColors = [], size: span, lift = 0, spin, tilt } = builders[name]();
    const still = Math.round(count * (1 - liveShare));
    const { points, gap } = sample(object, still, tint);
    const box = new THREE.Box3().setFromArray(points.flatMap((p) => [p.x, p.y, p.z]));
    const extent = box.getSize(new THREE.Vector3()), middle = box.getCenter(new THREE.Vector3());
    const scale = span / Math.max(extent.x, extent.y);
    // Bottom to top, slightly shuffled: shapes flow into each other in layers instead of a scramble.
    points.forEach((p) => { p.order = p.y + Math.random() * extent.y * 0.25; });
    points.sort((p, q) => p.order - q.order);
    const position = new Float32Array(count * 3), size = new Float32Array(count), color = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = points[i], shade = p ? p.color : liveColors[i % liveColors.length], wobble = 0.94 + Math.random() * 0.12;
      if (p) position.set([(p.x - middle.x) * scale, (p.y - middle.y) * scale + lift, (p.z - middle.z) * scale], i * 3);
      size[i] = gap * scale * 0.62 * (p ? wobble : 1);
      color.set([shade.r * wobble, shade.g * wobble, shade.b * wobble], i * 3);
    }
    return cache[name] = {
      position, size, color, spin, tilt, liveFrom: still,
      live: live && ((i, time, out) => {
        const loop = live(i - still, count - still, time, out);
        out.x = (out.x - middle.x) * scale; out.y = (out.y - middle.y) * scale + lift; out.z = (out.z - middle.z) * scale;
        return loop;
      }),
    };
  };
}
