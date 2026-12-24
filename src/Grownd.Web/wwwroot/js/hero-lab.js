// Home page hero. Thousands of marbles burst out of one point, swirl as a galaxy and snap together
// into objects. Scrolling turns them into a question mark, a rocket that launches, and a light bulb.
import * as THREE from 'three';
import { film, glow, hills, prepare } from './lab-objects.js';
import { createShapes } from './marbles.js';

const ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const ramp = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;

// Scroll position (0 to 1) at which each camera view is reached and held.
const cues = [[0, 0], [0.24, 1], [0.42, 1], [0.54, 2], [0.64, 2], [0.84, 3], [1, 3]];
export const nightAt = (p) => ramp(p, 0.66, 0.82);
const shapeAt = (p, chosen) => (p < 0.1 ? chosen : p < 0.46 ? 'question' : p < 0.74 ? 'rocket' : 'bulb');
const climbAt = (p, name) => (name === 'rocket' ? ramp(p, 0.645, 0.75) * 9 : 0);
const tour = ['planet', 'dna', 'volcano'];
const HOME = 1.6; // height of the marbles' centre above the scene origin

export function createLab(canvas, { reducedMotion = false, startAt = 0, onChange = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const key = prepare(renderer, scene);
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 90);
  const dayFog = new THREE.Color('#d9eef4'), nightFog = new THREE.Color('#12344d');
  scene.fog = new THREE.Fog(dayFog.clone(), 14, 40);

  scene.add(hills([
    [-12, -7.6, -14, 15, 7, 7, '#b9dfe0'],
    [10, -7.2, -12, 15, 7, 6, '#a9d6cd'],
    [-8, -7.1, -4, 11, 5, 6, '#7fbfae'],
    [1.5, -7.62, 0, 10, 6, 6, '#cfe8da'],
    [11, -7, 0.5, 8, 5, 5, '#8fcbbb'],
  ]));

  const halo = glow('#ffffff', 11, 0.75); halo.position.set(0, HOME, -3.5); halo.material.fog = false;
  const flare = glow('#dcf59a', 8, 0); flare.material.blending = THREE.AdditiveBlending; flare.material.fog = false;
  const lamp = new THREE.PointLight('#d8f58c', 0, 12, 1.5);
  scene.add(halo, flare, lamp);

  /* ---------- marbles ---------- */
  const count = canvas.clientWidth < 860 ? 1500 : 2800;
  const shapeOf = createShapes(count);
  const glowing = { uGlow: { value: 0 }, uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, glowing);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeight = instanceMatrix[3].y;');
    // Light travels up through the marbles in waves.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;\nuniform float uGlow, uTime;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * uGlow * (0.7 + 0.3 * sin(vHeight * 3.0 - uTime * 3.2));');
  };
  const marbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 13, 9), material, count);
  marbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marbles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  marbles.instanceColor.setUsage(THREE.DynamicDrawUsage);
  marbles.castShadow = marbles.receiveShadow = true;
  marbles.frustumCulled = false;
  const holder = new THREE.Group(); // leans; the marbles spin inside it
  holder.add(marbles);
  scene.add(holder);

  const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), goalPos = new Float32Array(count * 3);
  const size = new Float32Array(count), goalSize = new Float32Array(count), goalColor = new Float32Array(count * 3);
  const wait = new Float32Array(count), loops = new Float32Array(count).fill(-1);
  const matrices = marbles.instanceMatrix.array, colors = marbles.instanceColor.array;
  for (let i = 0; i < count; i++) matrices[i * 16 + 15] = 1;

  let name = '', current = null, sinceChange = 0, kick = 0;
  let pull = 30, spin = 0, angle = 0, sway = 0, climb = 0, lean = 0;

  // Hand every marble its place in the next shape. Each waits its turn, so shapes build from the ground up.
  function become(next, { force = 5, stagger = 0.75 } = {}) {
    if (next === name) return;
    const height = climbAt(progress, next), jump = climb - height;
    climb = height;
    name = next; current = shapeOf(next); sinceChange = 0; kick = force;
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += jump; // the rocket has left: its marbles now rain down from up there
      wait[i] = Math.max(stagger * ((current.position[i * 3 + 1] + 2.4) / 4.8) + Math.random() * 0.25 * stagger, 0);
      loops[i] = -1;
    }
    if (tour.includes(next)) onChange(next);
  }
  function release(i) {
    const j = i * 3;
    wait[i] = -1;
    goalPos.set(current.position.subarray(j, j + 3), j);
    goalColor.set(current.color.subarray(j, j + 3), j);
    goalSize[i] = current.size[i];
    if (!kick) return;
    const x = pos[j], z = pos[j + 2], r = Math.hypot(x, z) + 0.4;
    vel[j] += (x / r - z / r * 1.3 + Math.random() - 0.5) * kick;
    vel[j + 1] += (Math.random() - 0.3) * kick;
    vel[j + 2] += (z / r + x / r * 1.3 + Math.random() - 0.5) * kick;
  }

  const place = new THREE.Vector3(), ray = new THREE.Raycaster(), inverse = new THREE.Matrix4(), pointer = new THREE.Vector2();
  const o = ray.ray.origin, dir = ray.ray.direction;
  let touching = false, blast = 0;

  function simulate(dt) {
    const soft = 2 * Math.sqrt(pull) * 0.6, swirl = pull * 0.32;
    const reach = blast ? 2.1 : 0.75, aim = touching || blast;
    if (aim) {
      ray.setFromCamera(pointer, camera);
      ray.ray.applyMatrix4(inverse.copy(marbles.matrixWorld).invert());
    }
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      if (wait[i] >= 0 && (wait[i] -= dt) < 0) release(i);
      let scale = 1;
      if (wait[i] < 0 && current.live && i >= current.liveFrom) {
        const loop = current.live(i, time, place);
        goalPos[j] = place.x; goalPos[j + 1] = place.y; goalPos[j + 2] = place.z;
        scale = place.scale;
        if (loop !== undefined) {
          if (loop < loops[i]) { pos[j] = place.x; pos[j + 1] = place.y; pos[j + 2] = place.z; vel[j] = vel[j + 1] = vel[j + 2] = 0; }
          loops[i] = loop;
        }
      }
      const dx = goalPos[j] - pos[j], dy = goalPos[j + 1] - pos[j + 1], dz = goalPos[j + 2] - pos[j + 2];
      let ax = dx * pull - vel[j] * soft - dz * swirl, ay = dy * pull - vel[j + 1] * soft, az = dz * pull - vel[j + 2] * soft + dx * swirl;
      if (aim) {
        // Push away from the line under the pointer.
        const px = pos[j] - o.x, py = pos[j + 1] - o.y, pz = pos[j + 2] - o.z, along = px * dir.x + py * dir.y + pz * dir.z;
        const x = px - dir.x * along, y = py - dir.y * along, z = pz - dir.z * along, d = Math.hypot(x, y, z) + 0.001;
        if (d < reach) {
          const f = (1 - d / reach) / d;
          if (blast) {
            const s = f * blast * (0.6 + Math.random() * 0.8);
            vel[j] += x * s - dir.x * f * 2; vel[j + 1] += y * s; vel[j + 2] += z * s - dir.z * f * 2;
          } else { ax += x * f * 95; ay += y * f * 95; az += z * f * 95; }
        }
      }
      vel[j] += ax * dt; vel[j + 1] += ay * dt; vel[j + 2] += az * dt;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      size[i] = ease(size[i], goalSize[i] * scale, 7, dt);
      const blend = 1 - Math.exp(-4.5 * dt);
      for (let k = j; k < j + 3; k++) colors[k] += (goalColor[k] - colors[k]) * blend;
    }
    blast = 0;
  }
  function settle() {
    progress = goal;
    become(shapeAt(progress, chosen));
    kick = 0; sinceChange = 9; climb = climbAt(progress, name); angle = 0; lean = current.tilt; pull = 30;
    for (let i = 0; i < count; i++) {
      release(i);
      const j = i * 3;
      size[i] = goalSize[i];
      if (current.live && i >= current.liveFrom) {
        current.live(i, time, place);
        goalPos[j] = place.x; goalPos[j + 1] = place.y; goalPos[j + 2] = place.z; size[i] *= place.scale;
      }
    }
    pos.set(goalPos); vel.fill(0); colors.set(goalColor);
  }

  /* ---------- atmosphere ---------- */
  const skin = film();
  const soap = Array.from({ length: 10 }, (_, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12 + ((i * 0.53) % 1) * 0.26, 40, 28), skin);
    b.renderOrder = 5;
    scene.add(b);
    return { mesh: b, offset: i / 10, sway: i * 1.7, x: ((i * 0.618) % 1) * 7 - 3.5, z: ((i * 0.37) % 1) * 3 - 1 };
  });
  // One huge soap bubble races outwards when everything bursts.
  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), film());
  shock.position.y = HOME; shock.visible = false; shock.renderOrder = 6;
  scene.add(shock);

  // Dust in the light by day, fireflies by night
  const moteCount = 150;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions.set([((i * 0.618) % 1) * 18 - 9, ((i * 0.377) % 1) * 9 - 2, ((i * 0.713) % 1) * 9 - 6], i * 3);
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({
    map: halo.material.map, size: 0.1, transparent: true, depthWrite: false, opacity: 0.8, fog: false,
  }));
  scene.add(motes);
  const moteDay = new THREE.Color('#ffffff'), moteNight = new THREE.Color('#d6f28a');

  /* ---------- timeline ---------- */
  let time = 0, goal = startAt, progress = startAt; // progress is the smoothed scroll position
  let chosen = 'planet', toured = false, act = 'story', actTime = 0, shake = 0;
  let pointerX = 0, pointerY = 0, yaw = 0, pitch = 0;
  let playing = !reducedMotion, visible = true, frame = 0, last = 0;
  let views = [];

  function compress() {
    act = 'seed'; actTime = 0;
    name = 'galaxy'; current = shapeOf('galaxy');
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, h = Math.random() * 2 - 1, r = 0.42 * Math.cbrt(Math.random()), f = Math.sqrt(1 - h * h);
      pos.set([Math.cos(a) * f * r, h * r, Math.sin(a) * f * r], i * 3);
      wait[i] = -1; size[i] = 0.012; goalSize[i] = 0.05;
    }
    goalPos.set(pos); goalColor.set(current.color); colors.set(current.color);
  }
  function bang() {
    act = 'burst'; actTime = 0; shake = 1; kick = 0;
    goalPos.set(current.position); goalSize.set(current.size);
    for (let i = 0; i < count; i++) {
      const j = i * 3, r = Math.hypot(pos[j], pos[j + 1], pos[j + 2]) + 0.001, speed = 7 + Math.random() ** 2 * 22;
      for (let k = j; k < j + 3; k++) vel[k] = (pos[k] / r) * speed;
    }
    shock.visible = true;
  }

  function step(dt) {
    time += dt; actTime += dt; sinceChange += dt;
    progress = ease(progress, goal, 7, dt);
    if (act === 'seed') {
      for (let k = 0; k < pos.length; k++) goalPos[k] *= Math.exp(-2.2 * dt); // squeeze…
      pull = 90; shake = actTime * 0.18;
      if (actTime > 0.75) bang();
    } else if (act === 'burst') {
      pull = mix(1.5, 9, ramp(actTime, 0.15, 1.1));
      if (actTime > 1.75 || progress > 0.05) { act = 'story'; become(shapeAt(progress, chosen), { force: 3, stagger: 0.9 }); }
    } else {
      pull = ease(pull, 32, 2.5, dt);
      const next = shapeAt(progress, chosen);
      if (next !== name) become(next);
      else if (!toured && progress < 0.04 && sinceChange > 6.5) chosen = tour[(tour.indexOf(chosen) + 1) % tour.length];
    }
    if (act !== 'seed') shake = ease(shake, 0, 3.2, dt);
    climb = climbAt(progress, name);
    spin = ease(spin, current.spin, 1.8, dt);
    angle += spin * dt * (act === 'seed' ? 4 : 1);
    if (!current.spin) angle = ease(angle, Math.round(angle / TAU) * TAU, 3.2, dt); // turn to face us
    sway = ease(sway, current.spin ? 0 : 1, 2, dt);
    lean = ease(lean, current.tilt, 3, dt);
    simulate(dt);
    if (shock.visible) {
      shock.scale.setScalar(0.3 + (1 - Math.exp(-actTime * 1.7)) * 8);
      shock.material.opacity = 0.05 - ramp(actTime, 0.25, 1.1);
      if (act !== 'burst') shock.visible = false;
    }
  }

  function pose() {
    const night = nightAt(progress), rumble = ramp(progress, 0.62, 0.68) * (1 - ramp(progress, 0.7, 0.76));
    holder.position.set(Math.sin(time * 47) * rumble * 0.035, HOME + climb + Math.sin(time * 0.9) * 0.07, 0);
    holder.rotation.z = lean + Math.sin(time * 0.6) * 0.03;
    marbles.rotation.y = angle + Math.sin(time * 0.7) * 0.38 * sway;
    for (let i = 0; i < count; i++) {
      const m = i * 16, j = i * 3;
      matrices[m] = matrices[m + 5] = matrices[m + 10] = Math.max(size[i], 0.0001);
      matrices[m + 12] = pos[j]; matrices[m + 13] = pos[j + 1]; matrices[m + 14] = pos[j + 2];
    }
    marbles.instanceMatrix.needsUpdate = marbles.instanceColor.needsUpdate = true;

    scene.fog.color.copy(dayFog).lerp(nightFog, night);
    scene.environmentIntensity = mix(0.85, 0.3, night);
    key.intensity = mix(2.1, 0.45, night);
    halo.material.opacity = 0.75 * (1 - night);
    const lit = name === 'bulb' ? night * ramp(sinceChange, 0.7, 1.6) : 0;
    const spark = act === 'seed' ? ramp(actTime, 0, 0.75) : act === 'burst' ? 1 - ramp(actTime, 0, 0.7) : 0;
    glowing.uGlow.value = Math.max(0.06, lit * 0.72, spark * 0.8, rumble * 0.25); glowing.uTime.value = time;
    flare.position.set(0, HOME + 0.45 * lit, -0.6);
    flare.material.opacity = Math.max(lit * (0.8 + Math.sin(time * 2.1) * 0.05), spark * 0.85);
    flare.material.depthTest = !spark; // the opening flash shines over the hills; the bulb's glow stays behind it
    flare.scale.setScalar(spark ? 1.5 + spark * 4 : 8.5);
    lamp.position.set(0, HOME + 0.4, 1.6); lamp.intensity = lit * 5;
    motes.material.color.copy(moteDay).lerp(moteNight, night);
    motes.rotation.y = time * 0.012; motes.position.y = Math.sin(time * 0.2) * 0.25;

    for (const s of soap) {
      const t = (s.offset + time * 0.05) % 1;
      s.mesh.position.set(s.x + Math.sin(time * 0.7 + s.sway) * 0.25, -1.4 + t * 7.5, s.z);
      s.mesh.scale.setScalar(Math.max(Math.min(t * 7, 1) * Math.min((1 - t) * 9, 1), 0.001));
    }
  }

  function draw() {
    pose();
    let i = 0;
    while (i < cues.length - 2 && progress > cues[i + 1][0]) i++;
    const [from, a] = cues[i], [to, b] = cues[i + 1];
    const t = ramp(progress, from, to), A = views[a], B = views[b];
    const at = (k) => mix(A[k], B[k], t);
    const { width: w, height: h } = area;
    // Blend zoom by ratio, so moving in feels even all the way.
    const distance = h / (A.zoom * (B.zoom / A.zoom) ** t) / 0.536;
    // Small screens put the camera further back; keep the marbles themselves out of the haze.
    scene.fog.near = Math.max(14, distance - 2.3); scene.fog.far = scene.fog.near + 26;
    const turn = at('turn') + yaw * 0.1, tilt = at('tilt') - pitch * 0.05;
    camera.position.set(Math.sin(turn) * Math.cos(tilt) * distance, HOME + Math.sin(tilt) * distance, Math.cos(turn) * Math.cos(tilt) * distance);
    camera.lookAt(Math.sin(time * 61) * shake * 0.05, HOME + Math.sin(time * 53) * shake * 0.05, 0);
    camera.setViewOffset(w, h, (0.5 - at('left')) * w, (0.5 - at('top')) * h, w, h);
    renderer.render(scene, camera);
  }

  // If a device can't keep up, give away sharpness first, then shadows.
  let slow = 0, relief = 0;
  function watch(ms) {
    if (relief > 1 || act === 'seed' || ms > 250) return;
    slow = ease(slow, ms, 1, 0.05);
    if (slow < 23) return;
    slow = 0; relief += 1;
    if (relief === 1) resize(); else marbles.castShadow = false;
  }

  function tick(now) {
    frame = 0;
    const ms = now - last, dt = Math.min(ms / 1000, 0.04); last = now;
    watch(ms);
    yaw = ease(yaw, pointerX, 3, dt); pitch = ease(pitch, pointerY, 3, dt);
    step(dt); draw(); wake();
  }
  function wake() { if (playing && visible && !frame) frame = requestAnimationFrame(tick); }
  function resume() { last = performance.now(); wake(); }

  const area = { width: 0, height: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    Object.assign(area, { width: w, height: h });
    renderer.setPixelRatio(relief ? 1 : Math.min(window.devicePixelRatio, w < 700 ? 1.75 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // zoom = pixels per scene unit. left/top = where on screen the marbles' centre lands.
    if (w < 860) {
      // The marbles get whatever room the text leaves above the controls.
      const text = canvas.parentElement.querySelector('.hero-text');
      const from = text.offsetTop + text.offsetHeight, room = h - 172 - from;
      views = [
        { zoom: Math.max(28, Math.min(w / 5.4, room / 4.7)), left: 0.5, top: (from + room / 2) / h, turn: 0, tilt: 0.1 },
        { zoom: Math.min(w / 4.4, h * 0.115), left: 0.5, top: 0.4, turn: -0.35, tilt: 0.05 },
        { zoom: Math.min(w / 4, h * 0.125), left: 0.5, top: 0.6, turn: 0.45, tilt: -0.05 },
        { zoom: Math.min(w / 4.4, h * 0.108), left: 0.5, top: 0.655, turn: 0, tilt: -0.04 },
      ];
    } else {
      views = [
        { zoom: Math.min((h - 270) / 4.8, w * 0.096), left: 0.715, top: 0.5 - 45 / h, turn: 0, tilt: 0.12 },
        { zoom: h * 0.168, left: 0.7, top: 0.53, turn: -0.4, tilt: 0.05 },
        { zoom: h * 0.17, left: 0.29, top: 0.53, turn: 0.5, tilt: -0.06 },
        { zoom: h * 0.14, left: 0.5, top: 0.4, turn: 0, tilt: -0.05 },
      ];
    }
    camera.updateProjectionMatrix();
    draw();
  }

  shapeOf(shapeAt(startAt, chosen));
  if (reducedMotion) settle();
  else if (startAt < 0.05) compress();
  else { settle(); }
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) resume(); }).observe(canvas);

  // Work out the other shapes while nothing else is happening.
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 300));
  const queue = ['question', 'dna', 'volcano', 'rocket', 'bulb'];
  const prepareNext = () => { if (queue.length) { shapeOf(queue.shift()); idle(prepareNext); } };
  setTimeout(() => idle(prepareNext), reducedMotion ? 0 : 3200);

  const stage = canvas.parentElement;
  const aimAt = (e) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
  };
  if (!reducedMotion) {
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      stage.addEventListener('pointermove', (e) => { aimAt(e); touching = true; pointerX = pointer.x; pointerY = -pointer.y; }, { passive: true });
      stage.addEventListener('pointerleave', () => { touching = false; });
    }
    stage.addEventListener('click', (e) => { if (!e.target.closest('a, button')) { aimAt(e); blast = 13; } });
  }
  resume();

  return {
    scrollTo(value) {
      goal = value;
      if (!playing) { settle(); draw(); }
    },
    choose(next) {
      toured = true; chosen = next;
      if (!playing) { settle(); draw(); }
    },
    setPlaying(value) {
      playing = value;
      if (value) resume();
      else if (act !== 'story') { act = 'story'; shock.visible = false; shake = 0; settle(); draw(); }
    },
  };
}
