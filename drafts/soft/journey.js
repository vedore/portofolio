// Turns a layout into camera stops and the path between them.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../src/utils/progress.js';

const rad = Math.PI / 180;
const v = (a) => new THREE.Vector3(...a);
const aim = (pos, look) => {
  const d = look.clone().sub(pos).normalize();
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) };
};

// Scroll distance to reach each stop, in viewport heights.
const LENGTH = { approach: 1.1, desk: 1.2, inside: 0.9 };

// The places where the camera rests: the opening view, and in front of and inside each desk's screen.
export function createStops(layout, desks, aspect, enter) {
  const portrait = aspect < 1;
  const views = portrait ? layout.portrait : layout;
  // Keep the whole room in view on narrower landscape windows.
  const wide = ({ pos, look, fov }) => {
    const target = v(look);
    const back = portrait ? Math.max(1, 0.462 / aspect) ** 0.8 : Math.max(1, 1.6 / aspect);
    if (layout.closed) return { pos: v(pos), look: target, fov: (2 * Math.atan(Math.tan((fov / 2) * rad) * back)) / rad };
    return { pos: v(pos).sub(target).multiplyScalar(back).add(target), look: target, fov };
  };
  const stops = [{ id: 'far', ...wide(views.far) }];
  if (views.approach) stops.push({ id: 'approach', ...wide(views.approach) });

  if (!layout.openingOnly) desks.forEach((desk, index) => {
    const { screen, side, view } = desk.userData;
    const world = (x, y, z) => desk.localToWorld(new THREE.Vector3(x, y, z));
    const fov = portrait ? 54 : 35;
    // Turned scene, on a phone held upright: far enough back to see both screens and the whole table.
    if (layout.turn && portrait) stops.push({ id: `desk-${index + 1}`, pos: world(0, 1.75, 1.85 / (2 * Math.tan(27 * rad) * aspect) - 0.1), look: world(0, 0.95, -0.1), fov });
    else stops.push({
      id: `desk-${index + 1}`,
      pos: portrait ? world(screen.x - side * 0.1, 1.55, 2.15) : world(-side * 0.3, 1.5, 1.78 * Math.max(1, 1.5 / aspect)),
      look: portrait ? world(screen.x + side * 0.12, 0.98, -0.1) : world(side * 0.03, 0.965, -0.1),
      fov,
    });
    const insideFov = 35;
    const half = Math.tan((insideFov / 2) * rad);
    const toHeight = view.height / 2 / half;
    const toWidth = view.width / 2 / (half * aspect);
    const distance = enter === 'full' ? Math.min(toHeight, toWidth) * 0.94 : Math.max(toHeight / 0.74, toWidth / (portrait ? 0.94 : 0.8));
    const lift = enter === 'full' ? 0 : -0.012;
    stops.push({
      id: `inside-${index + 1}`,
      pos: world(screen.x, screen.y + lift, screen.z + distance),
      look: world(screen.x, screen.y + lift, screen.z),
      fov: insideFov,
      desk: index,
    });
  });

  return stops;
}

export function createJourney(layout, desks, aspect, enter) {
  const stops = createStops(layout, desks, aspect, enter);
  let at = 0;
  stops.forEach((stop, i) => {
    Object.assign(stop, aim(stop.pos, stop.look));
    if (i) at += LENGTH[stop.id.split('-')[0]] + (stop.id.startsWith('desk') && i > 2 ? 0.4 : 0);
    stop.at = at;
  });

  const legs = stops.slice(1).map((to, i) => {
    const from = stops[i];
    const points = [from.pos];
    if (from.desk !== undefined) {
      const desk = desks[from.desk];
      const { screen } = desk.userData;
      points.push(desk.localToWorld(new THREE.Vector3(screen.x, 1.42, 1.15)));
      layout.via[from.desk].forEach((p) => points.push(v(p)));
    }
    points.push(to.pos);
    return points.length > 2 ? new THREE.CatmullRomCurve3(points, false, 'centripetal') : new THREE.LineCurve3(...points);
  });

  const total = stops.at(-1).at;
  const shortest = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

  function pose(position, cut) {
    if (!legs.length) {
      const [only] = stops;
      return { ...only, from: only, to: only, t: 0 };
    }
    const s = clamp(position, 0, total);
    let i = legs.length - 1;
    while (i > 0 && s < stops[i].at) i -= 1;
    const [from, to] = [stops[i], stops[i + 1]];
    // Rest a little at each stop.
    let t = smoothstep(clamp(((s - from.at) / (to.at - from.at) - 0.08) / 0.84));
    if (cut) t = t < 0.5 ? 0 : 1;
    // On the way out of a screen, back off before turning to the next desk.
    const turn = from.desk === undefined ? t : smoothstep(clamp((t - 0.18) / 0.74));
    const pitchFov = from.desk === undefined ? t : smoothstep(clamp(t / 0.9));
    return {
      pos: legs[i].getPointAt(t),
      yaw: from.yaw + (shortest(from.yaw, to.yaw) - from.yaw) * turn,
      pitch: from.pitch + (to.pitch - from.pitch) * pitchFov,
      fov: from.fov + (to.fov - from.fov) * pitchFov,
      from, to, t,
    };
  }
  return { stops, total, pose, find: (id) => stops.find((stop) => stop.id === id) };
}
