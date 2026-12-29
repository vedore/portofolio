// The name, flat like a poster, in the same place of the window whichever way the scene turns. It covers the chairs,
// and the tables with everything on and under them cover it. The job is a badge of the page, above the scene.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { letters } from './letters.js';

const INK = '#0d1716';
const TIGHT = -0.045; // space between the name's letters, in letter sizes
const KERN = { oã: 0.01, Ve: -0.058 }; // Inter's own corrections for these pairs
const CAP = 0.7275; // height of a capital, in letter sizes
// Parts of the window. `up` is the middle of the name's capitals, from 0 at the centre to 1 at the top.
const PLACE = { width: 0.44, widthPortrait: 0.85, up: 0.38, upPortrait: 0.218 };
// The badge below: its letters and the space above them, in letter sizes of the name, and the least size in pixels.
const JOB = { size: 0.24, gap: 0.26, least: 16 };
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

export function createName(text, badge) {
  // See-through things are drawn after the solid ones, so by then the tables have left their marks.
  const ink = new THREE.MeshBasicMaterial({
    color: INK, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
  });
  const { mesh, width: letterWidth } = line(text, TIGHT, ink);
  const spot = new THREE.Vector3();
  return {
    mesh,
    place(camera, amount) {
      mesh.visible = amount > 0;
      badge.hidden = !mesh.visible;
      if (!mesh.visible) return;
      const high = 2 * Math.tan((camera.fov * Math.PI) / 360) * AWAY; // what the window shows at that distance
      const width = high * (camera.aspect < 1 ? PLACE.widthPortrait * camera.aspect : PLACE.width * Math.min(1.6, camera.aspect));
      const size = width / letterWidth;
      const up = camera.aspect < 1 ? PLACE.upPortrait : PLACE.up;
      mesh.scale.setScalar(size);
      mesh.quaternion.copy(camera.quaternion);
      mesh.position.set(0, (up * high - CAP * size) / 2, -AWAY).applyQuaternion(camera.quaternion).add(camera.position);
      mesh.updateMatrixWorld();
      ink.opacity = amount;

      const jobSize = Math.max(size * JOB.size, (high * JOB.least) / innerHeight);
      spot.set(0, -JOB.gap - (jobSize * CAP) / 2 / size, 0).applyMatrix4(mesh.matrixWorld).project(camera);
      Object.assign(badge.style, { left: `${((spot.x + 1) / 2) * innerWidth}px`, top: `${((1 - spot.y) / 2) * innerHeight}px`, fontSize: `${(jobSize / high) * innerHeight}px`, opacity: amount });
    },
  };
}
