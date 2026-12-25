// Offline picture studio. Each picture is the average of many renders, every one lit from slightly
// different directions, which gives soft shadows and dark creases that would be far too slow to do live.
import * as THREE from 'three';

// Reflections come from the studio environment. Diffuse light comes only from the shadow-casting lights below.
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps
  .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += getIBLIrradiance( geometryNormal ) * 0.12;');

// Shiny surfaces reflect the studio panels. Without this, each of the many small lights would leave its own white speck.
THREE.ShaderChunk.lights_physical_pars_fragment = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace('clearcoatSpecularDirect +=', 'clearcoatSpecularDirect += 0.0 *')
  .replace('reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += step( 0.45, material.roughness ) * irradiance *');

const SKY_LIGHTS = 3;
const fract = (x) => x - Math.floor(x);

const looks = {
  day: {
    dome: ['#c9e6f3', '#ffffff', '#9fcfc1'], domePower: 0.62, panels: 1, reflect: 0.8,
    key: { from: [-0.62, 0.86, 0.66], color: '#fffdf2', power: 2.25, spread: 0.13 },
    sky: { color: '#ebf5fb', power: 1.62 }, fill: ['#ffffff', 0.62], bounce: ['#d3eee4', 0.72], exposure: 1, bloom: 0,
  },
  night: {
    dome: ['#17405c', '#2c6d7d', '#0c3040'], domePower: 0.5, panels: 0.16, reflect: 0.9,
    key: { from: [0.62, 0.78, 0.42], color: '#b4c6f6', power: 0.95, spread: 0.12 },
    sky: { color: '#4d8fb4', power: 0.66 }, fill: ['#5b8fb0', 0.12], bounce: ['#1f7c7c', 0.42], exposure: 1, bloom: 0.85,
  },
};

// A photo studio to reflect: a soft dome with large light panels.
function environment({ dome, domePower, panels }) {
  const scene = new THREE.Scene(), g = new THREE.SphereGeometry(20, 64, 48);
  const [top, horizon, floor] = dome.map((c) => new THREE.Color(c)), colors = [], c = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) {
    const y = g.attributes.position.getY(i) / 20;
    c.copy(horizon).lerp(y > 0 ? top : floor, Math.min(Math.abs(y) * 1.7, 1)).multiplyScalar(domePower);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, power) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(power * panels), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); scene.add(p);
  };
  panel(8, 12, -12, 7, 9, 6); panel(2.2, 14, 13, 4, 6, 6); panel(12, 7, 0, 15, 0, 3.2); panel(3, 10, 8, 2, -13, 4);
  return scene;
}

const quad = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
  uniforms, fragmentShader: `varying vec2 vUv; ${fragmentShader}`,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  depthTest: false, depthWrite: false, ...extra,
});

