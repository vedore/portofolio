// The room around the desks: floor, walls with windows, and Lisbon outside.
import * as THREE from 'three';
import { box, canvasTexture, cyl, group, mat, plane, random, rbox, rod } from './kit.js';
import { books, microscope, plant } from './props.js';

const WALL = mat('#41574f', 0.95);
const TRIM = mat('#1a2322', 0.6, 0.2);
const CEILING = mat('#2a3733', 1);
const HEIGHT = 5.7;
const clamp01 = (value) => Math.min(1, Math.max(0, value));

let floorMaterial;
function floor(size) {
  if (!floorMaterial) {
    const map = canvasTexture(1024, 1024, (ctx, w, h) => {
      const rnd = random(11);
      for (let row = 0; row < 8; row += 1) {
        let x = -rnd() * 300;
        while (x < w) {
          const length = 330 + rnd() * 260;
          ctx.fillStyle = `hsl(${22 + rnd() * 6} ${26 + rnd() * 8}% ${22 + rnd() * 7}%)`;
          ctx.fillRect(x, row * 128, length - 2, 126);
          ctx.strokeStyle = 'rgba(10,4,0,0.14)';
          for (let k = 0; k < 9; k += 1) {
            const y = row * 128 + 8 + rnd() * 110;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + length - 2, y + rnd() * 6 - 3);
            ctx.stroke();
          }
          x += length;
        }
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(15, 15);
    floorMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.02 });
  }
  if (!size) return plane(30, 30, floorMaterial, [0, 0, 6], [-Math.PI / 2, 0, 0]);
  // A closed room's floor ends at its walls, or it would show outside the windows.
  const boards = plane(size, size, floorMaterial, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const { uv } = boards.geometry.attributes;
  uv.array.forEach((n, i, all) => { all[i] = (n * size) / 30; });
  return boards;
}

// Lisbon on a clear day, drawn in code: hills, houses, the river and the red bridge.
// The picture covers 300 degrees: x = 0 to 4096 is the side with the bridge, and MORE
// pixels to the left of it are for windows on the left wall, so the bridge never repeats.
const MORE = 2048;
let cityMaterial;
export function city() {
  if (!cityMaterial) {
    const map = canvasTexture(4096 + MORE, 1024, (ctx, full, h) => {
      const w = full - MORE;
      ctx.translate(MORE, 0);
      const rnd = random(21);
      const extra = random(34);
      const horizon = 610;
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#3f8fd0');
      sky.addColorStop(0.55, '#7dbbe6');
      sky.addColorStop(1, '#d3e8f2');
      ctx.fillStyle = sky;
      ctx.fillRect(-MORE, 0, full, horizon);
      const water = ctx.createLinearGradient(0, horizon, 0, h);
      water.addColorStop(0, '#8fc0da');
      water.addColorStop(0.2, '#4f93bb');
      water.addColorStop(1, '#2d6b93');
      ctx.fillStyle = water;
      ctx.fillRect(-MORE, horizon, full, h - horizon);

      // Far bank.
      ctx.fillStyle = '#7f9c8b';
      ctx.beginPath();
      ctx.moveTo(-MORE, horizon + 2);
      for (let x = -MORE; x <= w; x += 32) ctx.lineTo(x, horizon - 24 - Math.sin(x * 0.004) * 14 - Math.sin(x * 0.011) * 7);
      ctx.lineTo(w, horizon + 2);
      ctx.fill();
      for (let i = 0; i < 260; i += 1) {
        ctx.fillStyle = `rgba(250,244,232,${0.35 + rnd() * 0.5})`;
        ctx.fillRect(rnd() * w, horizon - 3 - rnd() * 16, 4, 3);
      }

      // Bridge: both towers stand to the right of the pillar in the opening view.
      const [start, a, b, end] = [2110, 2232, 2492, 2614];
      const deck = horizon - 34;
      const top = deck - 82;
      const red = '#b8432f';
      ctx.fillStyle = red;
      ctx.fillRect(1700, deck, 1720, 4);
      for (const x of [a, b]) {
        ctx.fillRect(x - 7, top, 4, horizon + 4 - top);
        ctx.fillRect(x + 3, top, 4, horizon + 4 - top);
        for (let y = top + 5; y < horizon; y += 19) ctx.fillRect(x - 5, y, 10, 3);
      }
      ctx.strokeStyle = red;
      ctx.lineWidth = 2.4;
      const cable = (x0, y0, x1, y1, dip) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) / 2, dip, x1, y1);
        ctx.stroke();
      };
      const low = deck + 66; // the main cable almost touches the deck halfway
      cable(a, top, b, top, low);
      cable(start, deck, a, top, deck - 12);
      cable(b, top, end, deck, deck - 12);
      ctx.lineWidth = 1;
      for (let x = a + 13; x < b - 6; x += 13) {
        const t = (x - a) / (b - a);
        ctx.beginPath();
        ctx.moveTo(x, top + 2 * t * (1 - t) * (low - top));
        ctx.lineTo(x, deck);
        ctx.stroke();
      }

      // The castle on the hill to the left.
      const castle = (x, y) => {
        const stone = ctx.createLinearGradient(0, y - 60, 0, y + 50);
        stone.addColorStop(0, '#d9c6a0');
        stone.addColorStop(1, '#b59c74');
        ctx.fillStyle = stone;
        const block = (left, top, width) => {
          ctx.fillRect(left, top, width, y + 60 - top);
          for (let k = left; k < left + width - 3; k += 10) ctx.fillRect(k, top - 6, 6, 7);
        };
        block(x - 150, y - 8, 300);
        [[-160, 34, 30], [-84, 48, 26], [-10, 60, 34], [70, 44, 26], [132, 34, 30]].forEach(([dx, up, width]) => block(x + dx, y - up, width));
      };

      // Hills of small houses on both sides, each row lower and nearer than the last.
      const facades = [[42, 45], [36, 30], [200, 22], [48, 60], [14, 48], [40, 14]];
      const hill = (from, to, base, tall, rnd) => {
        for (let row = 0; row < 9; row += 1) {
          const near = row / 8;
          for (let x = from - rnd() * 40; x < to;) {
            const width = 22 + near * 14 + rnd() * 26;
            const t = clamp01((x - from) / (to - from));
            const top = base - Math.sin(Math.PI * t) ** 0.6 * tall * (1 - near) - 26 - rnd() * 26 + near * 70;
            const height = 60 + near * 160;
            const [hue, saturation] = facades[Math.floor(rnd() * facades.length)];
            ctx.fillStyle = `hsl(${hue} ${saturation}% ${84 - near * 8 + rnd() * 8}%)`;
            ctx.fillRect(x, top, width, height);
            ctx.fillStyle = `hsl(14 52% ${50 - near * 6 + rnd() * 7}%)`;
            ctx.beginPath();
            ctx.moveTo(x - 2, top + 1);
            ctx.lineTo(x + 6, top - 9);
            ctx.lineTo(x + width - 6, top - 9);
            ctx.lineTo(x + width + 2, top + 1);
            ctx.fill();
            for (let wy = top + 7; wy < top + 40; wy += 14) {
              for (let wx = x + 5; wx < x + width - 6; wx += 10) {
                ctx.fillStyle = `rgba(52,68,80,${0.45 + rnd() * 0.3})`;
                ctx.fillRect(wx, wy, 4, 7);
              }
            }
            x += width;
          }
        }
      };
      hill(-300, 1700, 640, 200, rnd);
      hill(3280, 4500, 640, 180, rnd);
      hill(-2200, -780, 640, 150, extra);
      castle(-250, 408);
      hill(-1050, 560, 640, 170, extra);
    });
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = -1; // seen from inside the cylinder
    cityMaterial = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false });
  }
  const right = (100 * Math.PI) / 180; // from the middle of the back wall to the picture's right end
  const arc = (300 * Math.PI) / 180;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 15, 108, 1, true, Math.PI - right, arc), cityMaterial);
  m.position.y = 3.2;
  return m;
}

