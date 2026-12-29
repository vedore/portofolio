import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, easeInOutCubic, smoothScrollPosition, smoothstep } from '../../src/utils/progress.js';
import { DESK, buildDesk } from './desk.js';
import { createJourney, createStops } from './journey.js';
import { softFloor } from './floor.js';
import { GLOBE } from './globe.js';
import { bake, canvasTexture } from './kit.js';
import { layouts } from './layouts.js';
import { createName, hidesName } from './name.js';
import { buildRoom, city } from './room.js';
import { whenLoaded } from './real.js';
import { createScreens, sections } from './screens.js';
import { createTurn } from './turn.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const scroller = $('scroll');
const card = $('card');
let toastTimer;

const state = {
  back: params.get('back'),
  layout: layouts[params.get('layout')] ? params.get('layout') : 'rectangle',
  enter: params.get('enter') === 'full' ? 'full' : 'frame',
  shown: 0, // displayed journey position, in viewport heights
  free: false,
};

/* ---------- Scene ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, stencil: true });
} catch {
  toast('This browser has no WebGL2, so the draft cannot be shown.');
  throw new Error('WebGL2 is not available');
}
const isPhone = () => Math.min(innerWidth, innerHeight) < 600;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = !isPhone();
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfd9e8');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

// Two sets of lights: a sunny room, and the white space, which follows /bio's cold light.
// Phones have no shadow map: the sun would pass through the walls, so keep it faint there.
const day = new THREE.Group();
const studio = new THREE.Group();
const directional = (color, intensity, from, to = [0, 0, 0]) => {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...from);
  light.target.position.set(...to);
  return light;
};
const shadowed = (light, reach) => {
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 26 });
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.02;
  light.shadow.radius = 5;
  return light;
};
const sun = shadowed(directional('#ffeccb', isPhone() ? 0.5 : 4, [-6, 5, -7.5], [0.6, 0, 1]), 9);
day.add(new THREE.HemisphereLight('#e2eef5', '#a58a6e', isPhone() ? 2.3 : 1.7), sun, sun.target, city());
studio.add(
  new THREE.HemisphereLight('#ffffff', '#e6e9e8', 1.1),
  shadowed(directional('#fff6ea', 1.5, [2.5, 7, 4.5]), 5),
  directional('#dfeffa', 0.5, [-5, 3.5, 2]),
  directional('#e8f4f6', 0.5, [-2, 5, -5]),
);
scene.add(day, studio);

// Backgrounds to choose from for the white scene: bright behind the tables, a little darker around them.
const BACKS = { white: ['White'], grey: ['Soft grey', '#eceeed', '#c6cccb'], warm: ['Warm', '#f1ede6', '#d2c9bc'], sage: ['Sage', '#e6ece5', '#b7c4b9'] };
if (!BACKS[state.back]) state.back = 'sage';
const backs = {};
function backdrop() {
  const [, light, dark] = BACKS[state.back];
  if (!light) return new THREE.Color('#ffffff');
  backs[state.back] ??= canvasTexture(1024, 1024, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h * 0.62, 0, w / 2, h * 0.62, w * 0.78);
    glow.addColorStop(0, light);
    glow.addColorStop(0.35, light);
    glow.addColorStop(1, dark);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    // A trace of grain, so the slow change of colour shows no bands.
    const pixels = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = Math.random() * 2.4 - 1.2;
      for (let k = 0; k < 3; k += 1) pixels.data[i + k] += n;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  return backs[state.back];
}

const camera = new THREE.PerspectiveCamera(35, 1, 0.03, 60);
camera.rotation.order = 'YXZ';
const orbit = new OrbitControls(camera, $('scene'));
orbit.enabled = false;
orbit.addEventListener('change', () => {
  // In a closed room, free look stays inside the walls.
  const limit = current?.layout.closed;
  if (state.free && limit) {
    const { x, y, z } = camera.position;
    camera.position.set(clamp(x, -limit, limit), clamp(y, 0.15, 5.4), clamp(z, -limit, limit));
    camera.lookAt(orbit.target);
  }
  invalidate();
});

const { list: screens, advance } = createScreens();
whenLoaded(() => invalidate());
const built = new Map();
function getLayout(name) {
  if (!built.has(name)) {
    const layout = layouts[name];
    const root = new THREE.Group();
    const desks = layout.desks.map((place, index) => {
      const desk = buildDesk(index, screens[index], !layout.white);
      desk.position.set(place.x, place.y, place.z);
      desk.rotation.y = place.ry;
      root.add(desk);
      return desk;
    });
    if (layout.room) root.add(buildRoom(layout.room));
    const { baked, solids } = bake(root);
    if (layout.turn) baked.children.forEach(({ material }) => { if (!material.userData.chair) hidesName(material); });
    if (layout.white) {
      const shadows = [
        softFloor(renderer, baked),
        // One sheet of shadow over all four tabletops.
        softFloor(renderer, baked, { w: 3.58, d: 1.6, y: DESK.top + 0.0004, reach: 2.2, rays: 110, fade: false, dark: 0.6, color: [0.2, 0.12, 0.06] }),
      ];
      baked.add(...shadows);
    }
    scene.add(baked);
    // What a click can land on: each desk's screens, which are one mesh each because no two share a material.
    const targets = baked.children.flatMap((mesh) => {
      const index = screens.findIndex(({ main, second }) => mesh.material === main || mesh.material === second);
      return index < 0 ? [] : [{ mesh, index, small: mesh.material === screens[index].second }];
    });
    // The globe that leads to /bio, on the one table that has it.
    const host = desks.find((desk) => desk.userData.globe);
    const globe = host && { host, ball: new THREE.Sphere(host.localToWorld(host.userData.globe.clone()), GLOBE.radius) };
    built.set(name, { layout, desks, baked, solids, targets, globe });
  }
  return built.get(name);
}

/* ---------- Journey ---------- */
let journey; // the scroll journey of the older layouts
let current;
const turn = createTurn(); // the camera of the layout you turn and click
let name; // João's name, behind the tables and in front of the chairs, in the layout you turn
const turns = () => Boolean(current?.layout.turn);
const viewId = () => (turns() ? (turn.desk === null ? 'far' : `${turn.close ? 'inside' : 'desk'}-${turn.desk + 1}`) : nearestStop()?.id);
const viewHeight = () => scroller.clientHeight || 1;

