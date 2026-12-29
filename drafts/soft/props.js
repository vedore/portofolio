// Placeholder personal objects. Each stands on y = 0 and faces +z. Units are metres.
import * as THREE from 'three';
import { ball, box, cyl, glow, group, lathe, mat, plane, random, rbox, rod, torus } from './kit.js';

const DARK = mat('#1b2221', 0.55, 0.3);
const STEEL = mat('#8d9893', 0.35, 0.85);
const SOIL = mat('#2a1d15', 1);

export function lamp(color = '#d8a24a', turn = 0.6) {
  const paint = mat(color, 0.42, 0.15);
  const head = cyl(0.035, 0.085, 0.12, paint, [0.25, 0.47, 0], [0, 0, 0.35]);
  const bulb = cyl(0.07, 0.07, 0.012, glow('#ffdca8'), [0.272, 0.412, 0], [0, 0, 0.35]);
  const lampGroup = group([
    cyl(0.085, 0.09, 0.02, paint, [0, 0.01, 0]),
    rod([0, 0.02, 0], [-0.08, 0.3, 0], 0.008, STEEL),
    rod([-0.08, 0.3, 0], [0.23, 0.53, 0], 0.008, STEEL),
    ball(0.016, paint, [-0.08, 0.3, 0]),
    head, bulb,
  ], [0, 0, 0], turn);
  lampGroup.name = 'lamp';
  lampGroup.userData.bulb = bulb;
  return lampGroup;
}

export const mug = (color = '#e8e2d2') => {
  const clay = mat(color, 0.5);
  return group([
    lathe([[0, 0], [0.036, 0], [0.04, 0.006], [0.041, 0.09], [0.036, 0.09], [0.035, 0.012], [0, 0.012]], clay),
    cyl(0.035, 0.035, 0.002, mat('#2b170d', 0.25), [0, 0.074, 0]),
    torus(0.025, 0.006, clay, [0.045, 0.047, 0], [0, 0, -Math.PI / 2], Math.PI),
  ]);
};

export function books(colors, { upright = false, seed = 1 } = {}) {
  const rnd = random(seed);
  const paper = mat('#e6dcc4', 0.95);
  const parts = [];
  let at = 0;
  for (const color of colors) {
    const thick = 0.022 + rnd() * 0.022;
    const h = 0.2 + rnd() * 0.05;
    const d = 0.145 + rnd() * 0.02;
    const cover = mat(color, 0.75);
    const book = group([
      box(h - 0.008, thick - 0.007, d - 0.008, paper, [0, 0, 0.003]),
      box(h, 0.0035, d, cover, [0, thick / 2 - 0.0018, 0]),
      box(h, 0.0035, d, cover, [0, -thick / 2 + 0.0018, 0]),
      box(h, thick, 0.0035, cover, [0, 0, d / 2]),
    ]);
    if (upright) {
      book.rotation.z = Math.PI / 2;
      book.position.set(at + thick / 2, h / 2, 0);
    } else {
      book.position.set((rnd() - 0.5) * 0.02, at + thick / 2, (rnd() - 0.5) * 0.02);
      book.rotation.y = (rnd() - 0.5) * 0.3;
    }
    at += thick + 0.001;
    parts.push(book);
  }
  return group(parts);
}