// Wall from a to b, seen from the inside, with rectangular window openings.
function wall([ax, az], [bx, bz], windows = [], { sill = 1.42, head = 3.0, panes = 1.1, height = HEIGHT } = {}) {
  const length = Math.hypot(bx - ax, bz - az);
  const ry = Math.atan2(-(bz - az), bx - ax);
  const parts = [];
  const slab = (x0, x1, y0, y1) => x1 - x0 > 0.001 && parts.push(box(x1 - x0, y1 - y0, 0.2, WALL, [(x0 + x1) / 2, (y0 + y1) / 2, -0.1]));
  let from = -length / 2;
  for (const [x0, x1] of windows) {
    slab(from, x0, 0, height);
    slab(x0, x1, 0, sill);
    slab(x0, x1, head, height);
    from = x1;
    const count = Math.max(1, Math.round((x1 - x0) / panes));
    for (let i = 0; i <= count; i += 1) parts.push(box(0.035, head - sill, 0.06, TRIM, [x0 + ((x1 - x0) * i) / count, (sill + head) / 2, -0.1]));
    for (const y of [sill, head, sill + (head - sill) * 0.7]) parts.push(box(x1 - x0, 0.035, 0.06, TRIM, [(x0 + x1) / 2, y, -0.1]));
    parts.push(rbox(x1 - x0 + 0.12, 0.03, 0.26, 0.008, mat('#6b4630', 0.6), [(x0 + x1) / 2, sill - 0.012, -0.04]));
  }
  slab(from, length / 2, 0, height);
  parts.push(box(length, 0.1, 0.02, TRIM, [0, 0.05, 0.01]));
  return group(parts, [(ax + bx) / 2, 0, (az + bz) / 2], ry);
}

