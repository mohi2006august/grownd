// Every picture the site uses: what to draw, how big, and in which light. The landmarks, and most of what moves, are in the film at the top of the home page. Of the city, the site itself shows only the ground and the moon.
// scale = pixels per unit (one unit is about 100 pixels on a laptop, so 200 is sharp on most screens).
import * as city from './city.js';
import * as hills from './hills.js';
import * as crew from './crew.js';
import * as worlds from './worlds.js';
import * as themes from './themes.js';
import { c } from './kit.js';

// looks: `day`; `dark`, after dusk with every lamp off; `lights`, a clear layer holding only what the lamps add; `night`, dark with the lamps on.
const dusk = ['day', 'dark', 'lights'], shade = ['day', 'night'];
export const pictures = {
  // The ground: [left, bottom, right, top] of each strip in units, measured from its middle.
  'city/far': { make: hills.far, scale: 90, looks: dusk, tilt: 4, frame: [-18, -0.9, 26, 2.9] },
  'city/middle': { make: hills.middle, scale: 105, looks: shade, tilt: 13, frame: [-18, -1.35, 26, 2.3] },
  'city/near': { make: hills.near, scale: 113, looks: shade, tilt: 13, frame: [-18, -2.3, 26, 2.6] },
  // The same ground for phones, which see only its middle: [left, top, right, bottom] of the cut, as shares of the whole picture.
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
  // The four islands, and what goes with them.
  'worlds/lab': { make: () => worlds.workshop(), scale: 190, tilt: 24, looks: shade },
  'worlds/lab-phone': { make: () => worlds.workshop(), scale: 110, tilt: 24 },
  'worlds/club': { make: () => worlds.clubhouse(), scale: 190, tilt: 24, looks: shade },
  'worlds/club-phone': { make: () => worlds.clubhouse(), scale: 110, tilt: 24 },
  'worlds/fair': { make: () => worlds.fair(), scale: 190, tilt: 24, looks: shade },
  'worlds/fair-phone': { make: () => worlds.fair(), scale: 110, tilt: 24 },
  'worlds/school': { make: () => worlds.schoolyard(), scale: 190, tilt: 24 },
  'worlds/school-phone': { make: () => worlds.schoolyard(), scale: 110, tilt: 24 },
  // The Services page shows all four twice, each time in frames of one size: far away in the same sky, and then from close by, from lower down and another side. The club and the school are lit up there.
  ...Object.fromEntries([['lab', worlds.workshop, 0.3, 'day'], ['club', worlds.clubhouse, 0.3, 'night'], ['fair', worlds.fair, 0.3, 'day'], ['school', worlds.schoolyard, 0.06, 'night']].flatMap(([name, make, turn, look]) => [
    [`worlds/${name}-far`, { make: () => make(), scale: 125, tilt: 24, frame: [-4.55, -2.75, 4.55, 4.3], crop: false }],
    [`worlds/${name}-far-small`, { make: () => make(), scale: 62.5, tilt: 24, frame: [-4.55, -2.75, 4.55, 4.3], crop: false }],
    [`worlds/${name}-near`, { make: () => make(turn), scale: 175, tilt: 13, looks: [look], frame: [-4.6, -2.3, 4.6, 4.2], crop: false }],
  ])),
  'worlds/clouds': { make: () => worlds.clouds(), scale: 130, tilt: 4, frame: [-9.2, -0.95, 9.2, 2.35], crop: false },
  'worlds/check': { make: () => worlds.check(), scale: 250, tilt: 12 },
  'worlds/stall': { make: worlds.counter, scale: 300, tilt: 14 },
  'worlds/volcano': { make: worlds.volcano, scale: 240, tilt: 14 },
  'worlds/present': { make: worlds.present, scale: 240, tilt: 14 },
  'worlds/cloud': { make: () => city.cloud(1), scale: 150, tilt: 6 },
  'worlds/board': { make: worlds.board, scale: 280, tilt: 8 },
  'props/pencils': { make: worlds.pencils, scale: 188, tilt: 0, frame: [-1.55, -1.42, 1.43, 1.56], crop: false },
  // One object for each workshop theme, all in a frame of one size.
  ...Object.fromEntries(Object.entries({ body: themes.heart, chemists: themes.chemistry, space: themes.mission, jurassic: themes.dinosaur, mystery: themes.mystery, earth: themes.insideVolcano, inventors: themes.machine, ice: themes.ice }).map(([name, make]) => [`themes/${name}`, { make, scale: 170, tilt: 14, frame: [-1.86, -0.55, 1.86, 3.17], crop: false }])),
  // How a club works, and who does what.
  ...Object.fromEntries(Object.entries(themes.steps).map(([name, make]) => [`themes/${name}`, { make, scale: 170, tilt: 14, frame: [-1.86, -0.55, 1.86, 3.17], crop: false }])),
  'themes/partners': { make: themes.partners, scale: 260, tilt: 24 },
  // The crew. Each stands in for someone in the team until there is a photo of them.
  ...Object.fromEntries(['explorer', 'maker', 'dreamer'].map((who) => [`team/${who}`, { make: () => crew.figure(who), scale: 188, tilt: 3, frame: [-2.45, -1.5, 2.45, 3.4], crop: false }])),
};
