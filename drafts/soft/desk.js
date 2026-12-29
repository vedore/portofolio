// One desk: its monitors, a keyboard and mouse, a closed laptop, and a bag or drawers underneath.
// Local space: the floor is y = 0, the screens face +z, the chair is at +z.
import * as THREE from 'three';
import { box, canvasTexture, group, mat, plane, rbox, rod } from './kit.js';
import { GLOBE, buildGlobe } from './globe.js';
import { backpack, chair } from './props.js';
import { realParts } from './real.js';

export const DESK = { width: 1.78, depth: 0.78, top: 0.74 };
const MAIN = { width: 0.72, height: 0.405, y: 1.13, z: -0.16 };
// The very wide monitor. `card` is the part in its middle that shows the section card.
const CURVED = { width: 1.2, height: 0.36, radius: 1, card: 0.64, z: -0.24 };

const SHELL = mat('#151b1b', 0.5, 0.35);
const ALU = mat('#a7b0ac', 0.38, 0.8);
const FRAME = mat('#1d2423', 0.5, 0.5);

const softSpot = canvasTexture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
const decalMaterials = new Map();
// Painted light and shadow: they cost almost nothing, so the screens need no real lights.
export function decal(color, opacity, w, h, position, rotation, dark = false) {
  const key = `${color}|${opacity}`;
  if (!decalMaterials.has(key)) {
    decalMaterials.set(key, new THREE.MeshBasicMaterial({
      map: softSpot, color, opacity, transparent: true, depthWrite: false, fog: false,
      blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
  }
  const p = plane(w, h, decalMaterials.get(key), position, rotation);
  p.userData.decal = true;
  return p;
}
const FLAT = [-Math.PI / 2, 0, 0];

function monitor(w, h, screen, { x, y, z, ry, stand = true, floor = DESK.top }) {
  const drop = y - h / 2 - floor;
  const parts = [
    rbox(w + 0.022, h + 0.024, 0.022, 0.006, SHELL, [0, 0, -0.0125]),
    rbox(w * 0.5, h * 0.5, 0.03, 0.012, SHELL, [0, 0, -0.036]),
    plane(w, h, screen, [0, 0, 0.0005]),
  ];
  if (stand) {
    parts.push(
      rbox(0.05, drop + h * 0.5, 0.018, 0.006, SHELL, [0, -h / 4 - drop / 2, -0.06]),
      rbox(0.24, 0.012, 0.17, 0.005, SHELL, [0, -h / 2 - drop + 0.006, -0.05]),
    );
  }
  return group(parts, [x, y, z], ry);
}

// Bends a flat shape around a centre in front of it, so its sides come towards the viewer.
function bend(geometry, radius) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const angle = p.getX(i) / radius;
    const r = radius - p.getZ(i);
    p.setXYZ(i, Math.sin(angle) * r, p.getY(i), radius - Math.cos(angle) * r);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function curvedMonitor(screen, x) {
  const { width: w, height: h, radius, z } = CURVED;
  const drop = MAIN.y - h / 2 - DESK.top;
  const shell = new THREE.BoxGeometry(w + 0.022, h + 0.024, 0.024, 40, 1, 1).translate(0, 0, -0.0135);
  return group([
    new THREE.Mesh(bend(shell, radius), SHELL),
    new THREE.Mesh(bend(new THREE.PlaneGeometry(w, h, 40, 1), radius), screen),
    rbox(0.3, 0.2, 0.04, 0.012, SHELL, [0, 0, -0.036]),
    rbox(0.06, drop + h * 0.5, 0.02, 0.006, SHELL, [0, -h / 4 - drop / 2, -0.06]),
    rbox(0.34, 0.012, 0.2, 0.005, SHELL, [0, -h / 2 - drop + 0.006, -0.03]),
  ], [x, MAIN.y, z]);
}

const initials = new THREE.MeshStandardMaterial({
  map: canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#17211f';
    ctx.font = '600 210px Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.letterSpacing = '-8px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JV', w / 2 - 4, h / 2 + 10);
  }),
  transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

// Closed, lying flat, with the initials readable from the chair.
const laptop = () => group([
  rbox(0.325, 0.011, 0.225, 0.005, ALU, [0, 0.0065, 0]),
  rbox(0.325, 0.007, 0.225, 0.003, ALU, [0, 0.0165, 0]),
  plane(0.13, 0.065, initials, [0, 0.0203, 0], FLAT),
]);

// Closed and upright in a holder, with the initials on the side that faces the middle of the desk.
const standingLaptop = () => group([
  rbox(0.12, 0.03, 0.09, 0.01, SHELL, [0, 0.015, 0]),
  rbox(0.017, 0.225, 0.325, 0.005, ALU, [0, 0.135, 0]),
  rbox(0.012, 0.05, 0.08, 0.003, SHELL, [0.017, 0.045, 0]),
  rbox(0.012, 0.05, 0.08, 0.003, SHELL, [-0.017, 0.045, 0]),
  plane(0.13, 0.065, initials, [-0.0088, 0.145, 0], [0, -Math.PI / 2, 0]),
]);

function keyboard(base, keys, accent) {
  const parts = [rbox(0.36, 0.018, 0.13, 0.006, mat(base, 0.6), [0, 0.012, 0])];
  const key = mat(keys, 0.75);
  const pop = mat(accent, 0.7);
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 15; col += 1) {
      if (row === 4 && col > 3 && col < 10) continue;
      const special = (row === 0 && col === 0) || (row === 2 && col === 14);
      parts.push(box(0.0195, 0.008, 0.0195, special ? pop : key, [-0.161 + col * 0.023, 0.025, -0.046 + row * 0.023]));
    }
  }
  parts.push(box(0.1335, 0.008, 0.0195, key, [-0.0115, 0.025, 0.046]));
  return group(parts);
}

const mouse = (color) => {
  const m = rbox(0.06, 0.032, 0.1, 0.015, mat(color, 0.5), [0, 0.017, 0]);
  return group([m, box(0.004, 0.008, 0.016, mat('#2a3130', 0.6), [0, 0.032, -0.025])]);
};

// `side` is where the second monitor stands: 1 is right, -1 is left.
// Under the desk, away from the chair, is a backpack, or drawers when it has none.
// All four tables are João's, and `lived` is what each one says about him in the white scene. In metres and radians,
// from the middle of the table: the chair (`turn` 3.14 faces the table and 0 the visitor, `base` turns only the
// wheels, `lift` is the seat height), the bag, and how far the mat, keyboard and mouse [x, z, turn] and the small
// monitor are from being straight.
const DESKS = [
  { // About
    side: 1, wood: '#8a5a38', keys: ['#d9d5c8', '#f1eee4', '#c2553c'], chair: '#55595b', chairAt: [-0.62, 0.92, 2.6],
    laptop: { x: -0.66, z: 0.03, ry: 0.42 }, bag: { color: '#3d4042', cloth: 'charcoal', ry: 0.25 },
    globe: { x: 0.6, z: 0.2, ry: -0.5 }, // the way to /bio
    lived: { // Come in: the chair is turned to the visitor, the bag just put down
      chair: { x: -0.42, z: 1.04, turn: -0.6, base: 0.3, lift: 0, lean: -0.18, cloth: 'grey' },
      bag: { x: -1.07, z: 0.12, ry: -1.2 }, mat: [0, 0, 0.02], keys: [0, 0.01, 0.03], mouse: [0.02, 0, -0.1],
    },
  },
  { // Projects: the section with the most to show has one very wide curved monitor.
    side: -1, curved: true, wood: '#6b4630', keys: ['#24302e', '#33413e', '#7fd6b0'], chair: '#b9b1a2', chairAt: [-0.66, 0.95, 2.5],
    laptop: { x: 0.67, z: 0.17, ry: -0.3 }, bag: { color: '#a99c86', cloth: 'sand', ry: -0.3 },
    lived: { // I am working here now: the chair close in, things out of place
      chair: { x: 0.06, z: 0.62, turn: 3.2, base: 0.9, lift: 0, lean: -0.13, cloth: 'grey' },
      bag: { x: 0.6, z: 0, ry: -0.3, lying: true }, mat: [-0.02, 0, 0.045], keys: [-0.03, -0.01, -0.09], mouse: [0.03, -0.03, 0.45],
    },
  },
  { // Skills: monitors raised on a shelf.
    side: 1, riser: 0.12, wood: '#a97a4e', keys: ['#c9c2b0', '#e8e2d2', '#d8a24a'], chair: '#8b8c89', chairAt: [0.66, 0.92, -2.5],
    laptop: { x: 0.56, z: 0.16, ry: -0.32 }, bag: { color: '#7d7e7b', cloth: 'grey', ry: 0.2 },
    lived: { // My tools go into the projects: the chair is halfway round the end of the table, on its way there
      chair: { x: -1.32, z: -0.1, turn: 2.57, base: 1.4, lift: 0, lean: -0.16, cloth: 'grey' },
      bag: { x: 0.42, z: 0.1, ry: 0.3 }, mat: [0, 0, -0.02], keys: [0, 0, 0.04], mouse: [0.02, 0.02, 0.2], second: -0.06,
    },
  },
  { // Contact: the laptop stands in a holder, and the drawers are here.
    side: -1, wood: '#7a4d30', keys: ['#e8e2d2', '#f7f4ea', '#2f6f5b'], chair: '#3b3f41', chairAt: [0.68, 0.95, -2.4],
    laptop: { x: 0.6, z: -0.16, ry: 0.3, standing: true },
    lived: { // This seat is for you: everything tidy, and the one green chair pulled out, facing the visitor
      chair: { x: 0.12, z: 1.08, turn: 0.2, base: 0.6, lift: 0.02, lean: -0.2, cloth: 'green', arms: true },
      bag: { x: -0.5, z: -0.04, ry: 0 }, mat: [0, 0, 0], keys: [0, 0, 0], mouse: [0, 0, 0],
    },
  },
];

const woods = new Map();
const woodMaterial = (color) => {
  if (!woods.has(color)) {
    const map = canvasTexture(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i += 1) {
        const y = (i * 97.3) % h;
        ctx.strokeStyle = i % 3 ? 'rgba(30,12,4,0.07)' : 'rgba(255,220,170,0.05)';
        ctx.lineWidth = 0.6 + (i % 5) * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.006 + i * 0.4) * (2 + (i % 7)));
        ctx.stroke();
      }
    });
    woods.set(color, new THREE.MeshStandardMaterial({ map, roughness: 0.48 }));
  }
  return woods.get(color);
};

