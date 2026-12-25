// The ground. Hills are stacks of thin layers, like an architect's model, with small trees standing on them.
// Each strip runs from x = -18 to x = 26, with x = 0 at the middle of the page. The camera travels to the right, so there is more of it there.
// The city stands between x = 1 and x = 12, so the ground rises there.
import { THREE, c, clay, lit, box, ball, at, loft, extrude, terrain, tree, random, mesh, group, rod, tube } from './kit.js';

// Stands trees on the ground at random spots: [from x, to x, from z, to z, how many, size, kinds].
function plant(land, spots, colors, seed) {
  const g = new THREE.Group(), next = random(seed * 991);
  for (const [x0, x1, z0, z1, count, size, kinds] of spots) for (let i = 0; i < count; i++) {
    const x = x0 + next() * (x1 - x0), z = z0 + next() * (z1 - z0), y = land.userData.top(x, z);
    g.add(at(tree(size * (0.75 + next() * 0.6), colors[Math.floor(next() * colors.length)], kinds[Math.floor(next() * kinds.length)]), x, y - 0.02, z));
  }
  return g;
}

/** Far away: pale blocks fading into the sky. */
export function far(look) {
  const g = new THREE.Group(), next = random(17), night = look === 'night';
  const shades = (night ? ['#5f95ae', '#5689a3', '#6aa0b6'] : ['#dcecf3', '#e6f1f6', '#d3e7f0']).map((x) => clay(x, 0.9)), glow = lit(night ? '#1d4f68' : '#cfe4ee', '#cfe9b8', 0.5);
  for (let i = 0; i < 128; i++) {
    const x = -18.4 + i * 0.36 + next() * 0.2, rise = Math.max(0, Math.min((x + 1) / 7, 1)), h = 0.45 + next() * 0.7 + rise * next() * 1.3, w = 0.3 + next() * 0.34, shade = shades[Math.floor(next() * 3)], z = next() * 1.2, kind = next();
    if (kind < 0.16) g.add(at(loft([[0, 0], [w * 0.5, 0], [w * 0.5, h * 0.7], [w * 0.36, h * 0.86], [0.01, h], [0, h]], shade, { square: 0, corner: 0.05, segments: 36 }), x, 0, z));
    else if (kind < 0.24) g.add(at(loft([[0, 0], [w * 0.55, 0], [w * 0.5, h * 0.6], [0.02, h * 1.5], [0, h * 1.5]], shade, { corner: 0.02, segments: 40 }), x, 0, z));
    else { g.add(at(mesh(box(w, h, 0.4, 0.03), shade), x, h / 2, z)); if (kind > 0.42) for (let j = 0; j < h / 0.2 - 1; j++) for (let k = 0; k < 2; k++) if (next() < 0.45) g.add(mesh(box(w * 0.22, 0.06, 0.02, 0.004), glow, [x + (k - 0.5) * w * 0.42, 0.18 + j * 0.2, z + 0.2])); }
  }
  g.add(mesh(box(50, 1.4, 2, 0.02), shades[0], [4, -0.66, 0.8])); return g;
}