export function plant({ scale = 1, pot = '#b56b4a', leaves = 15, seed = 3, tall = false } = {}) {
  const rnd = random(seed);
  const greens = [mat('#2f6b4a', 0.6), mat('#3f7f55', 0.6), mat('#265a41', 0.6)];
  const parts = [
    lathe([[0, 0], [0.055, 0], [0.075, 0.12], [0.082, 0.12], [0.082, 0.135], [0.07, 0.135], [0.068, 0.11], [0, 0.11]], mat(pot, 0.85)),
    cyl(0.067, 0.067, 0.004, SOIL, [0, 0.113, 0]),
  ];
  for (let i = 0; i < leaves; i += 1) {
    const angle = i * 2.4 + rnd() * 0.5;
    const lean = tall ? 0.12 + rnd() * 0.25 : 0.35 + rnd() * 0.75;
    const length = tall ? 0.26 + rnd() * 0.2 : 0.13 + rnd() * 0.1;
    const width = tall ? 0.022 : 0.04 + rnd() * 0.015;
    const leaf = new THREE.PlaneGeometry(width * 2, length, 4, 8);
    const p = leaf.attributes.position;
    for (let v = 0; v < p.count; v += 1) {
      const t = p.getY(v) / length + 0.5;
      const side = p.getX(v) / width;
      p.setXYZ(v, side * width * Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.08)), t * length * Math.cos(t * lean), t * length * Math.sin(t * lean) + side * side * width * 0.35);
    }
    leaf.computeVertexNormals();
    const back = leaf.clone();
    back.index.array.reverse();
    back.attributes.normal.array.forEach((n, k, all) => { all[k] = -n; });
    const stem = tall ? 0 : 0.05 + rnd() * 0.13;
    const green = greens[i % 3];
    const blade = group([new THREE.Mesh(leaf, green), new THREE.Mesh(back, green)]);
    blade.position.set(0, stem, tall ? 0.02 : stem * 0.35);
    blade.rotation.x = tall ? 0.05 : lean * 0.55;
    const holder = group([blade], [0, 0.112, 0], angle);
    if (stem) holder.add(rod([0, 0, 0], [0, stem, stem * 0.35], 0.0025, greens[2]));
    parts.push(holder);
  }
  const g = group(parts);
  g.scale.setScalar(scale);
  return g;
}

export const headphones = (color = '#d7d2c4') => {
  const shell = mat(color, 0.45);
  const pad = mat('#20201f', 0.9);
  // Resting on a small stand.
  return group([
    cyl(0.055, 0.06, 0.014, DARK, [0, 0.007, 0]),
    rod([0, 0.01, 0], [0, 0.235, 0], 0.007, DARK),
    torus(0.078, 0.009, shell, [0, 0.165, 0], [0, 0, 0], Math.PI),
    ...[-1, 1].flatMap((s) => [
      cyl(0.036, 0.036, 0.024, shell, [s * 0.086, 0.145, 0], [0, 0, Math.PI / 2]),
      cyl(0.033, 0.033, 0.022, pad, [s * 0.066, 0.145, 0], [0, 0, Math.PI / 2]),
    ]),
  ]);
};

// A small nod to the /bio scene.
export const microscope = () => {
  const body = mat('#dfe5e0', 0.35, 0.2);
  const red = mat('#940f38', 0.2, 0.4);
  return group([
    rbox(0.12, 0.022, 0.16, 0.01, DARK, [0, 0.011, 0]),
    rbox(0.035, 0.2, 0.035, 0.012, body, [0, 0.115, -0.055]),
    rbox(0.09, 0.008, 0.085, 0.003, DARK, [0, 0.092, 0.012]),
    box(0.06, 0.002, 0.02, mat('#bfe3dc', 0.1, 0.1), [0, 0.098, 0.015]),
    rbox(0.035, 0.03, 0.1, 0.01, body, [0, 0.21, -0.025]),
    cyl(0.02, 0.02, 0.07, body, [0, 0.2, 0.015]),
    cyl(0.011, 0.008, 0.035, STEEL, [0, 0.148, 0.015]),
    cyl(0.009, 0.009, 0.006, red, [0, 0.128, 0.015]),
    rod([0, 0.225, 0.01], [0, 0.31, 0.055], 0.014, body),
    rod([0, 0.305, 0.053], [0, 0.33, 0.066], 0.017, DARK),
    cyl(0.02, 0.02, 0.075, STEEL, [0, 0.075, -0.055], [0, 0, Math.PI / 2]),
  ]);
};