function shelf(width, seed, extra, trailing, full) {
  const wood = mat('#6b4630', 0.6);
  const colors = ['#b84a35', '#e0c27a', '#2f6f5b', '#ddd5c0', '#4c7f93', '#7c3b33', '#d8a24a', '#35564b'];
  const rnd = random(seed);
  const pick = (n) => Array.from({ length: n }, () => colors[Math.floor(rnd() * colors.length)]);
  const parts = [];
  [0, 0.42].forEach((y, row) => {
    parts.push(rbox(width, 0.026, 0.24, 0.006, wood, [0, y, 0.12]));
    for (const s of [-1, 1]) parts.push(box(0.02, 0.09, 0.16, TRIM, [s * (width / 2 - 0.15), y - 0.055, 0.08]));
    const run = books(pick(full ? full[row] : 9 + row * 2), { upright: true, seed: seed + row });
    run.position.set(row || full ? -width / 2 + 0.08 : width / 2 - 0.52, y + 0.013, 0.11);
    parts.push(run);
  });
  if (trailing) {
    const leaves = plant({ seed, leaves: 14 });
    leaves.position.set(-width / 2 + 0.22, 0.013, 0.12);
    parts.push(leaves);
  }
  if (extra) {
    extra.position.set(width / 2 - 0.2, 0.433, 0.12);
    parts.push(extra);
  }
  return group(parts);
}

const poster = (w, h, colors) => group([
  rbox(w, h, 0.02, 0.004, TRIM, [0, 0, 0.01]),
  plane(w - 0.04, h - 0.04, mat('#d9d2bf', 0.9), [0, 0, 0.021]),
  ...colors.map((c, i) => cyl(w * (0.3 - i * 0.075), w * (0.3 - i * 0.075), 0.001, mat(c, 0.9), [0, h * 0.06, 0.022 + i * 0.0012], [Math.PI / 2, 0, 0])),
]);

export function buildRoom({ corners, windows, options, floorSize, platform, pillar, shelves = [], posters = [], plants = [], rug }) {
  const parts = [floor(floorSize)];
  const { height = HEIGHT } = options;
  corners.slice(0, -1).forEach((corner, i) => parts.push(wall(corner, corners[i + 1], windows[i], options)));
  // The ceiling follows the walls, so the sun only comes in through the windows.
  const outline = new THREE.Shape(corners.map(([x, z]) => new THREE.Vector2(x, z)));
  const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(outline), CEILING);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = height;
  parts.push(ceiling);
  if (platform) {
    const { x, z, w, d, h } = platform;
    parts.push(rbox(w, h, d, 0.012, mat('#4b3324', 0.6), [x, h / 2, z]));
    parts.push(box(w, 0.012, 0.03, mat('#d8a24a', 0.5), [x, h - 0.03, z + d / 2 + 0.002]));
  }
  // The round pillar in the middle of the carousel's desks, dark like the walls so the name stays readable.
  if (pillar) parts.push(cyl(pillar.radius, pillar.radius, height, WALL, [0, height / 2, 0], undefined, 64));
  if (rug) {
    const wool = mat(rug.color, 1);
    if (rug.radius) {
      parts.push(cyl(rug.radius, rug.radius, 0.012, wool, [rug.x, 0.006, rug.z], undefined, 64));
      parts.push(cyl(rug.radius * 0.86, rug.radius * 0.86, 0.013, mat(rug.inner, 1), [rug.x, 0.007, rug.z], undefined, 64));
    } else {
      parts.push(box(rug.w, 0.012, rug.d, wool, [rug.x, 0.006, rug.z]));
      parts.push(box(rug.w - 0.2, 0.013, rug.d - 0.2, mat(rug.inner, 1), [rug.x, 0.007, rug.z]));
    }
  }
  shelves.forEach(({ at, ry, width = 1.5, seed = 7, scope, trailing = true, full }) => parts.push(group([shelf(width, seed, scope && microscope(), trailing, full)], at, ry)));
  posters.forEach(({ at, ry, w = 0.5, h = 0.7, colors }) => parts.push(group([poster(w, h, colors)], at, ry)));
  plants.forEach(({ at, scale = 3.2, seed = 12, pot = '#b56b4a', tall }) => {
    const p = plant({ scale, seed, pot, tall, leaves: 22 });
    p.position.set(...at);
    parts.push(p);
  });
  return group(parts);
}
