// Modelling kit: the materials and rounded building blocks everything in the city is made from.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { palette, mesh, group, rod, tube, turned, leaf } from './objects.js';
export { THREE, palette, mesh, group, rod, tube, turned, leaf };

export const c = { ...palette, chalk: '#f8fbf9', stone: '#dcebe4', pale: '#edf5f1', deep: '#0E6B69', slate: '#2b6d86', glow: '#e2f7ac' };

// The same "random" numbers every time, so pictures can be made again.
export function random(seed = 1) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

const cache = new Map();
const keep = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const clay = (color, roughness = 0.62) => keep(`clay ${color} ${roughness}`, () => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.3, clearcoatRoughness: 0.5 }));
export const gloss = (color) => keep(`gloss ${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.07 }));
/** Something that lights up after dark. */
export const lit = (color, glow = c.glow, power = 1.5, day = 0) => keep(`lit ${color} ${glow} ${power} ${day}`, () => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
  m.userData.night = { color: glow, power, day }; return m;
});
/** Glass: nearly clear face-on, stronger at the edges and where a light is reflected. */
export const glass = (color = '#dff5f6', opacity = 0.1, rim = '#6fb9c0') => keep(`glass ${color} ${opacity} ${rim}`, () => {
  const m = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.03, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = { value: new THREE.Color(rim) };
    s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.6);
      float shine = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
      diffuseColor.a = clamp(diffuseColor.a + edge * 0.62 + shine * 0.55, 0.0, 1.0);
      outgoingLight = mix(outgoingLight, uRim * (0.35 + reflectedLight.directDiffuse.g), edge * 0.55);
      #include <opaque_fragment>`);
  };
  return m;
});

export const ball = (r, detail = 40) => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7));
export const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cylinder = (top, bottom, h, sides = 48) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const at = (object, x = 0, y = 0, z = 0, turn = 0) => { object.position.set(x, y, z); object.rotation.y = turn; return object; };

// Softens the corners of a [radius, height] outline.
export function softened(points, radius = 0.04) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p, q, n] = [points[i - 1], points[i], points[i + 1]].map((x) => new THREE.Vector2(...x));
    const a = p.sub(q), b = n.sub(q), r = Math.min(radius, a.length() / 2.2, b.length() / 2.2), s = a.setLength(r).add(q), e = b.setLength(r).add(q);
    for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * s.x + 2 * u * t * q.x + t * t * e.x, u * u * s.y + 2 * u * t * q.y + t * t * e.y]); }
  }
  return [...out, points.at(-1)];
}

/** A tower with a rounded-square (or round) plan, built from a [half-width, height] outline. */
export function loft(points, material, { square = 10, corner = 0.04, segments = 112, depth = 1 } = {}) {
  const rings = softened(points, corner), position = [], index = [];
  rings.forEach(([r, y]) => {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      const m = square ? (Math.abs(x) ** square + Math.abs(z) ** square) ** (-1 / square) : 1;
      position.push(x * m * r, y, z * m * r * depth);
    }
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < segments; i++) {
    const a = j * segments + i, b = j * segments + ((i + 1) % segments); index.push(a, a + segments, b, b, a + segments, b + segments);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
  return mesh(g, material);
}

export function extrude(shape, depth, bevel = 0.012, curveSegments = 24) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments });
}
export function arch(w, h, round = true, grow = 0) {
  const s = new THREE.Shape(), x = w / 2 + grow, r = round ? x : Math.min(0.02, x);
  s.moveTo(-x, -grow); s.lineTo(x, -grow); s.lineTo(x, h + grow - r); s.absarc(round ? 0 : x - r, h + grow - r, r, 0, round ? Math.PI : Math.PI / 2);
  if (!round) { s.lineTo(-x + r, h + grow); s.absarc(-x + r, h + grow - r, r, Math.PI / 2, Math.PI); }
  s.lineTo(-x, -grow); return s;
}
/** A window with a raised frame. It stands on its own base line, facing +z. */
export function pane(w, h, { round = true, frame = c.chalk, color = c.slate, glow = c.glow, power = 1.35, bars = 0, border = 0.028 } = {}) {
  const outer = arch(w, h, round, border); outer.holes.push(new THREE.Path(arch(w, h, round).getPoints(18).reverse()));
  const g = group(
    mesh(keep(`frame ${w} ${h} ${round} ${border}`, () => extrude(outer, 0.035, 0.008, 18)), clay(frame), [0, 0, 0]),
    mesh(keep(`glass ${w} ${h} ${round}`, () => extrude(arch(w, h, round), 0.008, 0, 18)), power ? lit(color, glow, power) : gloss(color), [0, 0, 0.004]),
  );
  for (let i = 1; i <= bars; i++) g.add(mesh(box(w, 0.014, 0.02, 0.004), clay(frame), [0, (h * i) / (bars + 1), 0.02]));
  if (bars) g.add(mesh(box(0.014, h, 0.02, 0.004), clay(frame), [0, h / 2, 0.02]));
  return g;
}
/** Rows of windows. After dark some are lit, some are soft and some are dark. */
export function windows({ columns, rows, w, h, dx, dy, x = 0, y = 0, z = 0, seed = 3, ...rest }) {
  const g = new THREE.Group(), next = random(seed * 7919);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const n = next(), light = n < 0.56 ? { glow: c.glow, power: 1.35 } : n < 0.74 ? { glow: '#8fe0dc', power: 0.8 } : { power: 0.001, glow: '#204a5c' };
    g.add(at(pane(w, h, { ...light, ...rest }), x + (i - (columns - 1) / 2) * dx, y + j * dy, z));
  }
  return g;
}

