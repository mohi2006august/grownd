// Every picture the site uses: what to draw, how big, and in which light.
// scale = pixels per unit (one unit is about 100 pixels on a laptop, so 200 is sharp on most screens).
import * as city from './city.js';
import * as hills from './hills.js';
import * as crew from './crew.js';
import { c } from './kit.js';

// looks: `day`; `dark`, after dusk with every lamp off; `lights`, a clear layer holding only what the lamps add; `night`, dark with the lamps on.
const dusk = ['day', 'dark', 'lights'], shade = ['day', 'night'];
export const pictures = {
  // The ground: [left, bottom, right, top] of each strip in units, measured from its middle.
  'city/far': { make: hills.far, scale: 90, looks: dusk, tilt: 4, frame: [-18, -0.9, 26, 2.9] },
  'city/middle': { make: hills.middle, scale: 105, looks: shade, tilt: 13, frame: [-18, -1.35, 26, 2.3] },
  'city/near': { make: hills.near, scale: 113, looks: shade, tilt: 13, frame: [-18, -2.3, 26, 2.6] },
  // The same ground for phones, which see only its middle: [left, top, right, bottom] of the cut, as shares of the whole picture. The team page uses it, without what lies below the hill.
  'city/far-narrow': { make: hills.far, scale: 90, tilt: 4, frame: [-18, -0.9, 26, 2.9], cut: [0.30682, 0, 0.64773, 1] },
  'city/middle-narrow': { make: hills.middle, scale: 105, tilt: 13, frame: [-18, -1.35, 26, 2.3], cut: [0.30682, 0, 0.64773, 1] },
  'city/near-narrow': { make: hills.near, scale: 113, tilt: 13, frame: [-18, -2.3, 26, 2.6], cut: [0.30682, 0, 0.64773, 0.559] },
  // Landmarks. The camera goes closest to the power station and the rocket.
  'city/power': { make: city.powerStation, scale: 215, looks: dusk },
  'city/rocket': { make: city.rocketTower, scale: 205, looks: dusk },
  'city/clock': { make: city.clock, scale: 165, looks: dusk },
  'city/shard': { make: city.shard, scale: 150, looks: dusk },
  'city/wheel-ring': { make: city.wheelRing, scale: 170, tilt: 0, looks: dusk, frame: [-1.95, -1.95, 1.95, 1.95] },
  'city/wheel-legs': { make: city.wheelLegs, scale: 170, tilt: 0, looks: shade },
  'city/pod-teal': { make: () => city.wheelPod(c.teal), scale: 200 },
  'city/pod-lime': { make: () => city.wheelPod(c.lime), scale: 200 },
  'city/pod-periwinkle': { make: () => city.wheelPod(c.periwinkle), scale: 200 },
  'city/pod-aqua': { make: () => city.wheelPod(c.aqua), scale: 200 },
  'city/bridge': { make: city.bridge, scale: 145, looks: dusk },
  'city/observatory': { make: city.observatory, scale: 140, looks: dusk },
  'city/school': { make: city.school, scale: 140, looks: dusk },
  // Things that move.
  'city/bus': { make: city.bus, scale: 100, looks: shade },
  'city/boat': { make: city.boat, scale: 100, looks: shade },
  'city/balloon': { make: city.balloon, scale: 130, looks: dusk },
  'city/cloud-a': { make: () => city.cloud(1), scale: 120 },
  'city/cloud-b': { make: () => city.cloud(4), scale: 120 },
  'city/moon': { make: city.moon, scale: 130, tilt: 0 },
  'city/drop-teal': { make: () => city.drop('teal'), scale: 200, tilt: 0 },
  'city/drop-lime': { make: () => city.drop('lime'), scale: 200, tilt: 0 },
  'city/mixing': { make: (_, t) => city.mixing(t), scale: 160, tilt: 0, frame: [-1.05, -0.75, 1.05, 0.75], frames: 36, columns: 6 },
  'city/puff': { make: () => city.puff(2), scale: 140 },
  'city/flame': { make: city.flame, scale: 160 },
  'city/burst-lime': { make: () => city.burst(c.lime, c.mint), scale: 130, tilt: 0, looks: ['night'] },
  'city/burst-aqua': { make: () => city.burst(c.aqua, c.periwinkle), scale: 130, tilt: 0, looks: ['night'] },
  // The crew on the team page, in layers that fit together.
  ...Object.fromEntries(['explorer', 'maker', 'dreamer'].flatMap((who) => [
    [`crew/${who}-wave`, { make: () => crew.wave(who), scale: 190, tilt: 3 }],
    [`crew/${who}-body`, { make: () => crew.body(who), scale: 190, tilt: 3 }],
    [`crew/${who}-helmet`, { make: () => crew.helmet(who), scale: 190, tilt: 3 }],
    [`crew/${who}-window`, { make: () => crew.photoWindow(who), scale: 200, tilt: 0 }],
  ])),
  'crew/shine': { make: crew.shine, scale: 140, tilt: 3 },
  'crew/visor': { make: crew.visor, scale: 140, tilt: 3 },
  'crew/propeller': { make: crew.propeller, scale: 190, tilt: 12 },
  'crew/balloon-lime': { make: () => crew.balloon(c.lime), scale: 150, tilt: 3 },
  'crew/balloon-aqua': { make: () => crew.balloon(c.aqua), scale: 150, tilt: 3 },
  'crew/balloon-periwinkle': { make: () => crew.balloon(c.periwinkle), scale: 150, tilt: 3 },
  'crew/paper-plane': { make: crew.paperPlane, scale: 170, tilt: 3 },
  'crew/ring-back': { make: () => crew.ring(false), scale: 180, tilt: 3 },
  'crew/ring-front': { make: () => crew.ring(true), scale: 180, tilt: 3 },
  'crew/moon-lime': { make: () => crew.moon(c.lime), scale: 170, tilt: 3 },
  'crew/moon-aqua': { make: () => crew.moon(c.aqua), scale: 170, tilt: 3 },
  'crew/planet': { make: crew.planet, scale: 130, tilt: 89.9 },
  'crew/cloud': { make: () => city.cloud(2), scale: 330 },
};
