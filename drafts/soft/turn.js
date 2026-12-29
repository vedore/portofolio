// The camera of a scene that turns slowly by itself or by dragging. It stops at a table, then goes into its
// screen. Nothing here scrolls.
// A pose is { a, r, y, lx, ly, lz, fov, up }: angle, distance and height around the middle of the scene,
// the point the camera looks at, the lens, and how far the picture is moved up in the window. Mixing two poses goes round the tables, never through them.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../src/utils/progress.js';

const TURN = Math.PI * 2;
const LOW = 0.09; // how far the view tilts, in radians above the floor
const HIGH = 0.85;
const HOLD = 16; // how closely the scene follows the pointer while dragging
const GLIDE = 3.6; // and how softly it comes to rest after letting go
const SPIN = 0.095; // radians a second when it turns by itself: a full turn in 66 seconds
const WAIT = 1; // seconds of rest before it starts turning again
const NAME_WAIT = 2; // and before the name comes back
const UP = 0; // the turning view stands this part of the window higher, clear of the menu
const HANDOVER = 0.5; // seconds to blend into a new flight when one is interrupted

const mix = (p, q, t) => Object.fromEntries(Object.keys(p).map((k) => [k, p[k] + (q[k] - p[k]) * t]));
const near = (angle, to) => angle + Math.round((to - angle) / TURN) * TURN;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const bezier = (p0, p1, p2, p3, t) => {
  const s = 1 - t;
  return s * s * s * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t * t * t * p3;
};

