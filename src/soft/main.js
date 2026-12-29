// The scene at /: four tables you turn, click and go into.
import * as THREE from 'three';
import { inject } from '@vercel/analytics';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, smoothstep } from '../utils/progress.js';
import { DESK, buildDesk } from './desk.js';
import { softFloor } from './floor.js';
import { GLOBE } from './globe.js';
import { bake, canvasTexture } from './kit.js';
import { layout } from './layout.js';
import { createName, hidesName } from './name.js';
import { whenLoaded } from './real.js';
import { createScreens, sections } from './screens.js';
import { createStops } from './stops.js';
import { createTurn } from './turn.js';

inject();
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('stage'); // where drags and clicks land

/* ---------- Scene ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, stencil: true });
} catch {
  // /bio has the same sections and works without WebGL2.
  location.replace('/bio/');
  throw new Error('WebGL2 is not available');
}
const isPhone = () => Math.min(innerWidth, innerHeight) < 600;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = !isPhone();
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = backdrop('#e6ece5', '#b7c4b9');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;
pmrem.dispose();

const directional = (color, intensity, from) => {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...from);
  return light;
};
const key = directional('#fff6ea', 1.5, [2.5, 7, 4.5]);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 26 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
key.shadow.radius = 5;
scene.add(
  new THREE.HemisphereLight('#ffffff', '#e6e9e8', 1.1),
  key,
  directional('#dfeffa', 0.5, [-5, 3.5, 2]),
  directional('#e8f4f6', 0.5, [-2, 5, -5]),
);

// The background: bright behind the tables, a little darker around them.
function backdrop(light, dark) {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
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
}

const camera = new THREE.PerspectiveCamera(35, 1, 0.03, 60);
camera.rotation.order = 'YXZ';

const { list: screens, advance } = createScreens();
whenLoaded(() => invalidate());

const desks = layout.desks.map((place, index) => {
  const desk = buildDesk(index, screens[index]);
  desk.position.set(place.x, place.y, place.z);
  desk.rotation.y = place.ry;
  return desk;
});
const tables = bake(new THREE.Group().add(...desks));
tables.children.forEach(({ material }) => { if (!material.userData.chair) hidesName(material); });
// What a click can land on: each desk's screens, which are one mesh each because no two share a material.
const targets = tables.children.flatMap((mesh) => {
  const index = screens.findIndex(({ main, second }) => mesh.material === main || mesh.material === second);
  return index < 0 ? [] : [{ mesh, index, small: mesh.material === screens[index].second }];
});
const shadows = [
  softFloor(renderer, tables),
  // One sheet of shadow over all four tabletops.
  softFloor(renderer, tables, { w: 3.58, d: 1.6, y: DESK.top + 0.0004, reach: 2.2, rays: 110, fade: false, dark: 0.6, color: [0.2, 0.12, 0.06] }),
];
tables.add(...shadows);
scene.add(tables);
// The globe that leads to /bio, on the one table that has it.
const host = desks.find((desk) => desk.userData.globe);
const globe = { host, ball: new THREE.Sphere(host.localToWorld(host.userData.globe.clone()), GLOBE.radius) };

/* ---------- Moving around ---------- */
const turn = createTurn();
const name = createName($('name').textContent, $('badge')); // behind the tables and in front of the chairs
$('badge').textContent = $('job').textContent;
scene.add(name.mesh);