function setup(keep) {
  current = getLayout(state.layout);
  built.forEach((entry) => { entry.baked.visible = entry === current; });
  const white = Boolean(current.layout.white);
  if (turns() && !name) {
    $('badge').textContent = $('hero-job').textContent;
    name = createName(about.name, $('badge'));
    scene.add(name.mesh);
  }
  if (name) name.mesh.visible = turns();
  day.visible = !white;
  studio.visible = white;
  scene.background = white ? backdrop() : new THREE.Color('#bfd9e8');
  scene.environmentIntensity = white ? 0.65 : 0.4;
  renderer.toneMappingExposure = white ? 1 : 1.15;
  document.body.classList.toggle('white', white);
  renderer.shadowMap.needsUpdate = true;
  shownView = null; // the panel and the address belong to the new layout
  resize(keep, true);
}

function resize(keep = viewId(), fresh = false) {
  const [w, h] = [innerWidth, innerHeight];
  renderer.setPixelRatio(Math.min(devicePixelRatio, isPhone() ? 1 : 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  document.body.classList.toggle('turn', turns());
  $('menu').hidden = !turns();
  if (turns()) {
    journey = null;
    $('track').style.height = '100%';
    $('hero').dataset.place = current.layout.hero;
    card.hidden = true;
    turn.fit(createStops(current.layout, current.desks, camera.aspect, 'full'), camera.aspect, fresh);
    if (fresh) turn.go(stopOf(keep), true);
    snap = true;
    invalidate();
    return;
  }
  camera.clearViewOffset();
  $('back').hidden = $('hint').hidden = $('tag').hidden = true;
  const between = journey && !keep ? state.shown / journey.total : null;
  journey = createJourney(current.layout, current.desks, camera.aspect, state.enter);
  $('track').style.height = `${journey.total * viewHeight() + viewHeight()}px`;
  $('hero').dataset.place = current.layout.hero;
  const stop = keep && journey.find(keep);
  state.shown = stop ? stop.at : (between ?? 0) * journey.total;
  scroller.scrollTop = state.shown * viewHeight();
  invalidate();
}

const nearestStop = () => journey?.stops.reduce((best, stop) => (Math.abs(stop.at - state.shown) < Math.abs(best.at - state.shown) ? stop : best));

// The turning camera's number for a view: 'desk-1' is 0, 'inside-1' is 1, 'desk-2' is 2; anything else is null.
const stopOf = (id) => {
  const [, kind, number] = id?.match(/^(desk|inside)-([1-4])$/) ?? [];
  return kind ? (number - 1) * 2 + (kind === 'inside' ? 1 : 0) : null;
};
let glide = 0;
function goTo(id) {
  if (turns()) {
    if (state.free) setFree(false);
    if (stopOf(id) !== null) loadPages().catch(() => {}); // ready before Open is pressed
    turn.go(stopOf(id), calm.matches);
    snap = calm.matches;
    point(null);
    return invalidate();
  }
  const stop = journey.find(id);
  if (!stop) return toast('The camera movement comes in the next step. Use Free look for now.');
  if (state.free) setFree(false);
  cancelAnimationFrame(glide);
  const from = scroller.scrollTop;
  const to = stop.at * viewHeight();
  const steps = Math.abs(to - from) / viewHeight();
  if (calm.matches || steps < 0.01) { scroller.scrollTop = to; invalidate(); return; }
  const duration = clamp(steps * 850, 900, 4200);
  const start = performance.now();
  const step = (now) => {
    const t = clamp((now - start) / duration);
    scroller.scrollTop = from + (to - from) * easeInOutCubic(t);
    if (t < 1) glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}
for (const type of ['wheel', 'touchstart', 'pointerdown']) scroller.addEventListener(type, () => cancelAnimationFrame(glide), { passive: true });

/* ---------- Drawing, only when something changes ---------- */
let frame = 0;
let last = 0;
let still = 0; // a frame where only the wallpapers move
let dirty = false; // something else changed too, so the next frame must be a full one
function invalidate() {
  dirty = true;
  clearTimeout(still);
  still = 0;
  if (frame) return;
  frame = requestAnimationFrame(draw);
}
// The wallpapers move slowly, so 30 frames a second is plenty. Browsers stop this in hidden tabs.
let moved = 0;
function wallpaper() {
  if (!still && !frame && !calm.matches && !reading) still = setTimeout(() => { frame = requestAnimationFrame((now) => { still = 0; frame = 0; if (dirty) return draw(now); moveOn(now); renderer.render(scene, camera); wallpaper(); }); }, 24);
}
function moveOn(now) {
  if (!calm.matches) advance(Math.min((now - moved) / 1000, 0.1));
  moved = now;
}
function draw(now) {
  frame = 0;
  dirty = false;
  moveOn(now);
  if (turns()) {
    const moving = !state.free && drawTurn(now, Math.min((now - last) / 1000, 0.05));
    last = now;
    camera.updateMatrixWorld();
    name.place(camera, state.free ? 0 : smoothstep(fades.name));
    placeGlobe();
    renderer.render(scene, camera);
    if (moving) invalidate();
    else wallpaper();
    return;
  }
  const target = scroller.scrollTop / viewHeight();
  if (!state.free) {
    const seconds = Math.min((now - last) / 1000, 1 / 30);
    state.shown = calm.matches ? target : smoothScrollPosition(state.shown * 100, target * 100, seconds) / 100;
    const pose = journey.pose(state.shown, calm.matches);
    camera.position.copy(pose.pos);
    camera.rotation.set(pose.pitch, pose.yaw, 0);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    drawOverlays(pose);
  }
  last = now;
  camera.updateMatrixWorld();
  placeGlobe();
  renderer.render(scene, camera);
  if (!state.free && Math.abs(target - state.shown) > 0.00001) invalidate();
  else wallpaper();
}

/* ---------- Hero and section card ---------- */
const about = sections.find((s) => s.id === 'about');
$('hero-name').textContent = about.name;
$('hero-role').textContent = about.role;
$('hero-text').textContent = about.scopeText;
$('hero-cta').onclick = () => goTo(`${turns() ? 'desk' : 'inside'}-${sections.findIndex((s) => s.id === 'projects') + 1}`);

let cardIndex = -1;
function drawOverlays({ from, to, t }) {
  showHero(from.id === 'far' ? 1 - smoothstep(clamp(t / 0.55)) : 0);

  // The real, readable card fades in over the painted one just before the camera stops.
  const near = to.desk !== undefined ? { stop: to, amount: clamp((t - 0.93) / 0.06) } : { stop: from, amount: from.desk === undefined ? 0 : clamp(1 - t / 0.03) };
  placeCard(near.stop.desk, near.amount);
  markPanel();
}
function showHero(amount) {
  $('hero').style.opacity = amount;
  $('hero').inert = amount < 0.5;
  $('hero').style.visibility = amount ? 'visible' : 'hidden';
}
function placeCard(index, amount) {
  card.hidden = amount <= 0;
  if (!card.hidden) {
    if (index !== cardIndex) {
      cardIndex = index;
      $('card-number').textContent = `0${index + 1}`;
      $('card-title').textContent = sections[index].title;
      $('card-text').textContent = sections[index].scopeText;
      $('card-open').setAttribute('aria-label', `Open ${sections[index].title}`);
    }
    const desk = current.desks[index];
    const { screen, view } = desk.userData;
    const [cx, cy, cz] = view.corner;
    const corner = (sx, sy) => {
      const p = desk.localToWorld(new THREE.Vector3(screen.x + sx * cx, screen.y + sy * cy, screen.z + cz)).project(camera);
      return [clamp((p.x + 1) / 2) * innerWidth, clamp((1 - p.y) / 2) * innerHeight];
    };
    const [left, top] = corner(-1, 1);
    const [right, bottom] = corner(1, -1);
    Object.assign(card.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px`, opacity: amount });
    card.inert = amount < 1;
  }
}

/* ---------- The scene you turn and click ---------- */
let snap = true; // show the next frame's fades finished
let fading = false;
const fades = { hero: 0, mail: 0, name: 0, open: [0, 0, 0, 0], point: [0, 0, 0, 0] };
let pointed = null; // the desk index under the pointer, 'globe', or 'mail'
let mouse = null; // where the mouse is, because the scene moves under it
let shownView;

function drawTurn(now, seconds) {
  const moving = turn.update(now, seconds, calm.matches);
  turn.place(camera);
  const { desk, close, arrived } = turn;
  if (mouse && !hold) point(pick(...mouse));
  fading = false;
  const fade = (value, goal, speed) => {
    if (snap || value === goal) return goal;
    fading = true;
    return goal > value ? Math.min(goal, value + seconds * speed) : Math.max(goal, value - seconds * speed);
  };
  fades.hero = fade(fades.hero, desk === null && arrived > 0.6 ? 1 : 0, 3.5);
  showHero(smoothstep(fades.hero));
  // The name is there only while the scene turns by itself: gone at once when touched, back more slowly.
  const alone = turn.showsName(calm.matches);
  fades.name = fade(fades.name, alone ? 1 : 0, alone ? 1.6 : 4);
  fades.mail = fade(fades.mail, pointed === 'mail' ? 1 : 0, 8);
  screens.forEach(({ main, second }, i) => {
    // The desktop gives way to the page just before the camera is there, and comes back once it has left.
    const open = i === desk ? arrived > 0.5 || fades.open[i] > 0 : fades.open[i] > 0 && arrived < 0.3;
    fades.open[i] = fade(fades.open[i], open ? 1 : 0, 2.2);
    fades.point[i] = fade(fades.point[i], pointed === i ? 1 : 0, 8);
    for (const screen of [main, second]) {
      if (!screen) continue;
      screen.uniforms.open.value = smoothstep(fades.open[i]);
      screen.uniforms.point.value = fades.point[i];
      if (screen === second && i === contact) screen.uniforms.point.value = Math.max(fades.point[i], fades.mail);
    }
  });
  // Going into a screen ends in its full page.
  if (close && arrived > 0.8 && !reading) openPage(desk);
  $('back').hidden = desk === null;
  $('hint').hidden = desk !== null;
  placeTag();
  if (shownView !== viewId()) {
    shownView = viewId();
    menuButtons.forEach((b, i) => b.setAttribute('aria-current', i === desk));
    markPanel();
  }
  const more = moving || fading;
  snap = false;
  return more;
}

const contact = sections.findIndex((s) => s.id === 'contact');
const email = sections[contact].contactMethods.find(({ href }) => href.startsWith('mailto:'));
const ray = new THREE.Raycaster();
const spot = new THREE.Vector2();
// What is under this point of the window: a desk index, 'globe', 'mail' (the small screen at Contact), or null. At a table, its own screen goes further in.
function pick(x, y) {
  spot.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  ray.setFromCamera(spot, camera);
  const hit = ray.intersectObjects(current.targets.map(({ mesh }) => mesh), false)[0];
  const globe = globeInView();
  const ball = globe && ray.ray.intersectSphere(globe, new THREE.Vector3());
  if (ball && (!hit || ball.distanceTo(camera.position) < hit.distance)) return 'globe';
  if (hit) {
    const { index, small } = current.targets.find(({ mesh }) => mesh === hit.object);
    return small && index === contact && turn.desk === contact && turn.arrived > 0.9 ? 'mail' : index;
  }
  // Screens are small on phones, so a tap just beside one counts too.
  let best = null;
  let least = 34;
  const near = (centre, what) => {
    centre.project(camera);
    const distance = Math.hypot(((centre.x + 1) / 2) * innerWidth - x, ((1 - centre.y) / 2) * innerHeight - y);
    if (centre.z < 1 && distance < least) { least = distance; best = what; }
  };
  current.desks.forEach((desk, index) => {
    const centre = desk.localToWorld(desk.userData.screen.clone());
    if (faces(desk, centre)) near(centre, index);
  });
  if (globe) near(globe.center.clone(), 'globe');
  return best;
}
// Is the camera on the side of this desk where the chair is?
const faces = (desk, centre) => new THREE.Vector3(0, 0, 1).applyQuaternion(desk.quaternion).dot(camera.position.clone().sub(centre)) > 0;
// From behind, the monitors stand in front of the globe.
const globeInView = () => (current.globe && !turn.close && faces(current.globe.host, current.globe.ball.center) ? current.globe.ball : null);
function point(what) {
  if (pointed === what) return;
  pointed = what;
  scroller.classList.toggle('over', what !== null);
  invalidate();
}
// A name above the screen or globe the pointer is on.
function placeTag() {
  $('tag').hidden = pointed === null;
  if ($('tag').hidden) return;
  const top = new THREE.Vector3();
  if (pointed === 'globe') {
    top.copy(current.globe.ball.center);
    top.y += GLOBE.radius + 0.03;
  } else if (pointed === 'mail') {
    const { geometry } = current.targets.find(({ index, small }) => small && index === contact).mesh;
    geometry.boundingBox ?? geometry.computeBoundingBox();
    geometry.boundingBox.getCenter(top);
    top.y = geometry.boundingBox.max.y + 0.04;
  } else {
    const { screen, view } = current.desks[pointed].userData;
    current.desks[pointed].localToWorld(top.set(screen.x, screen.y + view.height / 2 + 0.04, screen.z));
  }
  top.project(camera);
  $('tag').textContent = pointed === 'globe' ? 'Go to /bio' : pointed === 'mail' ? email.label : sections[pointed].title;
  $('tag').style.transform = `translate(${((top.x + 1) / 2) * innerWidth}px, ${((1 - top.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

let hold = null; // the finger or mouse button that is turning the scene
const CLICK = 6; // pixels a click may wander
scroller.addEventListener('pointerdown', (event) => {
  if (!turns() || state.free || hold || event.button || turn.close) return;
  hold = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0 };
  if (turn.desk === null) turn.grab();
  scroller.setPointerCapture(event.pointerId);
});
scroller.addEventListener('pointermove', (event) => {
  if (!turns() || state.free) return;
  if (event.pointerType === 'mouse') mouse = [event.clientX, event.clientY];
  if (!hold) return invalidate();
  if (event.pointerId !== hold.id) return;
  const [dx, dy] = [event.clientX - hold.x, event.clientY - hold.y];
  hold.far = Math.max(hold.far, Math.hypot(dx, dy));
  if (hold.far < CLICK || turn.desk !== null) return;
  Object.assign(hold, { x: event.clientX, y: event.clientY });
  point(null);
  scroller.classList.add('drag');
  $('hint').classList.add('off');
  turn.drag((dx * Math.PI) / clamp(innerWidth * 0.7, 380, 1000), dy / 700);
  invalidate();
});
const letGo = (event) => {
  if (event.pointerId !== hold?.id) return;
  const { far } = hold;
  hold = null;
  scroller.classList.remove('drag');
  if (turn.desk === null) turn.release(calm.matches || far < CLICK);
  if (far < CLICK && event.type === 'pointerup' && !turn.close) {
    const what = pick(event.clientX, event.clientY);
    if (what === 'globe') $('globe').click();
    else if (what === 'mail') location.href = email.href;
    else if (what !== null) goTo(`${what === turn.desk ? 'inside' : 'desk'}-${what + 1}`);
  }
  invalidate();
};
scroller.addEventListener('pointerup', letGo);
scroller.addEventListener('pointercancel', letGo);
scroller.addEventListener('pointerleave', () => { mouse = null; if (!hold) point(null); });

const menuButtons = sections.map(({ title }, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  // Like a click on the screens: first the table, then its page.
  b.onclick = () => goTo(`${turn.desk === i ? 'inside' : 'desk'}-${i + 1}`);
  $('menu').append(b);
  return b;
});
function goBack() {
  const from = turn.desk;
  if (from === null) return;
  if (turn.close) return goTo(`desk-${from + 1}`);
  // Back is about to disappear, so keep the keyboard's place in the menu.
  if ($('back').matches(':focus') || card.contains(document.activeElement)) menuButtons[from].focus({ preventScroll: true });
  goTo('far');
}
$('back').onclick = goBack;
$('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to look around. Tap a screen to open it.' : 'Drag to look around. Click a screen to open it.';

// A real button, placed over the drawn globe while that can be seen.
function placeGlobe() {
  const ball = turns() && !state.free ? globeInView() : null;
  $('globe').hidden = !ball;
  if (!ball) return;
  const at = ball.center.clone().project(camera);
  if (at.z > 1) { $('globe').hidden = true; return; }
  const size = Math.max(24, (ball.radius * innerHeight) / (Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(ball.center)));
  Object.assign($('globe').style, { left: `${((at.x + 1) / 2) * innerWidth - size / 2}px`, top: `${((1 - at.y) / 2) * innerHeight - size / 2}px`, width: `${size}px`, height: `${size}px` });
}
// Today's site is what becomes /bio.
$('globe').onclick = () => { location.href = '/'; };

/* ---------- The full section pages ---------- */
const loadPages = () => import('./pages.jsx');
let reading = false; // a page is open over the scene
async function openPage(index) {
  if (reading) return;
  reading = true;
  const section = sections[index];
  // Closing leads back to the table; in the older layouts, to the card.
  const leave = () => {
    reading = false;
    if (turns()) {
      goTo(`desk-${index + 1}`);
      menuButtons[index].focus({ preventScroll: true });
    } else $('card-open').focus({ preventScroll: true });
    invalidate();
  };
  let pages;
  try {
    pages = await loadPages();
  } catch {
    leave();
    return toast(`The ${section.title} page could not load. Please try again.`);
  }
  // Left again while it was loading.
  if (turns() && !(turn.close && turn.desk === index)) { reading = false; return invalidate(); }
  // Nothing behind the page can be reached or moves while it is open.
  const behind = [...document.body.children].filter((el) => el.id !== 'page');
  const were = behind.map((el) => el.inert);
  behind.forEach((el) => { el.inert = true; });
  pages.openPage(section, () => {
    behind.forEach((el, i) => { el.inert = were[i]; });
    leave();
  });
}
$('card-open').onclick = () => openPage(cardIndex);

// Let the wheel scroll the journey while the pointer is over the card.
card.addEventListener('wheel', (event) => { cancelAnimationFrame(glide); scroller.scrollTop += event.deltaY; }, { passive: true });
let touchY = 0;
card.addEventListener('touchstart', (event) => { touchY = event.touches[0].clientY; }, { passive: true });
card.addEventListener('touchmove', (event) => {
  const y = event.touches[0].clientY;
  scroller.scrollTop += (touchY - y) * 1.6;
  touchY = y;
}, { passive: true });

/* ---------- Panel ---------- */
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600);
}
const button = (parent, label, onClick) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = onClick;
  $(parent).append(b);
  return b;
};
const layoutButtons = Object.entries(layouts).map(([id, { name }]) => [id, button('layouts', name, () => {
  const keep = viewId();
  if (state.free) setFree(false);
  state.layout = id;
  setup(keep);
})]);
const backButtons = Object.entries(BACKS).map(([id, [name]]) => [id, button('backs', name, () => {
  state.back = id;
  scene.background = backdrop();
  markPanel();
  invalidate();
})]);
const viewButtons = [
  ['far', 'Far view'], ['approach', 'Approach'],
  ...sections.map((s, i) => [`desk-${i + 1}`, `Desk ${i + 1}`]),
  ['inside', 'Inside screen'],
].map(([id, label]) => [id, button('views', label, () => goTo(id === 'inside' ? `inside-${(nearestStop().id.match(/\d/) ?? [1])[0]}` : id))]);

function markPanel() {
  const id = viewId();
  layoutButtons.forEach(([id, b]) => b.setAttribute('aria-pressed', id === state.layout));
  $('views').hidden = turns();
  if (!turns()) viewButtons.forEach(([view, b]) => {
    b.hidden = !journey.stops.some((s) => s.id === view || s.id.startsWith(`${view}-`));
    b.setAttribute('aria-pressed', id === view || id.startsWith(`${view}-`));
  });
  $('backs').hidden = !current.layout.white;
  backButtons.forEach(([id, b]) => b.setAttribute('aria-pressed', id === state.back));
  $('enter').hidden = Boolean(current.layout.openingOnly) || turns();
  $('enter').textContent = state.enter === 'full' ? 'Entry: full screen' : 'Entry: keep the frame';
  const query = new URLSearchParams({ layout: state.layout, view: id });
  if (current.layout.white) query.set('back', state.back);
  if (state.enter === 'full' && !turns()) query.set('enter', 'full');
  if (document.body.classList.contains('clean')) query.set('ui', '0');
  if (`?${query}` !== location.search) queueAddress(`?${query}`);
}
let addressTimer;
function queueAddress(address) {
  clearTimeout(addressTimer);
  addressTimer = setTimeout(() => history.replaceState(null, '', address), 120);
}

$('enter').onclick = () => {
  state.enter = state.enter === 'full' ? 'frame' : 'full';
  resize(nearestStop().id.replace(/^(desk|far|approach).*/, (id) => id));
};
function setFree(on) {
  state.free = on;
  document.body.classList.toggle('free', on);
  $('free').setAttribute('aria-pressed', on);
  $('copy').hidden = !on;
  orbit.enabled = on;
  if (on) {
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    // Circle the middle of the tables; elsewhere, a point just ahead.
    const reach = current.layout.openingOnly || turns() ? Math.max(1, -(camera.position.x * ahead.x + camera.position.z * ahead.z)) : 2;
    orbit.target.copy(camera.position).addScaledVector(ahead, reach);
    $('hero').style.visibility = 'hidden';
    card.hidden = $('back').hidden = $('hint').hidden = $('tag').hidden = true;
    toast('Drag to orbit, scroll to zoom, right-drag to move.');
  }
  invalidate();
}
$('free').onclick = () => setFree(!state.free);
$('copy').onclick = async () => {
  const round = (p) => p.toArray().map((n) => Number(n.toFixed(2)));
  const text = JSON.stringify({ layout: state.layout, pos: round(camera.position), look: round(orbit.target), fov: Math.round(camera.fov) });
  try {
    await navigator.clipboard.writeText(text);
    toast(`Copied: ${text}`);
  } catch {
    toast(text);
  }
};
const setClean = (on) => { document.body.classList.toggle('clean', on); $('panel').hidden = on; markPanel(); };
$('hide').onclick = () => { setClean(true); toast('Press H to show the controls again.'); };

addEventListener('keydown', (event) => {
  if (reading) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key.toLowerCase() === 'h') return setClean(!$('panel').hidden);
  if (turns() && !state.free) {
    if (event.key === 'Escape') return goBack();
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.code];
    if (!way) return;
    event.preventDefault();
    if (turn.desk !== null) return goTo(`${turn.close ? 'inside' : 'desk'}-${((turn.desk + way + sections.length) % sections.length) + 1}`);
    turn.turnBy((way * Math.PI) / 4);
    $('hint').classList.add('off');
    return invalidate();
  }
  if (state.free || (event.code === 'Space' && event.target.closest?.('button'))) return;
  const direction = { ArrowRight: 1, ArrowDown: 1, Space: 1, ArrowLeft: -1, ArrowUp: -1 }[event.code];
  if (!direction) return;
  event.preventDefault();
  const index = journey.stops.indexOf(nearestStop()) + direction;
  if (journey.stops[index]) goTo(journey.stops[index].id);
});
scroller.addEventListener('scroll', invalidate, { passive: true });
addEventListener('resize', () => resize());
calm.addEventListener('change', invalidate);

/* ---------- Start ---------- */
const wanted = params.get('view') === 'inside' ? 'inside-1' : params.get('view');
setup(wanted ?? 'far');
if (params.get('ui') === '0') setClean(true);

// For checking the drafts: is the camera ever inside an object?
window.draft = {
  goTo, state, fades, renderer, camera, orbit, turn, pick,
  touching(position, margin = 0.04) {
    const p = new THREE.Vector3();
    return current.solids.filter(({ box, inverse }) => box.distanceToPoint(p.copy(position).applyMatrix4(inverse)) < margin).map(({ name }) => name);
  },
  hits(margin = 0.04, samples = 1500) {
    const found = {};
    const p = new THREE.Vector3();
    for (let i = 0; i <= samples; i += 1) {
      const at = (i / samples) * journey.total;
      const { pos } = journey.pose(at);
      for (const { box, inverse, name } of current.solids) {
        if (box.distanceToPoint(p.copy(pos).applyMatrix4(inverse)) < margin) (found[name] ??= []).push(Number(at.toFixed(2)));
      }
    }
    return Object.entries(found).map(([name, at]) => `${name}: ${at[0]} to ${at.at(-1)}`);
  },
  jump(id) { scroller.scrollTop = journey.find(id).at * viewHeight(); state.shown = journey.find(id).at; invalidate(); },
  at(position) { state.shown = position; scroller.scrollTop = position * viewHeight(); invalidate(); },
  get stops() { return journey.stops.map(({ id, at }) => ({ id, at })); },
};
document.documentElement.dataset.ready = 'true';
