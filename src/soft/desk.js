// The four tables: what stands on and around each one. real.js makes the shapes.
// Local space: the floor is y = 0, the screens face +z, the chair is at +z.
import * as THREE from 'three';
import { canvasTexture, group } from './kit.js';
import { FONT, TIGHT } from './font.js';
import { GLOBE, buildGlobe } from './globe.js';
import { realParts } from './real.js';

export const DESK = { width: 1.78, depth: 0.78, top: 0.74 };
const MAIN = { width: 0.72, height: 0.405, y: 1.13, z: -0.16 };
// The very wide monitor. `card` is the part in its middle that the camera goes into.
const CURVED = { width: 1.2, height: 0.36, radius: 1, card: 0.64, z: -0.24 };

// "JV" on the laptops.
const initials = new THREE.MeshStandardMaterial({
  map: canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#17211f';
    ctx.font = `600 210px ${FONT}`;
    ctx.letterSpacing = `${210 * TIGHT}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JV', w / 2 - 4, h / 2 + 10);
  }),
  transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

// `side` is where the second monitor stands: 1 is right, -1 is left.
// `keys` are the colours of the keyboard: base, keys, one accent. Without a `bag` cloth there are drawers instead.
// All four tables are João's, and `lived` is what each one says about him. In metres and radians,
// from the middle of the table: the chair (`turn` 3.14 faces the table and 0 the visitor, `base` turns only the
// wheels, `lift` is the seat height), the bag, and how far the mat, keyboard and mouse [x, z, turn] and the small
// monitor are from being straight.
const DESKS = [
  { // About
    side: 1, keys: ['#d9d5c8', '#f1eee4', '#c2553c'],
    laptop: { x: -0.66, z: 0.03, ry: 0.42 }, bag: 'charcoal',
    globe: { x: 0.6, z: 0.2, ry: -0.5 }, // the way to /bio
    lived: { // Come in: the chair is turned to the visitor, the bag just put down
      chair: { x: -0.42, z: 1.04, turn: -0.6, base: 0.3, lift: 0, lean: -0.18, cloth: 'grey' },
      bag: { x: -1.07, z: 0.12, ry: -1.2 }, mat: [0, 0, 0.02], keys: [0, 0.01, 0.03], mouse: [0.02, 0, -0.1],
    },
  },
  { // Projects: the section with the most to show has one very wide curved monitor.
    side: -1, curved: true, keys: ['#24302e', '#33413e', '#7fd6b0'],
    laptop: { x: 0.67, z: 0.17, ry: -0.3 }, bag: 'sand',
    lived: { // I am working here now: the chair close in, things out of place
      chair: { x: 0.06, z: 0.62, turn: 3.2, base: 0.9, lift: 0, lean: -0.13, cloth: 'grey' },
      bag: { x: 0.6, z: 0, ry: -0.3, lying: true }, mat: [-0.02, 0, 0.045], keys: [-0.03, -0.01, -0.09], mouse: [0.03, -0.03, 0.45],
    },
  },
  { // Skills: monitors raised on a shelf.
    side: 1, riser: 0.12, keys: ['#c9c2b0', '#e8e2d2', '#d8a24a'],
    laptop: { x: 0.56, z: 0.16, ry: -0.32 }, bag: 'grey',
    lived: { // My tools go into the projects: the chair is halfway round the end of the table, on its way there
      chair: { x: -1.32, z: -0.1, turn: 2.57, base: 1.4, lift: 0, lean: -0.16, cloth: 'grey' },
      bag: { x: 0.42, z: 0.1, ry: 0.3 }, mat: [0, 0, -0.02], keys: [0, 0, 0.04], mouse: [0.02, 0.02, 0.2], second: -0.06,
    },
  },
  { // Contact: the laptop stands in a holder, and the drawers are here.
    side: -1, keys: ['#e8e2d2', '#f7f4ea', '#2f6f5b'],
    laptop: { x: 0.6, z: -0.16, ry: 0.3, standing: true },
    lived: { // This seat is for you: everything tidy, and the one green chair pulled out, facing the visitor
      chair: { x: 0.12, z: 1.08, turn: 0.2, base: 0.6, lift: 0.02, lean: -0.2, cloth: 'green', arms: true },
      bag: { x: -0.5, z: -0.04, ry: 0 }, mat: [0, 0, 0], keys: [0, 0, 0], mouse: [0, 0, 0],
    },
  },
];

export function buildDesk(index, screens) {
  const spec = DESKS[index];
  const { side, riser = 0, curved } = spec;
  const T = DESK.top;
  const mainX = curved ? 0 : -side * 0.13;
  const mainY = MAIN.y + riser;
  const floor = T + riser;
  const parts = realParts({
    T, width: DESK.width, depth: DESK.depth, spec, mainX, screens, initials,
    main: { w: MAIN.width, h: MAIN.height, x: mainX, y: mainY, z: MAIN.z, floor },
    second: { w: 0.56, h: 0.315, x: side * 0.575, y: 1.1 + riser, z: -0.075, ry: -side * (0.42 + (spec.lived.second ?? 0)), floor },
    curved: curved && { w: CURVED.width, h: CURVED.height, radius: CURVED.radius, x: mainX, y: MAIN.y, z: CURVED.z, floor: T },
  });
  if (spec.globe) parts.push(group([buildGlobe()], [spec.globe.x, T, spec.globe.z], spec.globe.ry));
  const desk = group(parts);
  desk.userData = {
    side,
    screen: new THREE.Vector3(mainX, mainY, curved ? CURVED.z : MAIN.z),
    view: curved ? { width: CURVED.card, height: CURVED.height } : MAIN, // the part of the screen the camera enters
    globe: spec.globe && new THREE.Vector3(spec.globe.x, T + GLOBE.centre, spec.globe.z),
  };
  return desk;
}