export function buildDesk(index, screens, floorShadow = true) {
  const spec = DESKS[index];
  const { side, riser = 0, curved } = spec;
  const T = DESK.top;
  const wood = woodMaterial(spec.wood);
  const mainX = curved ? 0 : -side * 0.13;
  const under = -Math.sign(spec.chairAt[0]) * 0.5;
  const mainY = MAIN.y + riser;
  const finish = (desk) => {
    // The part of the screen the camera enters: its centre, size, and top right corner from the centre.
    const angle = CURVED.card / 2 / CURVED.radius;
    const view = curved
      ? { width: CURVED.card, height: CURVED.height, corner: [Math.sin(angle) * CURVED.radius, CURVED.height / 2, (1 - Math.cos(angle)) * CURVED.radius] }
      : { width: MAIN.width, height: MAIN.height, corner: [MAIN.width / 2, MAIN.height / 2, 0] };
    desk.userData = { screen: new THREE.Vector3(mainX, mainY, curved ? CURVED.z : MAIN.z), view, side };
    return desk;
  };
  // The white scene has the realistic tables. The older rooms keep the simple ones.
  if (!floorShadow) {
    const floor = T + riser;
    const parts = realParts({
      T, width: DESK.width, depth: DESK.depth, spec, mainX, screens, initials,
      main: { w: MAIN.width, h: MAIN.height, x: mainX, y: mainY, z: MAIN.z, floor },
      second: { w: 0.56, h: 0.315, x: side * 0.575, y: 1.1 + riser, z: -0.075, ry: -side * (0.42 + (spec.lived.second ?? 0)), floor },
      curved: curved && { w: CURVED.width, h: CURVED.height, radius: CURVED.radius, x: mainX, y: MAIN.y, z: CURVED.z, floor: T },
    });
    if (spec.globe) parts.push(group([buildGlobe()], [spec.globe.x, T, spec.globe.z], spec.globe.ry));
    const desk = finish(group(parts));
    if (spec.globe) desk.userData.globe = new THREE.Vector3(spec.globe.x, T + GLOBE.centre, spec.globe.z);
    return desk;
  }
  const parts = [
    rbox(DESK.width, 0.034, DESK.depth, 0.01, wood, [0, T - 0.017, 0]),
    box(DESK.width - 0.3, 0.05, 0.03, FRAME, [0, T - 0.062, -0.25]),
    // Cable tray.
    box(0.7, 0.05, 0.1, FRAME, [side * 0.2, T - 0.11, -0.28]),
    ...[-1, 1].flatMap((s) => [
      rod([s * 0.8, 0.01, 0.33], [s * 0.76, T - 0.035, 0.24], 0.017, FRAME),
      rod([s * 0.8, 0.01, -0.33], [s * 0.76, T - 0.035, -0.24], 0.017, FRAME),
      box(0.03, 0.03, 0.5, FRAME, [s * 0.76, T - 0.05, 0]),
    ]),
    // Desk mat, keyboard, mouse.
    rbox(0.78, 0.004, 0.3, 0.002, mat('#24302e', 0.95), [mainX + 0.05, T + 0.002, 0.2]),
    group([keyboard(...spec.keys)], [mainX, T + 0.004, 0.2]),
    group([mouse(spec.keys[1])], [mainX + 0.29, T + 0.004, 0.2], -0.1),
    group([chair(spec.chair, spec.chairAt[2])], [spec.chairAt[0], 0, spec.chairAt[1]]),
  ];
  if (curved) parts.push(curvedMonitor(screens.main, mainX));
  else {
    parts.push(
      monitor(MAIN.width, MAIN.height, screens.main, { x: mainX, y: mainY, z: MAIN.z, ry: 0, floor: T + riser }),
      monitor(0.56, 0.315, screens.second, { x: side * 0.575, y: 1.1 + riser, z: -0.075, ry: -side * 0.42, floor: T + riser }),
    );
  }
  if (spec.bag) parts.push(group([backpack(spec.bag.color)], [under, 0, 0.02], spec.bag.ry));
  else {
    parts.push(
      rbox(0.4, 0.5, 0.52, 0.012, mat('#6d756c', 0.7), [under, 0.31, -0.04]),
      ...[0.13, 0.3, 0.47].map((y) => rbox(0.38, 0.155, 0.012, 0.004, mat('#7c857b', 0.7), [under, y + 0.015, 0.224])),
      ...[0.13, 0.3, 0.47].map((y) => rod([under - 0.05, y + 0.055, 0.236], [under + 0.05, y + 0.055, 0.236], 0.005, FRAME)),
    );
  }
  if (riser) {
    parts.push(rbox(1.4, 0.022, 0.24, 0.006, wood, [0.12, T + riser - 0.011, -0.2]));
    [-0.55, 0.12, 0.79].forEach((x) => parts.push(box(0.022, riser - 0.022, 0.22, wood, [x, T + (riser - 0.022) / 2, -0.2])));
  }

  const lap = spec.laptop;
  parts.push(group([lap.standing ? standingLaptop() : laptop()], [lap.x, T, lap.z], lap.ry));

  parts.push(
    decal('#cfe6d6', 0.1, 1.35, 0.7, [mainX, T + 0.006, 0.08], FLAT),
  );

  if (floorShadow) {
    parts.push(
      decal('#000000', 0.34, 2.6, 1.7, [0, 0.004, 0], FLAT, true),
      decal('#000000', 0.26, 0.8, 0.8, [spec.chairAt[0], 0.005, spec.chairAt[1]], FLAT, true),
    );
  }

  return finish(group(parts));
}