/** A pitched roof: the ridge runs along x. */
export function gable(w, h, d, material, bevel = 0.035) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0.02, h); s.lineTo(-0.02, h); s.closePath();
  const g = extrude(s, w - bevel * 2, bevel); g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2);
  return mesh(g, material);
}

/** A test tube standing upright: a round-bottomed glass with a lip, and liquid up to `fill` (0 to 1). */
export function testTube(r, h, color, fill, { glow = color, power = 0.9, bubbles = 5, seed = 5 } = {}) {
  const next = random(seed), g = new THREE.Group(), inner = r * 0.8, top = r * 0.2 + (h - r * 0.2) * fill, liquid = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); liquid.push([Math.sin(a) * inner, r - Math.cos(a) * inner]); }
  liquid.push([inner, top], [0, top]);
  const brew = lit(color, glow, power); g.add(mesh(new THREE.LatheGeometry(liquid.map((p) => new THREE.Vector2(...p)), 56), brew));
  g.add(mesh(cylinder(inner * 0.995, inner * 0.995, 0.012), clay(new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45).getStyle()), [0, top, 0]));
  const shell = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); shell.push(new THREE.Vector2(Math.sin(a) * r, r - Math.cos(a) * r)); }
  shell.push(new THREE.Vector2(r, h));
  const wall = mesh(new THREE.LatheGeometry(shell, 64), glass()); wall.renderOrder = 4;
  const lip = mesh(new THREE.TorusGeometry(r * 1.04, r * 0.11, 14, 56), glass('#f3fbfb', 0.42), [0, h, 0], [Math.PI / 2, 0, 0]); lip.renderOrder = 5;
  const streak = mesh(box(r * 0.13, h * 0.62, 0.01, 0.005), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), [-r * 0.55, h * 0.56, r * 0.84]); streak.renderOrder = 6; streak.rotation.y = -0.55;
  g.add(wall, lip, streak);
  for (let i = 0; i < bubbles; i++) { const b = mesh(ball(r * (0.08 + next() * 0.1), 16), clay('#ffffff'), [(next() - 0.5) * r, r * 0.7 + next() * (top - r * 0.9), inner * 0.82]); g.add(b); }
  return g;
}

/** Ground made of stacked layers, like an architect's model. Each hill: [x, z, half-width, half-depth, height, seed]. */
export function terrain(hills, { step = 0.12, colors, base = 0 }) {
  const g = new THREE.Group(), scale = colors.map((x) => new THREE.Color(x)), highest = Math.max(...hills.map((x) => x[4]));
  const outline = (rx, rz, seed, k) => {
    const s = new THREE.Shape(), n = 260;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, wobble = 1 + 0.05 * Math.sin(2 * a + seed + k * 0.1) + 0.035 * Math.sin(3 * a + seed * 2.3 - k * 0.07) + 0.018 * Math.sin(5 * a + seed * 4.1 + k * 0.12);
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * wobble, Math.sin(a) * rz * wobble);
    }
    s.closePath(); return s;
  };
  for (const [x, z, rx, rz, height, seed] of hills) {
    const levels = Math.round(height / step);
    for (let k = 0; k < levels; k++) {
      const y = k * step, size = Math.pow(1 - k / levels, 0.62), shape = outline(rx * size, rz * size, seed, k);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: step - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 4 });
      geometry.rotateX(-Math.PI / 2);
      const f = Math.min((y + step) / highest, 1) * (scale.length - 1), i = Math.min(Math.floor(f), scale.length - 2);
      g.add(mesh(geometry, clay(`#${scale[i].clone().lerp(scale[i + 1], f - i).getHexString()}`, 0.78), [x, base + y + 0.015, z]));
    }
  }
  /** Height of the ground at a spot, for standing things on it. */
  g.userData.top = (px, pz) => hills.reduce((best, [x, z, rx, rz, height, seed]) => {
    const levels = Math.round(height / step), a = Math.atan2(-(pz - z) / rz, (px - x) / rx), d = Math.hypot((px - x) / rx, (pz - z) / rz);
    for (let k = levels - 1; k >= 0; k--) {
      const wobble = 1 + 0.05 * Math.sin(2 * a + seed + k * 0.1) + 0.035 * Math.sin(3 * a + seed * 2.3 - k * 0.07) + 0.018 * Math.sin(5 * a + seed * 4.1 + k * 0.12);
      if (d < Math.pow(1 - k / levels, 0.62) * wobble) return Math.max(best, base + (k + 1) * step);
    }
    return best;
  }, base);
  return g;
}

export function tree(size = 1, color = '#7cc7a8', kind = 'ball') {
  const trunk = mesh(cylinder(0.022, 0.03, 0.34, 16), clay(c.chalk), [0, 0.17, 0]);
  const crown = kind === 'ball' ? [mesh(ball(0.2), clay(color, 0.8), [0, 0.46, 0])]
    : kind === 'cloud' ? [mesh(ball(0.17), clay(color, 0.8), [0, 0.46, 0]), mesh(ball(0.13), clay(color, 0.8), [-0.14, 0.38, 0.03]), mesh(ball(0.12), clay(color, 0.8), [0.14, 0.4, 0.04])]
    : [loft([[0, 0.14], [0.17, 0.14], [0.012, 0.72], [0, 0.73]], clay(color, 0.8), { square: 0, corner: 0.035, segments: 48 })];
  const g = group(trunk, ...crown); g.scale.setScalar(size); return g;
}