export const notebook = (color = '#7c3b33') => group([
  rbox(0.15, 0.014, 0.21, 0.004, mat(color, 0.8), [0, 0.007, 0]),
  box(0.143, 0.009, 0.004, mat('#e6dcc4', 0.95), [0, 0.007, 0.104]),
  rod([0.1, 0.006, -0.07], [0.115, 0.006, 0.07], 0.0045, mat('#d8a24a', 0.5)),
]);

const NOTES = ['#f2d16b', '#f0a58a', '#a8d8b9', '#f2d16b'];
export const stickyNotes = (count, seed = 1) => {
  const rnd = random(seed);
  const pen = mat('#4a4a42', 0.9);
  return group(Array.from({ length: count }, (_, i) => {
    const note = group([
      plane(0.062, 0.062, mat(NOTES[(i + seed) % NOTES.length], 0.9)),
      ...[0.014, 0.002, -0.01].map((y, k) => plane(0.04 - k * 0.008, 0.0025, pen, [-0.002, y, 0.0006])),
    ], [i * 0.074, (rnd() - 0.5) * 0.02, 0]);
    note.rotation.z = (rnd() - 0.5) * 0.18;
    return note;
  }));
};

export function chair(color = '#3b5a50', turn = 0) {
  const fabric = mat(color, 0.95);
  const back = new THREE.CylinderGeometry(0.25, 0.23, 0.34, 20, 3, true, Math.PI - 1.05, 2.1);
  const inner = back.clone();
  inner.scale(0.9, 1, 0.9);
  inner.index.array.reverse();
  inner.attributes.normal.array.forEach((n, k, all) => { all[k] = -n; });
  return group([
    rbox(0.46, 0.07, 0.44, 0.035, fabric, [0, 0.47, 0]),
    group([new THREE.Mesh(back, fabric), new THREE.Mesh(inner, fabric), torus(0.237, 0.013, fabric, [0, 0.17, 0], [-Math.PI / 2, 0, Math.PI / 2 - 1.05], 2.1)], [0, 0.69, 0.02]),
    rod([0, 0.44, -0.2], [0, 0.62, -0.23], 0.016, DARK),
    cyl(0.022, 0.026, 0.32, STEEL, [0, 0.28, 0]),
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * 0.26, Math.cos(a) * 0.26];
      return group([rod([0, 0.12, 0], [x, 0.065, z], 0.014, DARK), ball(0.03, DARK, [x, 0.03, z])]);
    }),
  ], [0, 0, 0], turn);
}

export function backpack(color = '#2f4a63') {
  const cloth = mat(color, 0.95);
  const trim = mat('#20201f', 0.85);
  const metal = mat('#b9b3a2', 0.4, 0.7);
  return group([
    rbox(0.3, 0.43, 0.17, 0.07, cloth, [0, 0.222, 0]),
    rbox(0.245, 0.2, 0.07, 0.03, cloth, [0, 0.145, 0.088]),
    // Zips on the bag and its pocket.
    rbox(0.2, 0.007, 0.006, 0.002, trim, [0, 0.335, 0.085]),
    rbox(0.19, 0.007, 0.006, 0.002, trim, [0, 0.205, 0.123]),
    box(0.007, 0.028, 0.004, metal, [0.085, 0.32, 0.088]),
    box(0.007, 0.028, 0.004, metal, [0.08, 0.19, 0.126]),
    rbox(0.285, 0.025, 0.155, 0.012, trim, [0, 0.0125, 0.005]),
    torus(0.035, 0.007, trim, [0, 0.43, -0.04], [0, 0, 0], Math.PI),
    // Shoulder straps.
    ...[-0.075, 0.075].flatMap((x) => [
      rod([x, 0.4, -0.075], [x * 1.15, 0.24, -0.115], 0.014, trim),
      rod([x * 1.15, 0.24, -0.115], [x * 1.4, 0.05, -0.08], 0.01, trim),
    ]),
  ]);
}
