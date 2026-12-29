// The places where the camera rests: the opening view, and in front of and inside each table's screen.
import * as THREE from 'three';

const rad = Math.PI / 180;
const v = (a) => new THREE.Vector3(...a);

export function createStops(layout, desks, aspect) {
  const portrait = aspect < 1;
  // Keep all the tables in view in narrower windows.
  const { pos, look, fov } = portrait ? layout.portrait : layout.far;
  const back = portrait ? Math.max(1, 0.462 / aspect) ** 0.8 : Math.max(1, 1.6 / aspect);
  const stops = [{ pos: v(pos).sub(v(look)).multiplyScalar(back).add(v(look)), look: v(look), fov }];

  desks.forEach((desk) => {
    const { screen, side, view } = desk.userData;
    const world = (x, y, z) => desk.localToWorld(new THREE.Vector3(x, y, z));
    // The table. On a phone held upright: far enough back to see both screens and the whole table.
    stops.push(portrait
      ? { pos: world(0, 1.75, 1.85 / (2 * Math.tan(27 * rad) * aspect) - 0.1), look: world(0, 0.95, -0.1), fov: 54 }
      : { pos: world(-side * 0.3, 1.5, 1.78 * Math.max(1, 1.5 / aspect)), look: world(side * 0.03, 0.965, -0.1), fov: 35 });
    // Its screen, filling the window.
    const half = Math.tan(17.5 * rad);
    const distance = Math.min(view.height / 2 / half, view.width / 2 / (half * aspect)) * 0.94;
    stops.push({ pos: world(screen.x, screen.y, screen.z + distance), look: world(screen.x, screen.y, screen.z), fov: 35 });
  });
  return stops;
}