function resize(fresh) {
  const [w, h] = [innerWidth, innerHeight];
  renderer.setPixelRatio(Math.min(devicePixelRatio, isPhone() ? 1 : 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  turn.fit(createStops(layout, desks, camera.aspect), camera.aspect, fresh);
  snap = true;
  invalidate();
}

// The camera counts its stops: 0 is the first table, 1 its screen, 2 the second table; null is the turning view.
function goTo(index, inside = false) {
  if (index !== null) loadPages().catch(() => {}); // ready before the second click
  turn.go(index === null ? null : index * 2 + Number(inside), calm.matches);
  snap = calm.matches;
  point(null);
  menuButtons.forEach((b, i) => b.setAttribute('aria-current', i === index));
  invalidate();
}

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
  const moving = drawTurn(now, Math.min((now - last) / 1000, 0.05));
  last = now;
  camera.updateMatrixWorld();
  name.place(camera, smoothstep(fades.name));
  placeGlobe();
  renderer.render(scene, camera);
  if (moving) invalidate();
  else wallpaper();
}

/* ---------- The scene you turn and click ---------- */
let snap = true; // show the next frame's fades finished
let fading = false;
const fades = { mail: 0, name: 0, open: [0, 0, 0, 0], point: [0, 0, 0, 0] };
let pointed = null; // the desk index under the pointer, 'globe', or 'mail'
let mouse = null; // where the mouse is, because the scene moves under it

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
  const hit = ray.intersectObjects(targets.map(({ mesh }) => mesh), false)[0];
  const glass = globeInView();
  const ball = glass && ray.ray.intersectSphere(glass, new THREE.Vector3());
  if (ball && (!hit || ball.distanceTo(camera.position) < hit.distance)) return 'globe';
  if (hit) {
    const { index, small } = targets.find(({ mesh }) => mesh === hit.object);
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
  desks.forEach((desk, index) => {
    const centre = desk.localToWorld(desk.userData.screen.clone());
    if (faces(desk, centre)) near(centre, index);
  });
  if (glass) near(glass.center.clone(), 'globe');
  return best;
}
// Is the camera on the side of this desk where the chair is?
const faces = (desk, centre) => new THREE.Vector3(0, 0, 1).applyQuaternion(desk.quaternion).dot(camera.position.clone().sub(centre)) > 0;
// From behind, the monitors stand in front of the globe.
const globeInView = () => (!turn.close && faces(globe.host, globe.ball.center) ? globe.ball : null);
function point(what) {
  if (pointed === what) return;
  pointed = what;
  stage.classList.toggle('over', what !== null);
  invalidate();
}
// A name above the screen or globe the pointer is on.
function placeTag() {
  $('tag').hidden = pointed === null;
  if ($('tag').hidden) return;
  const top = new THREE.Vector3();
  if (pointed === 'globe') {
    top.copy(globe.ball.center);
    top.y += GLOBE.radius + 0.03;
  } else if (pointed === 'mail') {
    const { geometry } = targets.find(({ index, small }) => small && index === contact).mesh;
    geometry.boundingBox ?? geometry.computeBoundingBox();
    geometry.boundingBox.getCenter(top);
    top.y = geometry.boundingBox.max.y + 0.04;
  } else {
    const { screen, view } = desks[pointed].userData;
    desks[pointed].localToWorld(top.set(screen.x, screen.y + view.height / 2 + 0.04, screen.z));
  }
  top.project(camera);
  $('tag').textContent = pointed === 'globe' ? 'Go to /bio' : pointed === 'mail' ? email.label : sections[pointed].title;
  $('tag').style.transform = `translate(${((top.x + 1) / 2) * innerWidth}px, ${((1 - top.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

let hold = null; // the finger or mouse button that is turning the scene
const CLICK = 6; // pixels a click may wander
stage.addEventListener('pointerdown', (event) => {
  if (hold || event.button || turn.close) return;
  hold = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0 };
  if (turn.desk === null) turn.grab();
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') mouse = [event.clientX, event.clientY];
  if (!hold) return invalidate();
  if (event.pointerId !== hold.id) return;
  const [dx, dy] = [event.clientX - hold.x, event.clientY - hold.y];
  hold.far = Math.max(hold.far, Math.hypot(dx, dy));
  if (hold.far < CLICK || turn.desk !== null) return;
  Object.assign(hold, { x: event.clientX, y: event.clientY });
  point(null);
  stage.classList.add('drag');
  $('hint').classList.add('off');
  turn.drag((dx * Math.PI) / clamp(innerWidth * 0.7, 380, 1000), dy / 700);
  invalidate();
});
const letGo = (event) => {
  if (event.pointerId !== hold?.id) return;
  const { far } = hold;
  hold = null;
  stage.classList.remove('drag');
  if (turn.desk === null) turn.release(calm.matches || far < CLICK);
  if (far < CLICK && event.type === 'pointerup' && !turn.close) {
    const what = pick(event.clientX, event.clientY);
    if (what === 'globe') $('globe').click();
    else if (what === 'mail') location.href = email.href;
    else if (what !== null) goTo(what, what === turn.desk);
  }
  invalidate();
};
stage.addEventListener('pointerup', letGo);
stage.addEventListener('pointercancel', letGo);
stage.addEventListener('pointerleave', () => { mouse = null; if (!hold) point(null); });

const menuButtons = sections.map(({ title }, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  // Like a click on the screens: first the table, then its page.
  b.onclick = () => goTo(i, turn.desk === i);
  $('menu').append(b);
  return b;
});
function goBack() {
  const from = turn.desk;
  if (from === null) return;
  if (turn.close) return goTo(from);
  // Back is about to disappear, so keep the keyboard's place in the menu.
  if ($('back').matches(':focus')) menuButtons[from].focus({ preventScroll: true });
  goTo(null);
}
$('back').onclick = goBack;
$('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to look around. Tap a screen to open it.' : 'Drag to look around. Click a screen to open it.';

// A real button, placed over the drawn globe while that can be seen.
function placeGlobe() {
  const ball = globeInView();
  $('globe').hidden = !ball;
  if (!ball) return;
  const at = ball.center.clone().project(camera);
  if (at.z > 1) { $('globe').hidden = true; return; }
  const size = Math.max(24, (ball.radius * innerHeight) / (Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(ball.center)));
  Object.assign($('globe').style, { left: `${((at.x + 1) / 2) * innerWidth - size / 2}px`, top: `${((1 - at.y) / 2) * innerHeight - size / 2}px`, width: `${size}px`, height: `${size}px` });
}
$('globe').onclick = () => { location.href = '/bio/'; };

/* ---------- The full section pages ---------- */
const loadPages = () => import('./pages.jsx');
let reading = false; // a page is open over the scene
async function openPage(index) {
  if (reading) return;
  reading = true;
  const section = sections[index];
  // Closing leads back to the table.
  const leave = () => {
    reading = false;
    goTo(index);
    menuButtons[index].focus({ preventScroll: true });
  };
  let pages;
  try {
    pages = await loadPages();
  } catch {
    leave();
    return toast(`The ${section.title} page could not load. Please try again.`);
  }
  // Left again while it was loading.
  if (!(turn.close && turn.desk === index)) { reading = false; return invalidate(); }
  // Nothing behind the page can be reached or moves while it is open.
  const behind = [...document.body.children].filter((el) => el.id !== 'page');
  const were = behind.map((el) => el.inert);
  behind.forEach((el) => { el.inert = true; });
  pages.openPage(section, () => {
    behind.forEach((el, i) => { el.inert = were[i]; });
    leave();
  });
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600);
}

/* ---------- Keyboard and window ---------- */
addEventListener('keydown', (event) => {
  if (reading || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Escape') return goBack();
  const way = { ArrowRight: 1, ArrowLeft: -1 }[event.code];
  if (!way) return;
  event.preventDefault();
  if (turn.desk !== null) return goTo((turn.desk + way + sections.length) % sections.length, turn.close);
  turn.turnBy((way * Math.PI) / 4);
  $('hint').classList.add('off');
  invalidate();
});
addEventListener('resize', () => resize());
calm.addEventListener('change', invalidate);

$('menu').hidden = false;
renderer.shadowMap.needsUpdate = true;
resize(true);
