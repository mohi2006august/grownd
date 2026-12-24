// Home page hero: a flask you can drip colour into, whose plant flowers into an atom.
import * as THREE from 'three';
import { growingFlask, hills, magnet, molecule, planet, palette, prepare } from './lab-objects.js';

const ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

export function createLab(canvas, { reducedMotion = false, onChange = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  prepare(renderer, scene);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

  scene.add(hills([
    [-9, -7.3, -9, 12, 6, 6, palette.sky],
    [7, -6.6, -8, 12, 6, 5, '#c9e6e0'],
    [-6.5, -7.05, -1.5, 9, 5, 5, '#9ccabb'],
    [1.5, -7.32, 0.2, 9, 6, 5, '#d3ecd9'],
    [9.5, -6.9, 1.5, 7, 5, 4, '#8cc4b4'],
  ]));

  const flask = growingFlask();
  scene.add(flask);
  const { liquidMaterial, surfaceMaterial, surface, bloom, level, inner } = flask.userData;

  const drifters = [
    [planet(), 2.75, 3.0, -1.6, 0.92, 0.7],
    [molecule(), -2.55, 1.55, -0.6, 0.72, 1.9],
    [magnet(), 2.6, 0.2, 0.3, 0.66, 3.2],
  ].map(([object, x, y, z, scale, phase]) => {
    object.scale.setScalar(scale);
    object.position.set(x, y, z);
    object.traverse((o) => { o.castShadow = false; });
    scene.add(object);
    return { object, y, phase };
  });
  drifters[2].object.rotation.set(0.1, -0.5, 2.6);

  // Bubbles inside the liquid
  const bubbleCount = 26;
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, roughness: 0.1 }), bubbleCount);
  bubbles.renderOrder = 2;
  flask.add(bubbles);
  const seeds = Array.from({ length: bubbleCount }, (_, i) => ({
    angle: i * 2.4, radius: 0.15 + ((i * 0.37) % 1) * 0.65, offset: (i * 0.618) % 1, size: 0.022 + ((i * 0.29) % 1) * 0.04,
  }));
  const matrix = new THREE.Matrix4();

  // One reusable falling drop
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1 }));
  drop.visible = false;
  flask.add(drop);

  const target = new THREE.Color(palette.aqua);
  let drops = 0, fizz = 0.25, ripple = 0, time = 0, falling = null;
  let growth = reducedMotion ? 0.86 : 0.55, open = 0.25;
  let pointerX = 0, pointerY = 0, yaw = 0, pitch = 0;
  let playing = !reducedMotion, visible = true, frame = 0, last = 0;

  const growthGoal = () => Math.min(0.86 + drops * 0.047, 1);
  const openGoal = () => (drops >= 3 ? 1 : 0.25 + drops * 0.12);

  function splash(color) {
    target.lerp(new THREE.Color(color), 0.85);
    fizz = 1; ripple = 1;
  }

  function step(dt) {
    time += dt;
    if (falling) {
      falling.speed += 9 * dt;
      drop.position.y -= falling.speed * dt;
      if (drop.position.y < level) { drop.visible = false; splash(falling.color); falling = null; }
    }
    growth = ease(growth, growthGoal(), 1.7, dt);
    open = ease(open, openGoal(), 2.4, dt);
    fizz = ease(fizz, 0.25, 0.5, dt);
    ripple = ease(ripple, 0, 2.2, dt);
    liquidMaterial.color.lerp(target, 1 - Math.exp(-2.6 * dt));
    pose();
  }

  function pose() {
    surfaceMaterial.color.copy(liquidMaterial.color).lerp(new THREE.Color('#ffffff'), 0.25);
    surface.position.y = level + Math.sin(time * 14) * ripple * 0.035;
    surface.rotation.y = Math.sin(time * 9) * ripple * 0.05;
    flask.userData.setGrowth(growth, open);
    bloom.userData.rings.forEach((r, i) => { r.userData.orbit.rotation.z = time * (0.35 + i * 0.12) + i * 2; });
    for (const d of drifters) {
      d.object.position.y = d.y + Math.sin(time * 0.55 + d.phase) * 0.13;
      d.object.rotation.y = Math.sin(time * 0.3 + d.phase) * 0.35;
    }
    seeds.forEach((s, i) => {
      const t = (s.offset + time * 0.16) % 1;
      const y = -inner * 0.85 + t * (level + inner * 0.85);
      const fit = Math.sqrt(Math.max(inner * inner - y * y, 0)) * 0.85;
      const size = s.size * Math.min(t * 6, 1) * (i / bubbleCount < fizz ? 1 : 0);
      matrix.makeScale(size, size, size).setPosition(Math.cos(s.angle + time * 0.2) * s.radius * fit, y, Math.sin(s.angle + time * 0.2) * s.radius * fit);
      bubbles.setMatrixAt(i, matrix);
    });
    bubbles.instanceMatrix.needsUpdate = true;
  }

  function draw() {
    camera.position.set(base.x + yaw * 0.7, base.y - pitch * 0.35, base.z);
    camera.lookAt(0, base.lookY, 0);
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    yaw = ease(yaw, pointerX, 3, dt); pitch = ease(pitch, pointerY, 3, dt);
    step(dt); draw(); wake();
  }
  function wake() {
    if (playing && visible && !frame) frame = requestAnimationFrame(tick);
  }
  function resume() { last = performance.now(); wake(); }

  const base = { x: 0, y: 1.7, z: 17, lookY: 1.15 };
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 700 ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const stacked = w < 860;
    drifters[1].object.visible = stacked || w >= 1240; // the molecule would sit behind the text on small laptops
    if (stacked) {
      // Text sits above, so draw the flask in the lower part of the canvas.
      const pixelsPerUnit = Math.min(w / 6.4, 74);
      Object.assign(base, { z: h / pixelsPerUnit / 0.536, lookY: 1.1 });
      camera.setViewOffset(w, h, 0, -(h / 2 - pixelsPerUnit * 2.5 - 165), w, h);
    } else {
      // Fit the full-grown plant between the header (90px) and the buttons (200px), whatever the height.
      const pixelsPerUnit = (h - 290) / 6.05;
      Object.assign(base, { z: h / pixelsPerUnit / 0.536, lookY: (h / 2 - 200) / pixelsPerUnit - 1.35 });
      camera.setViewOffset(w, h, -w * 0.215, 0, w, h);
    }
    camera.updateProjectionMatrix();
    draw();
  }

  pose();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) resume(); }).observe(canvas);
  if (!reducedMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (e) => { pointerX = (e.clientX / innerWidth) * 2 - 1; pointerY = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  }
  resize();
  resume();

  return {
    addDrop(color) {
      if (falling) { splash(falling.color); falling = null; }
      drops += 1;
      if (playing) {
        drop.material.color.set(color);
        drop.position.set(0, 2.9, 0.24); // just in front of the stem
        drop.visible = true;
        falling = { color, speed: 0.6 };
      } else {
        // Paused or reduced motion: jump straight to the result.
        splash(color);
        liquidMaterial.color.copy(target); growth = growthGoal(); open = openGoal(); ripple = 0;
        pose(); draw();
      }
      onChange(drops);
    },
    reset() {
      drops = 0; falling = null; drop.visible = false; target.set(palette.aqua);
      if (!playing) { liquidMaterial.color.copy(target); growth = growthGoal(); open = openGoal(); pose(); draw(); }
      onChange(drops);
    },
    setPlaying(value) { playing = value; if (value) resume(); },
  };
}