export function createTurn() {
  let middle; // the axis everything turns around
  let reach; // distance from the opening view to its look point
  let opening;
  let stops = []; // for each desk its table, then its screen
  let at = null; // the stop being visited, or null for the turning view
  let spin = 0;
  let rest = 0; // seconds since the scene was last touched
  let held = false;
  let touched = false; // has anyone moved the scene since it opened
  let flight = null;
  let pose;
  const want = { a: 0, tilt: 0 };
  const view = { a: 0, tilt: 0 };
  let rate = HOLD;

  const round = (pos, look, fov) => ({
    a: Math.atan2(pos.x - middle.x, pos.z - middle.z), r: Math.hypot(pos.x - middle.x, pos.z - middle.z), y: pos.y,
    lx: look.x, ly: look.y, lz: look.z, fov, up: 0,
  });
  const turning = () => ({
    a: view.a, r: Math.cos(view.tilt) * reach, y: middle.y + Math.sin(view.tilt) * reach,
    lx: middle.x, ly: middle.y, lz: middle.z, fov: opening.fov, up: UP,
  });
  const goal = (to = at) => (to === null ? turning() : { ...stops[to].pose });

  // New stops, after a resize or a new layout. `reset` goes back to the opening view.
  function fit([far, ...others], aspect, reset) {
    opening = far;
    middle = far.look;
    reach = far.pos.distanceTo(far.look);
    // Straight back from each stop, far enough to see the whole table on the way past.
    const table = 2 / (2 * Math.tan((17.5 * Math.PI) / 180) * aspect);
    stops = others.map(({ pos, look, fov }, i) => {
      const out = pos.clone().sub(look);
      const distance = out.length();
      const back = i % 2 ? clamp((table - distance) / 0.75, 2.6, 4.6) : 1.6;
      const away = pos.clone().addScaledVector(out.normalize(), back);
      return { pose: round(pos, look, fov), away: round(away.setY(pos.y + (i % 2 ? 0.6 : 0.4)), look, fov), pos };
    });
    flight = null;
    if (reset) {
      at = null;
      spin = rest = 0;
      touched = false;
      home();
    }
    pose = goal();
  }
  function home() {
    const { a } = round(opening.pos, opening.look, opening.fov);
    want.a = view.a = a;
    want.tilt = view.tilt = Math.asin((opening.pos.y - opening.look.y) / reach);
  }

  // Close to a table, leave straight back from it.
  const closest = (p) => {
    const [x, z] = [middle.x + Math.sin(p.a) * p.r, middle.z + Math.cos(p.a) * p.r];
    return stops.reduce((best, stop) => (Math.hypot(stop.pos.x - x, stop.pos.z - z) < Math.hypot(best.pos.x - x, best.pos.z - z) ? stop : best));
  };
  const leaving = (p, to) => (p.r < 4.8 ? { ...closest(p).away } : mix(p, to, 0.3));

  function go(to, cut) {
    if (to === at) return;
    const before = pose;
    // What the camera was doing until now, which fades out while the new flight fades in.
    const old = flight;
    const other = old ? (now) => along(old, now) : at === null && turning;
    const sameTable = at !== null && to !== null && at >> 1 === to >> 1; // between a table and its own screen
    if (to === null) {
      want.a = view.a = near(view.a, before.a);
    } else if (at !== null && !sameTable) {
      // From one table to the next: Back then shows the side of the tables you are on.
      const { a } = stops[to].pose;
      want.a = view.a = near(Math.sign(Math.sin(a)) * (Math.cos(a) > 0 ? 0.79 : 2.35), before.a);
      want.tilt = view.tilt = Math.asin((opening.pos.y - opening.look.y) / reach);
    }
    at = to;
    rest = 0;
    touched = true;
    if (cut) {
      flight = null;
      pose = goal();
      return;
    }
    const end = goal();
    end.a = near(end.a, before.a);
    const first = sameTable ? mix(before, end, 0.3) : leaving(before, end);
    first.a = near(first.a, before.a);
    const duration = clamp(1.6 + Math.abs(end.a - before.a) * 0.5, 1.7, 3);
    flight = { to, start: performance.now(), duration: sameTable ? 1.2 : duration, before, first, other, sameTable, t: 0 };
  }

  function curve({ to, before, first, sameTable }, t) {
    const end = goal(to);
    end.a = near(end.a, before.a);
    const last = sameTable ? mix(end, before, 0.3) : to === null ? leaving(end, before) : { ...stops[to].away };
    last.a = near(last.a, end.a);
    const pos = {};
    for (const k of ['a', 'r', 'y']) pos[k] = bezier(before[k], first[k], last[k], end[k], t);
    for (const k of ['lx', 'ly', 'lz', 'fov', 'up']) pos[k] = before[k] + (end[k] - before[k]) * t;
    return pos;
  }

  function along(path, now) {
    const { start, duration, other } = path;
    const seconds = Math.max(0, now - start) / 1000;
    const t = ease(clamp(seconds / duration));
    const pos = curve(path, t);
    path.t = t;
    if (!other) return pos;
    // Interrupted: let the old flight fade out, so the camera never stops short.
    if (seconds >= HANDOVER) { path.other = null; return pos; }
    const old = other(now);
    old.a = near(old.a, pos.a);
    return mix(old, pos, smoothstep(seconds / HANDOVER));
  }

  // Works out the pose for this moment. Returns true while it is still moving.
  function update(now, seconds, cut) {
    // By itself the scene turns slowly, easing in and out of it. Not with reduced motion.
    rest = held || flight || at !== null ? 0 : rest + seconds;
    const speed = cut || rest < WAIT ? 0 : SPIN;
    spin = held || cut ? 0 : spin + clamp(speed - spin, -SPIN * seconds, SPIN * 0.7 * seconds);
    want.a += spin * seconds;
    const follow = cut ? 1 : 1 - Math.exp(-rate * seconds);
    let moving = false;
    for (const k of ['a', 'tilt']) {
      const left = want[k] - view[k];
      if (Math.abs(left) < 0.0002) view[k] = want[k];
      else { view[k] += left * follow; moving = true; }
    }
    if (flight) {
      pose = along(flight, now);
      if (flight.t >= 1) { flight = null; pose = goal(); }
      moving = true;
    } else pose = goal();
    return moving || (at === null && !cut);
  }

  return {
    fit, go, update,
    // Taking hold of the scene stops it where it is.
    grab() { held = touched = true; Object.assign(want, view); },
    drag(dx, dy) {
      rate = HOLD;
      want.a -= dx;
      want.tilt = clamp(want.tilt + dy, LOW, HIGH);
    },
    // Letting go: carry on at the speed it had, then slow down.
    release(cut) {
      held = false;
      if (cut) return;
      const carry = (k, most) => clamp((want[k] - view[k]) * (HOLD / GLIDE - 1), -most, most);
      want.a += carry('a', 0.9);
      want.tilt = clamp(want.tilt + carry('tilt', 0.15), LOW, HIGH);
      rate = GLIDE;
    },
    turnBy(angle) {
      rate = GLIDE;
      rest = 0;
      touched = true;
      want.a += angle;
    },
    place(camera) {
      const { a, r, y, lx, ly, lz, fov, up } = pose;
      camera.position.set(middle.x + Math.sin(a) * r, y, middle.z + Math.cos(a) * r);
      camera.fov = fov;
      camera.setViewOffset(innerWidth, innerHeight, 0, up * innerHeight, innerWidth, innerHeight);
      camera.lookAt(new THREE.Vector3(lx, ly, lz));
      camera.updateMatrixWorld();
    },
    // The desk it is at or on the way to, and whether that is inside its screen.
    get desk() { return at === null ? null : at >> 1; },
    get close() { return at !== null && at % 2 === 1; },
    get pose() { return pose; },
    // May the name show: has the scene been left alone for a while, or only just opened?
    // With reduced motion the scene never turns by itself, so there the name is back as soon as nobody is dragging.
    showsName: (cut) => at === null && !flight && !held && (cut || !touched || rest >= NAME_WAIT),
    // 0 at the start of a flight, 1 at rest.
    get arrived() { return flight ? flight.t : 1; },
  };
}