/** The middle ground, with the river in front of it. */
export function middle(look) {
  const night = look === 'night';
  const land = terrain([[-16, 0, 5, 1.9, 0.96, 2.3], [-10.6, 0, 5.4, 1.9, 0.72, 1.4], [-5, 0.2, 4.6, 1.7, 0.48, 2.7], [0.2, 0.1, 4, 1.7, 0.84, 5.2], [5.4, 0, 4.8, 2, 1.44, 3.9], [11, 0, 4.6, 2, 1.2, 0.6], [16.2, 0, 5, 1.9, 0.96, 4.4], [21.9, 0.1, 4.6, 1.8, 1.08, 1.8], [27.2, 0, 5, 1.9, 0.84, 3.1]], { step: 0.12, colors: night ? ['#4f9c95', '#5fae9f', '#7ec4b0', '#97d2bd'] : ['#8fd0bd', '#a9dccb', '#c6e9dc', '#e2f4ec'] });
  const greens = night ? ['#4a9c84', '#5cae92', '#3f8a7a'] : ['#79c5a9', '#94d3b6', '#bce5ad', '#5fb497'];
  const river = mesh(new THREE.PlaneGeometry(56, 9), new THREE.MeshPhysicalMaterial({ color: night ? '#2f86a6' : '#a3dfe8', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }), [4, 0.03, 4.9], [-Math.PI / 2, 0, 0]);
  const ripples = new THREE.Group(), next = random(63), line = clay(night ? '#7cc3d4' : '#e6f8fb', 0.5);
  for (let i = 0; i < 96; i++) ripples.add(mesh(box(0.3 + next() * 1.1, 0.012, 0.05, 0.006), line, [i < 78 ? -18.6 + next() * 37.2 : 18.6 + next() * 8, 0.04, 2.0 + next() * 3.4]));
  return group(land, river, ripples, plant(land, [[-18.5, -13, -0.2, 1, 15, 0.7, ['ball', 'cone', 'cloud']], [-13, -7.6, -0.2, 1, 15, 0.62, ['ball', 'cone', 'cloud']], [-7.4, -2, 0.2, 1.2, 10, 0.56, ['ball', 'cloud']], [-1.8, 2.4, 0.1, 1.2, 12, 0.75, ['ball', 'cone']], [2.6, 8.4, 0, 1.3, 22, 0.9, ['ball', 'cone', 'cloud']], [8.4, 13, 0, 1.2, 14, 0.9, ['ball', 'cone', 'cloud']], [13, 18.5, 0, 1.2, 15, 0.8, ['ball', 'cone', 'cloud']], [18.5, 26.5, 0, 1.2, 20, 0.8, ['ball', 'cone', 'cloud']]], greens, 5));
}

