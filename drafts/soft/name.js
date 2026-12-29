// The name and the job below it, flat like a poster, in the same place of the window whichever way the scene turns.
// It covers the chairs, and the tables with everything on and under them cover it.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { letters } from './letters.js';

const INK = '#0d1716';
const BROWN = '#7a4a2b';
const TIGHT = -0.045; // space between the name's letters, in letter sizes
const KERN = { oã: 0.01, Ve: -0.058, ft: -0.038, tw: 0.018, wa: -0.002, re: -0.022 }; // Inter's own corrections for these pairs
const CAP = 0.7275; // height of a capital, in letter sizes
// Parts of the window. `up` is the middle of the name's capitals, from 0 at the centre to 1 at the top.
const PLACE = { width: 0.44, widthPortrait: 0.85, up: 0.58, upPortrait: 0.48 };
// The line below: its size and the space above it, in letter sizes of the name, and the least size in pixels.
const JOB = { size: 0.24, gap: 0.2, least: 16, tight: -0.015 };
const AWAY = 36; // metres from the camera; any distance looks the same

// Marks every pixel this material covers, even behind a chair. The name is not drawn there.
export function hidesName(material) {
  Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp });
}

// The outlines of the whole name, 1 unit per letter size, standing on y = 0.
function outline(text, tight) {
  const font = new Font(letters);
  let x = 0;
  const shapes = [...text].flatMap((letter, i) => {
    x += i ? tight + (KERN[text[i - 1] + letter] ?? 0) : 0;
    const found = font.generateShapes(letter, 1);
    for (const path of found.flatMap((shape) => [shape, ...shape.holes])) {
      for (const curve of path.curves) for (const key of ['v0', 'v1', 'v2', 'v3']) if (curve[key]) curve[key].x += x;
    }
    x += letters.glyphs[letter].ha / letters.resolution;
    return found;
  });
  return shapes;
}
// One line of text, 1 unit per letter size, centred, standing on y = 0.
function line(text, tight, ink) {
  const sheet = new THREE.ShapeGeometry(outline(text, tight), 10);
  sheet.computeBoundingBox();
  const { min, max } = sheet.boundingBox;
  sheet.translate(-(min.x + max.x) / 2, 0, 0);
  return { mesh: new THREE.Mesh(sheet, ink), width: max.x - min.x };
}

export function createName(text, job) {
  // See-through things are drawn after the solid ones, so by then the tables have left their marks.
  const inks = [INK, BROWN].map((color) => new THREE.MeshBasicMaterial({
    color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
  }));
  const name = line(text, TIGHT, inks[0]);
  const below = line(job, JOB.tight, inks[1]);
  const mesh = new THREE.Group().add(name.mesh, below.mesh);
  return {
    mesh,
    // `taken` is the part of the window, from the top, that the button above the name fills on a phone held upright.
    place(camera, amount, taken = 0) {
      mesh.visible = amount > 0;
      if (!mesh.visible) return;
      const high = 2 * Math.tan((camera.fov * Math.PI) / 360) * AWAY; // what the window shows at that distance
      const width = high * (camera.aspect < 1 ? PLACE.widthPortrait * camera.aspect : PLACE.width * Math.min(1.6, camera.aspect));
      const size = width / name.width;
      const jobSize = Math.max(size * JOB.size, (high * JOB.least) / innerHeight);
      const cap = (CAP * size) / high;
      const moved = camera.view?.enabled ? camera.view.offsetY / camera.view.fullHeight : 0; // the whole picture, see turn.js
      const up = camera.aspect < 1 ? Math.min(PLACE.upPortrait, 1 - 2 * (taken + 0.025 + moved) - cap * 1.1) : PLACE.up;
      name.mesh.scale.setScalar(size);
      below.mesh.scale.setScalar(jobSize);
      below.mesh.position.y = -size * JOB.gap - jobSize * CAP;
      mesh.quaternion.copy(camera.quaternion);
      mesh.position.set(0, (up * high - CAP * size) / 2, -AWAY).applyQuaternion(camera.quaternion).add(camera.position);
      for (const ink of inks) ink.opacity = amount;
    },
  };
}
