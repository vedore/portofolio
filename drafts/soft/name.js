// The name, flat like a poster, in the same place of the window whichever way the scene turns.
// It covers the chairs, and the tables with everything on and under them cover it.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { letters } from './letters.js';

const TIGHT = -0.045; // space between letters, in letter sizes
const KERN = { oã: 0.01, Ve: -0.058 }; // Inter's own corrections for these pairs
const CAP = 0.7275; // height of a capital, in letter sizes
// Parts of the window. `up` is the middle of the capitals, from 0 at the centre to 1 at the top.
const PLACE = { width: 0.58, widthPortrait: 0.88, up: 0.35 };
const AWAY = 24; // metres from the camera; any distance looks the same

// Marks every pixel this material covers, even behind a chair. The name is not drawn there.
export function hidesName(material) {
  Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp });
}

// The outlines of the whole name, 1 unit per letter size, standing on y = 0.
function outline(text) {
  const font = new Font(letters);
  let x = 0;
  const shapes = [...text].flatMap((letter, i) => {
    x += i ? TIGHT + (KERN[text[i - 1] + letter] ?? 0) : 0;
    const found = font.generateShapes(letter, 1);
    for (const path of found.flatMap((shape) => [shape, ...shape.holes])) {
      for (const curve of path.curves) for (const key of ['v0', 'v1', 'v2', 'v3']) if (curve[key]) curve[key].x += x;
    }
    x += letters.glyphs[letter].ha / letters.resolution;
    return found;
  });
  return shapes;
}
export function createName(text) {
  const sheet = new THREE.ShapeGeometry(outline(text), 10);
  sheet.computeBoundingBox();
  const { min, max } = sheet.boundingBox;
  sheet.translate(-(min.x + max.x) / 2, 0, 0);
  // See-through things are drawn after the solid ones, so by then the tables have left their marks.
  const ink = new THREE.MeshBasicMaterial({
    color: '#0d1716', transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
  });
  const mesh = new THREE.Mesh(sheet, ink);
  return {
    mesh,
    place(camera, amount) {
      mesh.visible = amount > 0;
      if (!mesh.visible) return;
      const high = 2 * Math.tan((camera.fov * Math.PI) / 360) * AWAY; // what the window shows at that distance
      const width = high * (camera.aspect < 1 ? PLACE.widthPortrait * camera.aspect : PLACE.width * Math.min(1.6, camera.aspect));
      const scale = width / (max.x - min.x);
      mesh.scale.setScalar(scale);
      mesh.quaternion.copy(camera.quaternion);
      mesh.position.set(0, (PLACE.up * high - CAP * scale) / 2, -AWAY).applyQuaternion(camera.quaternion).add(camera.position);
      ink.opacity = amount;
    },
  };
}