export function createStudio(renderer) {
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0, 0);
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) throw new Error('This graphics chip cannot average float images');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environments = Object.fromEntries(Object.entries(looks).map(([name, look]) => [name, pmrem.fromScene(environment(look), 0, 0.1, 100, { size: 512 }).texture]));

  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const pass = (material, target) => { screen.material = material; renderer.setRenderTarget(target); renderer.render(screen, flat); };
  const add = quad('uniform sampler2D map; uniform float weight; void main() { gl_FragColor = texture2D(map, vUv) * weight; }',
    { map: { value: null }, weight: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const bright = quad('uniform sampler2D map; void main() { vec4 c = texture2D(map, vUv); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c.rgb * smoothstep(0.75, 1.6, l), 1.0); }', { map: { value: null } });
  const blur = quad(`uniform sampler2D map; uniform vec2 dir; void main() { vec4 s = vec4(0.0); float t = 0.0;
    for (int i = -14; i <= 14; i++) { float w = exp(-float(i * i) / 72.0); s += texture2D(map, vUv + dir * float(i)) * w; t += w; } gl_FragColor = s / t; }`, { map: { value: null }, dir: { value: new THREE.Vector2() } });
  const develop = quad(`uniform sampler2D map, glowA, glowB; uniform float exposure, bloom;
    vec3 neutral(vec3 c) { // Khronos PBR Neutral: keeps brand colours true
      float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
      float peak = max(c.r, max(c.g, c.b)); if (peak < 0.76) return c;
      float d = 1.0 - 0.76, p = 1.0 - d * d / (peak + d - 0.76); c *= p / peak;
      return mix(c, vec3(p), 1.0 - 1.0 / (0.15 * (peak - p) + 1.0));
    }
    float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec4 c = texture2D(map, vUv);
      vec3 halo = max((texture2D(glowA, vUv).rgb * 0.55 + texture2D(glowB, vUv).rgb * 0.75) * bloom - 0.028, 0.0); // the glow ends before the picture does
      float a = clamp(c.a, 0.0, 1.0), spill = clamp(max(halo.r, max(halo.g, halo.b)), 0.0, 1.0) * (1.0 - a);
      vec3 rgb = c.rgb + halo; a += spill;
      rgb = neutral(rgb / max(a, 1e-4) * exposure);
      rgb = mix(rgb * 12.92, 1.055 * pow(max(rgb, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, rgb));
      rgb += (noise(gl_FragCoord.xy) - 0.5) / 255.0;
      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * a, a);
    }`, { map: { value: null }, glowA: { value: null }, glowB: { value: null }, exposure: { value: 1 }, bloom: { value: 0 } });

  // Takes one picture. scale = pixels per unit. lamps = how bright the windows are after dark (0 is off). Returns the cropped canvas, and where the object's origin landed in it.
  async function shoot(object, { scale = 200, tilt = 10, look = 'day', lamps = 1, passes = 64, margin = 0.25, floor = null, crop = true, frame = null } = {}) {
    const L = looks[look], scene = new THREE.Scene();
    scene.environment = environments[look]; scene.environmentIntensity = L.reflect;
    scene.add(object);
    object.traverse((o) => {
      if (o.userData.only) o.visible = o.userData.only === look;
      for (const m of [o.material].flat()) if (m?.userData.night) { const lit = m.userData.night; m.emissive.set(lit.color); m.emissiveIntensity = look === 'night' ? lit.power * lamps : (lit.day ?? 0); }
    });
    scene.updateMatrixWorld(true);

    // Frame it: an orthographic camera, so pictures taken separately still line up side by side.
    const camera = new THREE.OrthographicCamera(), t = THREE.MathUtils.degToRad(tilt), toCamera = new THREE.Vector3(0, Math.sin(t), Math.cos(t));
    const bounds = new THREE.Box3().setFromObject(object, true), ball = bounds.getBoundingSphere(new THREE.Sphere());
    camera.position.copy(toCamera).multiplyScalar(ball.radius * 3 + 10).add(ball.center); camera.lookAt(ball.center); camera.updateMatrixWorld();
    const inverse = camera.matrixWorldInverse, corner = new THREE.Vector3(), box = new THREE.Box2();
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).applyMatrix4(inverse);
      box.expandByPoint(new THREE.Vector2(corner.x, corner.y));
    }
    if (frame) { corner.set(0, 0, 0).applyMatrix4(inverse); box.set(new THREE.Vector2(corner.x + frame[0], corner.y + frame[1]), new THREE.Vector2(corner.x + frame[2], corner.y + frame[3])); } else box.expandByScalar(margin);
    const w = Math.round((box.max.x - box.min.x) * scale), h = Math.round((box.max.y - box.min.y) * scale);
    Object.assign(camera, { left: box.min.x, right: box.min.x + w / scale, bottom: box.min.y, top: box.min.y + h / scale, near: 0.1, far: ball.radius * 6 + 40 });

    const size = ball.radius > 9 ? 4096 : 2048;
    const lamp = () => {
      const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0006; l.shadow.normalBias = (ball.radius / size) * 3;
      Object.assign(l.shadow.camera, { left: -ball.radius, right: ball.radius, top: ball.radius, bottom: -ball.radius, near: 0.1, far: ball.radius * 5 });
      l.target.position.copy(ball.center); scene.add(l, l.target); return l;
    };
    const key = lamp(), skies = Array.from({ length: SKY_LIGHTS }, lamp);
    key.color.set(L.key.color); key.intensity = L.key.power;
    // A dome of even brightness lights a level surface with power = pi * radiance, and each random direction stands for 2 pi / n of it.
    skies.forEach((s) => { s.color.set(L.sky.color); s.intensity = (L.sky.power * 2) / SKY_LIGHTS; });
    const fill = new THREE.DirectionalLight(...L.fill); fill.position.copy(toCamera).add(new THREE.Vector3(0.25, 0, 0)).multiplyScalar(10).add(ball.center); fill.target.position.copy(ball.center);
    scene.add(fill, fill.target, new THREE.HemisphereLight('#000000', ...L.bounce));

    // The floor is invisible apart from the shade that falls on it.
    let shade = null;
    if (floor) {
      shade = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      shade.envMap = null;
      const uniforms = { uFull: { value: 1 }, uTint: { value: new THREE.Color(floor.color ?? (look === 'night' ? '#031420' : '#0d4a52')) }, uDark: { value: floor.dark ?? 0.62 } };
      shade.userData.uniforms = uniforms;
      shade.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        s.fragmentShader = 'uniform float uFull; uniform vec3 uTint; uniform float uDark;\n' + s.fragmentShader
          .replace('#include <opaque_fragment>', 'float a = uDark * clamp(1.0 - dot(reflectedLight.directDiffuse, vec3(0.3333)) / uFull, 0.0, 1.0); gl_FragColor = vec4(uTint * a, a);')
          .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
      };
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(ball.radius * 8, ball.radius * 8), shade);
      ground.rotation.x = -Math.PI / 2; ground.position.y = floor.y ?? 0; ground.receiveShadow = true; ground.renderOrder = -5; scene.add(ground);
    }

    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
    const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.setRenderTarget(sum); renderer.clear();
    const forward = new THREE.Vector3(...L.key.from).normalize(), side = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, forward);
    const place = (light, d) => light.position.copy(d).multiplyScalar(ball.radius * 2.5).add(ball.center), d = new THREE.Vector3();
    renderer.autoClear = true;
    for (let i = 0; i < passes; i++) {
      const u = fract(0.5 + i * 0.7548776662), v = fract(0.5 + i * 0.5698402910);
      const r = Math.sqrt(u) * L.key.spread, a = v * Math.PI * 2;
      place(key, d.copy(forward).addScaledVector(side, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).normalize());
      let full = key.color.g * key.intensity * d.y;
      skies.forEach((s, k) => {
        const n = i * SKY_LIGHTS + k, y = fract(0.5 + n * 0.7548776662), turn = fract(0.5 + n * 0.5698402910) * Math.PI * 2, e = Math.sqrt(1 - y * y);
        place(s, d.set(Math.cos(turn) * e, Math.max(y, 0.02), Math.sin(turn) * e)); full += s.color.g * s.intensity * d.y;
      });
      if (shade) shade.userData.uniforms.uFull.value = (full + fill.color.g * fill.intensity * toCamera.y) / Math.PI;
      // Wobble the camera by under a pixel each time, which smooths every edge.
      const jx = fract(0.5 + i * 0.8191725134) + fract(0.5 + i * 0.6710436067) - 1, jy = fract(0.5 + i * 0.5497004779) + fract(0.31 + i * 0.7320508075) - 1;
      camera.setViewOffset(w, h, jx * 0.85, jy * 0.85, w, h);
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.autoClear = false; add.uniforms.map.value = target.texture; add.uniforms.weight.value = 1 / passes; pass(add, sum); renderer.autoClear = true;
      if (i % 8 === 7) await new Promise((done) => setTimeout(done));
    }

    const glows = [];
    if (L.bloom) for (const [shrink, reach] of [[4, 1], [8, 1.6]]) {
      const [gw, gh] = [Math.ceil(w / shrink), Math.ceil(h / shrink)], make = () => new THREE.WebGLRenderTarget(gw, gh, { type: THREE.HalfFloatType, depthBuffer: false });
      const a = make(), b = make(); bright.uniforms.map.value = sum.texture; pass(bright, a);
      blur.uniforms.map.value = a.texture; blur.uniforms.dir.value.set(reach / gw, 0); pass(blur, b);
      blur.uniforms.map.value = b.texture; blur.uniforms.dir.value.set(0, reach / gh); pass(blur, a);
      b.dispose(); glows.push(a);
    }
    Object.assign(develop.uniforms.exposure, { value: L.exposure }); develop.uniforms.bloom.value = L.bloom;
    develop.uniforms.map.value = sum.texture; develop.uniforms.glowA.value = glows[0]?.texture ?? null; develop.uniforms.glowB.value = glows[1]?.texture ?? null;
    develop.blending = THREE.NoBlending; pass(develop, null);

    const canvas = document.createElement('canvas'), context = canvas.getContext('2d', { willReadFrequently: true });
    canvas.width = w; canvas.height = h; context.drawImage(renderer.domElement, 0, 0);
    corner.set(0, 0, 0).applyMatrix4(inverse);
    let origin = [(corner.x - camera.left) * scale, (camera.top - corner.y) * scale], cut = [0, 0, w, h];
    if (crop) {
      const { data } = context.getImageData(0, 0, w, h); let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      cut = [Math.max(x0 - 2, 0), Math.max(y0 - 2, 0), Math.min(x1 + 3, w), Math.min(y1 + 3, h)];
      const copy = context.getImageData(cut[0], cut[1], cut[2] - cut[0], cut[3] - cut[1]);
      canvas.width = copy.width; canvas.height = copy.height; context.putImageData(copy, 0, 0);
    }
    // Where named points on the object ended up, in units from the picture's top left corner.
    const marks = {}, m = new THREE.Vector3();
    for (const [name, point] of Object.entries(object.userData.marks ?? {})) { m.copy(point).applyMatrix4(object.matrixWorld).applyMatrix4(inverse); marks[name] = [((m.x - camera.left) * scale - cut[0]) / scale, ((camera.top - m.y) * scale - cut[1]) / scale].map((n) => +n.toFixed(3)); }
    [target, sum, ...glows].forEach((x) => x.dispose());
    [key, ...skies].forEach((l) => l.shadow.map?.dispose());
    scene.remove(object);
    return { canvas, width: canvas.width / scale, height: canvas.height / scale, origin: [(origin[0] - cut[0]) / scale, (origin[1] - cut[1]) / scale], frame: [(cut[0] - origin[0]) / scale, (origin[1] - cut[3]) / scale, (cut[2] - origin[0]) / scale, (origin[1] - cut[1]) / scale], ...(object.userData.marks && { marks }) };
  }
  return { shoot };
}