/** The near bank, cut open at the front so the layers of the ground show. It dips on the left, where the river is. */
export function near(look) {
  const night = look === 'night', front = 2.5, left = -19, right = 27;
  const land = terrain([[-16, 0, 5, 1.8, 0.72, 5.3], [-10.4, 0.3, 4.8, 1.7, 0.6, 2.2], [-3.4, 1.5, 5, 1.2, 0.24, 0.7], [2.6, 0.5, 4.4, 1.8, 0.72, 4.4], [7.2, 0, 4.8, 2.1, 1.2, 6.1], [11.6, 0.1, 4.4, 1.9, 0.96, 3.3], [16.4, 0, 4.8, 1.9, 0.84, 1.7], [21.8, 0.1, 4.8, 1.8, 0.96, 4.1], [27.4, 0, 5, 1.9, 0.72, 2.6]], { step: 0.12, colors: night ? ['#2f8d8a', '#3f9f95', '#56b2a0', '#74c4ac'] : ['#168A87', '#2f9f93', '#5cb9a2', '#8fd2b6'] });
  const greens = night ? ['#3b8f7a', '#4da088', '#2c7c74'] : ['#39836C', '#4f9f82', '#a4d98f', '#C9E76F', '#2f8f86'], next = random(29);
  const g = group(land, mesh(box(right - left, 0.5, 2.1, 0.02), clay(night ? '#2f8d8a' : '#168A87', 0.78), [(left + right) / 2, -0.23, front - 1.05]));
  g.add(plant(land, [[-18.5, -13, 0.1, 1.5, 13, 0.85, ['ball', 'cone', 'cloud']], [-12.8, -7, 0.2, 1.5, 12, 0.8, ['ball', 'cone', 'cloud']], [-6.2, -1.4, 1.5, 2.2, 6, 0.7, ['ball', 'cloud']], [0.2, 4.6, 1.1, 2, 8, 0.85, ['ball', 'cone', 'cloud']], [4.8, 9, 0.7, 1.8, 11, 1.05, ['ball', 'cone', 'cloud']], [9, 13, 0.8, 1.8, 9, 0.95, ['ball', 'cone', 'cloud']], [13.2, 18.5, 0.1, 1.5, 15, 1, ['ball', 'cone', 'cloud']], [18.6, 26.5, 0.1, 1.5, 19, 0.95, ['ball', 'cone', 'cloud']]], greens, 9));
  // The cut face: wavy bands of soil, with things to find in them.
  const bands = night ? ['#2f8f7c', '#2a7f8e', '#2a6d8a', '#24587a'] : ['#39836C', '#1f7f86', '#2b6d8a', '#1d5070', '#102F46'], base = night ? '#1b4663' : '#102F46';
  [...bands.slice(0, 4), base].forEach((color, i) => {
    const s = new THREE.Shape(), top = (x) => 0.02 - i * 0.3 + (i ? 0.055 * Math.sin(x * 0.9 + i * 2.1) + 0.035 * Math.sin(x * 2.3 + i) : 0); s.moveTo(left, -3);
    for (let x = left; x <= right; x += 0.1) s.lineTo(x, top(x)); s.lineTo(right, -3); s.closePath();
    g.add(mesh(extrude(s, 0.08, 0.02), clay(color, 0.82), [0, 0, front + i * 0.05]));
  });
  const pebble = [c.mint, c.pale, c.periwinkle, c.aqua].map((x) => clay(night ? new THREE.Color(x).multiplyScalar(0.8).getStyle() : x, 0.7));
  for (let i = 0; i < 160; i++) { const r = 0.025 + next() * 0.05, row = 1 + Math.floor(next() * 4), stone = mesh(ball(r, 20), pebble[Math.floor(next() * 4)], [i < 132 ? -19 + next() * 38 : 19 + next() * 8, -0.16 - row * 0.3 + next() * 0.2, front + 0.1 + row * 0.05]); stone.scale.set(1 + next() * 0.7, 0.8, 0.6); stone.rotation.z = next(); g.add(stone); }
  // Ammonites, and roots reaching down from the trees.
  for (const [x, y, size] of [[-13.6, -1.0, 0.9], [-7.6, -0.72, 1], [-1.4, -1.0, 0.8], [2.3, -0.74, 0.9], [6.2, -1.04, 1.15], [9.8, -0.7, 0.9], [14.4, -0.98, 1], [18.9, -0.74, 0.9], [23.3, -1.02, 1.05]]) {
    const shell = tube(Array.from({ length: 70 }, (_, i) => { const a = i * 0.2, r = 0.012 * Math.exp(a * 0.19); return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.028, clay(night ? '#bcd3dd' : c.chalk, 0.6), 240); shell.scale.setScalar(size * 1.35); g.add(at(shell, x, y, front + 0.34));
  }
  const root = clay(night ? '#8fc9b4' : '#a8dccb', 0.7);
  for (const x of [-17, -14.6, -11.8, -9.3, -5.2, -2.6, 1.1, 3.8, 5.1, 7.4, 8.8, 11, 13.2, 15.7, 17.2, 19.6, 21.4, 23.9, 25.6]) for (let k = 0; k < 5; k++) {
    const lean = (k - 2) * 0.13 + (next() - 0.5) * 0.08, deep = 0.3 + next() * 0.45, sway = () => (next() - 0.5) * 0.09, z = front + 0.1;
    const path = [[x + lean * 0.15, 0.02, z], [x + lean * 0.6 + sway(), -deep * 0.35, z + 0.05], [x + lean * 1.2 + sway(), -deep * 0.7, z + 0.1], [x + lean * 1.6 + sway(), -deep, z + 0.15]];
    path.forEach(([px, py, pz], i) => { if (i) { const q = path[i - 1], r = 0.017 - i * 0.0036; g.add(rod(q, [px, py, pz], r, root), at(mesh(ball(r, 10), root), px, py, pz)); } });
  }
  return g;
}
