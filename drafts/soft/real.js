// The tables of the white scene, with real materials and fine shapes.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cyl, group, mat, plane, rod } from './kit.js';

const manager = new THREE.LoadingManager();
export const whenLoaded = (done) => { manager.onLoad = done; };
const loader = new THREE.TextureLoader(manager);
const image = (name, color) => {
  const texture = loader.load(new URL(`./assets/${name}.jpg`, import.meta.url).href);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
const bumps = (x) => new THREE.Vector2(x, x);
const real = (options, size) => {
  const material = new THREE.MeshStandardMaterial(options);
  material.userData.size = size; // metres covered by one picture
  return material;
};
const OAK = real({ map: image('oak_color', true), normalMap: image('oak_normal'), roughnessMap: image('oak_rough'), normalScale: bumps(0.8), roughness: 1, color: '#d6b088', envMapIntensity: 0.75 }, 1.1);
const WOOL = real({ map: image('wool_color', true), normalMap: image('wool_normal'), normalScale: bumps(1.1), roughness: 1, color: '#c9ccce', envMapIntensity: 0.5 }, 0.24);
const SEATS = { grey: WOOL, green: Object.assign(WOOL.clone(), { color: new THREE.Color('#12a578') }) };
const LINEN = image('linen_normal');
const canvas = (color) => real({ map: WOOL.map, normalMap: LINEN, normalScale: bumps(1.8), roughness: 1, color, envMapIntensity: 0.45 }, 0.13);
const BAGS = { charcoal: canvas('#5d6266'), sand: canvas('#e6d6bb'), grey: canvas('#a9adae') };
const WEBBING = real({ normalMap: LINEN, normalScale: bumps(1.6), roughness: 0.85, color: '#1f2223' }, 0.05);
const BLACK = mat('#1b1d1e', 0.55, 0.35); // powder-coated steel
const PLASTIC = mat('#232627', 0.6, 0.05);
const CHROME = mat('#c9cccd', 0.18, 1);
const ALU = mat('#b4b8b9', 0.36, 0.95);
const ALU_DARK = mat('#8c9091', 0.45, 0.9);
const PAINT = mat('#c3c7c5', 0.55, 0.15); // painted steel
const MAT = real({ color: '#2b2f30', roughness: 0.96, normalMap: WOOL.normalMap, normalScale: bumps(0.35) }, 0.1);

// Lays the picture on from the side each surface faces, at its real size.
function wrap(geometry, material) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const size = material.userData.size ?? 1;
  const { position: p, normal: n } = g.attributes;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const face = [n.getX(i) + n.getX(i + 1) + n.getX(i + 2), n.getY(i) + n.getY(i + 1) + n.getY(i + 2), n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)].map(Math.abs);
    const axis = face.indexOf(Math.max(...face));
    for (let k = i; k < i + 3; k += 1) {
      uv[k * 2] = (axis === 0 ? p.getZ(k) : p.getX(k)) / size;
      uv[k * 2 + 1] = (axis === 1 ? p.getZ(k) : p.getY(k)) / size;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// A block with truly round edges that can swell like a cushion and be bent or tapered.
function soft(w, h, d, r, material, { swell = [0, 0, 0], shape, detail = 14 } = {}) {
  const half = [w / 2, h / 2, d / 2];
  const n = (length) => Math.max(4, Math.min(detail, Math.round(length / 0.012)));
  let g = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    // Move grid lines into the round corners, where the detail is needed.
    ['x', 'y', 'z'].forEach((axis, k) => {
      const t = v[axis] / half[k];
      v[axis] = half[k] * Math.sign(t) * (1 - Math.max(0, 1 - Math.abs(t)) ** 1.5);
      inner[axis] = Math.max(-half[k] + r, Math.min(half[k] - r, v[axis]));
    });
    const [x, y, z] = [v.x / half[0], v.y / half[1], v.z / half[2]];
    v.sub(inner);
    if (v.lengthSq() > 0) v.setLength(r);
    v.add(inner);
    v.x += x * swell[0] * (1 - y * y) * (1 - z * z);
    v.y += y * swell[1] * (1 - x * x) * (1 - z * z);
    v.z += z * swell[2] * (1 - x * x) * (1 - y * y);
    shape?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(wrap(g, material), material);
}
const at = (mesh, position, rotation = [0, 0, 0]) => {
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  return mesh;
};

// A flat plate with rounded corners seen from above, and a fine bevel. Its bottom is at y = 0.
function slab(w, d, h, corner, material, bevel = 0.0015) {
  const [x, y, r] = [w / 2 - bevel, d / 2 - bevel, Math.max(0.0005, corner - bevel)];
  const outline = new THREE.Shape();
  outline.moveTo(-x + r, -y);
  outline.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  outline.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  outline.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  outline.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(outline, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.rotateX(-Math.PI / 2).translate(0, bevel, 0);
  return new THREE.Mesh(wrap(g, material), material);
}

const cord = (points, radius, material) =>
  new THREE.Mesh(wrap(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 6, radius, 8), material), material);

// `base` turns the wheels and `turn` the seat above them. `lift` is how much higher the seat stands than usual.
function chair({ turn, base, lift, lean: back, cloth, arms }) {
  const WOOLLY = SEATS[cloth];
  // The back curves around the sitter and leans away a little.
  const around = (v) => {
    const a = v.x / 0.42;
    const r = 0.42 - v.z;
    v.x = Math.sin(a) * r;
    v.z = 0.42 - Math.cos(a) * r;
  };
  const waterfall = (v) => { if (v.z > 0.08) v.y -= (v.z - 0.08) ** 2 * 0.75; };
  const lean = [back, 0, 0];
  const seat = group([
    at(soft(0.48, 0.062, 0.46, 0.03, WOOLLY, { swell: [0, 0.012, 0], shape: waterfall, detail: 26 }), [0, 0.488, 0]),
    at(soft(0.46, 0.026, 0.44, 0.012, PLASTIC, { shape: waterfall, detail: 20 }), [0, 0.451, 0]),
    at(soft(0.44, 0.4, 0.05, 0.024, WOOLLY, { swell: [0, 0, 0.01], shape: around, detail: 26 }), [0, 0.81, -0.235], lean),
    at(soft(0.425, 0.385, 0.018, 0.008, PLASTIC, { shape: around, detail: 22 }), [0, 0.808, -0.264], lean),
    // Arm from under the seat to the back.
    cord([[0, 0.425, -0.05], [0, 0.42, -0.2], [0, 0.47, -0.3], [0, 0.62, -0.292], [0, 0.78, -0.283]], 0.015, BLACK),
    at(soft(0.16, 0.04, 0.2, 0.012, BLACK), [0, 0.42, -0.01]),
    rod([0.07, 0.42, 0.02], [0.235, 0.415, 0.04], 0.005, BLACK),
    cyl(0.0135, 0.0135, 0.16, CHROME, [0, 0.335, 0]),
    ...(arms ? [-1, 1].flatMap((s) => [
      cord([[s * 0.16, 0.43, -0.02], [s * 0.265, 0.435, -0.02], [s * 0.292, 0.5, -0.02], [s * 0.295, 0.6, -0.015], [s * 0.295, 0.68, -0.01]], 0.011, BLACK),
      at(soft(0.055, 0.024, 0.24, 0.011, PLASTIC), [s * 0.295, 0.69, 0.02]),
    ]) : []),
  ], [0, lift, 0], turn);
  const wheels = group([
    cyl(0.025, 0.027, 0.19, BLACK, [0, 0.2, 0]),
    cyl(0.036, 0.042, 0.05, ALU, [0, 0.105, 0], undefined, 32),
    ...Array.from({ length: 5 }, (_, i) => {
      const taper = (v) => { const t = (v.z + 0.14) / 0.28; v.x *= 1.15 - t * 0.5; v.y = v.y * (1.1 - t * 0.45) - t * 0.026; };
      return group([
        at(soft(0.042, 0.032, 0.28, 0.01, ALU, { shape: taper }), [0, 0.103, 0.165]),
        cyl(0.006, 0.006, 0.03, CHROME, [0, 0.066, 0.29]),
        group([
          ...[-1, 1].map((s) => cyl(0.027, 0.027, 0.017, PLASTIC, [s * 0.013, 0.027, 0], [0, 0, Math.PI / 2], 28)),
          ...[-1, 1].map((s) => cyl(0.012, 0.012, 0.0185, ALU_DARK, [s * 0.0135, 0.027, 0], [0, 0, Math.PI / 2], 20)),
          at(soft(0.02, 0.026, 0.04, 0.008, PLASTIC), [0, 0.046, -0.006]),
        ], [0, 0, 0.292], i * 1.9 + base * 5),
      ], [0, 0, 0], (i / 5) * Math.PI * 2);
    }),
  ], [0, 0, 0], base);
  return group([seat, wheels]);
}

// The name is drawn over the chairs but not over the tables, so chairs share no material with them.
const chairMaterials = new Map();
function ownMaterials(seat) {
  seat.traverse((node) => {
    if (!node.isMesh) return;
    if (!chairMaterials.has(node.material)) {
      const own = node.material.clone();
      own.userData.chair = true;
      chairMaterials.set(node.material, own);
    }
    node.material = chairMaterials.get(node.material);
  });
  return seat;
}

function backpack(cloth) {
  // Wider at the bottom, and sinking into itself a little.
  const sag = (v) => {
    const t = (v.y + 0.22) / 0.44;
    v.x *= 1.05 - t * 0.12;
    v.z = v.z * (1.12 - t * 0.3) - t * t * 0.022;
  };
  const arch = (w, top, bottom, z, tilt) => Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * (i / 12);
    const y = bottom + (top - bottom) * Math.sin(a) ** 0.55;
    return [-Math.cos(a) * w, y, z - (y - bottom) * tilt];
  });
  return group([
    at(soft(0.3, 0.44, 0.165, 0.062, cloth, { swell: [0.012, 0, 0.018], shape: sag, detail: 26 }), [0, 0.222, 0]),
    at(soft(0.235, 0.19, 0.055, 0.026, cloth, { swell: [0, 0, 0.012], detail: 20 }), [0, 0.132, 0.093], [-0.05, 0, 0]),
    // Zip around the main bag, and one on the pocket.
    cord(arch(0.128, 0.395, 0.18, 0.093, 0.16), 0.0035, WEBBING),
    cord([[-0.1, 0.198, 0.112], [0, 0.205, 0.12], [0.1, 0.198, 0.112]], 0.0032, WEBBING),
    at(soft(0.008, 0.026, 0.003, 0.0013, ALU_DARK), [0.122, 0.235, 0.096]),
    at(soft(0.008, 0.026, 0.003, 0.0013, ALU_DARK), [0.09, 0.186, 0.12]),
    // Base, handle, shoulder straps and side straps.
    at(soft(0.302, 0.05, 0.182, 0.024, WEBBING, { detail: 18 }), [0, 0.0255, 0.002]),
    cord([[-0.04, 0.425, -0.035], [-0.034, 0.462, -0.038], [0, 0.472, -0.04], [0.034, 0.462, -0.038], [0.04, 0.425, -0.035]], 0.0065, WEBBING),
    ...[-1, 1].flatMap((s) => [
      cord([[s * 0.06, 0.41, -0.07], [s * 0.085, 0.33, -0.112], [s * 0.1, 0.2, -0.118], [s * 0.12, 0.07, -0.085]], 0.013, WEBBING),
      at(soft(0.004, 0.018, 0.12, 0.0015, WEBBING), [s * 0.148, 0.3, 0.0]),
    ]),
  ]);
}

function monitor(w, h, screen, { x, y, z, ry = 0, floor }) {
  const drop = y - h / 2 - floor;
  return group([
    at(soft(w + 0.012, h + 0.018, 0.011, 0.0035, PLASTIC, { detail: 10 }), [0, -0.003, -0.0063]),
    at(soft(w * 0.62, h * 0.6, 0.032, 0.014, PLASTIC, { swell: [0, 0, 0.004] }), [0, -0.01, -0.024]),
    plane(w, h, screen, [0, 0, 0.0003]),
    at(soft(0.052, drop + h * 0.55, 0.014, 0.0065, ALU), [0, -h / 4 - drop / 2, -0.052]),
    at(slab(0.23, 0.17, 0.006, 0.012, ALU), [0, -h / 2 - drop, -0.045]),
  ], [x, y, z], ry);
}

function keyboard(base, keys, accent) {
  const cap = (w, material, x, z, tilt) => at(soft(w, 0.0085, 0.0178, 0.0028, material, {
    detail: 5,
    shape: (v) => { const t = v.y / 0.0085 + 0.5; v.x -= Math.sign(v.x) * t * 0.0016; v.z *= 1 - t * 0.14; },
  }), [x, 0.0212 + tilt, z]);
  const light = mat(keys, 0.62);
  const pop = mat(accent, 0.62);
  const parts = [slab(0.362, 0.132, 0.016, 0.01, mat(base, 0.4, 0.6), 0.002)];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 15; col += 1) {
      if (row === 4 && col > 3 && col < 10) continue;
      parts.push(cap(0.0205, row === 0 && col === 0 ? pop : light, -0.161 + col * 0.023, -0.046 + row * 0.023, (2 - row) * 0.0006));
    }
  }
  parts.push(cap(0.1355, light, -0.0115, 0.046, -0.0012));
  return group(parts);
}

const mouse = (color) => group([
  at(soft(0.06, 0.036, 0.108, 0.0178, mat(color, 0.45), {
    detail: 22,
    shape: (v) => { const t = v.z / 0.108 + 0.5; if (v.y > 0) v.y *= 1.12 - (t - 0.62) ** 2 * 1.5; v.x *= 1 - Math.sin(t * Math.PI) * 0.07; },
  }), [0, 0.0185, 0]),
  at(soft(0.007, 0.014, 0.019, 0.0034, PLASTIC), [0, 0.031, -0.028]),
]);

// The very wide monitor, bent around the person in front of it.
function curvedMonitor({ w, h, radius, x, y, z, floor }, screen) {
  const bend = (v) => {
    const a = v.x / radius;
    const r = radius - v.z;
    v.x = Math.sin(a) * r;
    v.z = radius - Math.cos(a) * r;
  };
  const sheet = new THREE.PlaneGeometry(w, h, 56, 1);
  const p = sheet.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i); bend(v); p.setXYZ(i, v.x, v.y, v.z); }
  const drop = y - h / 2 - floor;
  return group([
    at(soft(w + 0.012, h + 0.018, 0.013, 0.004, PLASTIC, { detail: 60, shape: (q) => { q.z -= 0.0072; bend(q); } }), [0, -0.003, 0]),
    at(soft(0.5, h * 0.62, 0.036, 0.015, PLASTIC, { detail: 24, shape: (q) => { q.z -= 0.026; bend(q); } }), [0, -0.01, 0]),
    new THREE.Mesh(sheet, screen),
    at(soft(0.06, drop + h * 0.55, 0.016, 0.007, ALU), [0, -h / 4 - drop / 2, -0.056]),
    at(slab(0.32, 0.2, 0.006, 0.014, ALU), [0, -h / 2 - drop, -0.02]),
  ], [x, y, z]);
}

const drawers = () => group([
  at(slab(0.4, 0.52, 0.5, 0.01, PAINT, 0.003), [0, 0.055, 0]),
  ...[0, 1, 2].flatMap((i) => [
    at(soft(0.392, 0.156, 0.014, 0.004, PAINT), [0, 0.143 + i * 0.162, 0.264]),
    at(soft(0.12, 0.007, 0.012, 0.003, ALU), [0, 0.194 + i * 0.162, 0.275]),
  ]),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => cyl(0.024, 0.024, 0.02, PLASTIC, [a * 0.16, 0.027, b * 0.2], [0, 0, Math.PI / 2], 24))),
]);

// `initials` is the see-through "JV" material from desk.js.
function laptop(initials) {
  return group([
    slab(0.312, 0.221, 0.0092, 0.012, ALU, 0.002),
    at(slab(0.306, 0.215, 0.0016, 0.01, PLASTIC, 0.0003), [0, 0.0088, 0]),
    at(slab(0.312, 0.221, 0.0052, 0.012, ALU, 0.0018), [0, 0.01, 0]),
    plane(0.12, 0.06, initials, [0, 0.0156, 0], [-Math.PI / 2, 0, 0]),
  ], [0, 0.0012, 0]);
}

// Closed and upright in a holder, with the initials towards the middle of the table.
function standingLaptop(initials) {
  const upright = group([laptop(initials)], [0, 0, 0], -Math.PI / 2);
  const turned = new THREE.Group().add(upright);
  turned.rotation.z = Math.PI / 2;
  turned.position.set(0.008, 0.124, 0);
  return group([
    turned,
    slab(0.09, 0.12, 0.012, 0.008, ALU_DARK),
    ...[-1, 1].map((s) => at(soft(0.008, 0.04, 0.09, 0.003, ALU_DARK), [s * 0.0145, 0.03, 0])),
  ]);
}

export function realParts({ T, width, depth, spec, mainX, main, second, curved, screens, initials }) {
  const { chair: seat, bag, mat: pad, keys, mouse: hand } = spec.lived;
  const leg = (sx, sz) => {
    const foot = new THREE.Vector3(sx * 0.82, 0.008, sz * 0.335);
    const top = new THREE.Vector3(sx * 0.74, T - 0.03, sz * 0.25);
    const m = cyl(0.0185, 0.0115, foot.distanceTo(top), BLACK, foot.clone().lerp(top, 0.5).toArray(), undefined, 28);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
    return [m, cyl(0.014, 0.015, 0.008, PLASTIC, [foot.x, 0.004, foot.z], undefined, 24), at(slab(0.1, 0.1, 0.005, 0.02, BLACK), [top.x, T - 0.033, top.z])];
  };
  return [
    at(slab(width, depth, 0.028, 0.014, OAK, 0.003), [0, T - 0.028, 0]),
    ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => leg(sx, sz))),
    at(soft(1.36, 0.045, 0.02, 0.003, BLACK), [0, T - 0.052, -0.22]),
    at(soft(0.7, 0.012, 0.1, 0.003, BLACK), [spec.side * 0.2, T - 0.1, -0.27]),
    group([slab(0.8, 0.31, 0.003, 0.008, MAT, 0.0008)], [mainX + 0.05 + pad[0], T, 0.2 + pad[1]], pad[2]),
    group([keyboard(...spec.keys)], [mainX + keys[0], T + 0.003, 0.2 + keys[1]], keys[2]),
    group([mouse(spec.keys[1])], [mainX + 0.29 + hand[0], T + 0.003, 0.2 + hand[1]], hand[2]),
    group([ownMaterials(chair(seat))], [seat.x, 0, seat.z]),
    ...(curved ? [curvedMonitor(curved, screens.main)] : [monitor(main.w, main.h, screens.main, main), monitor(second.w, second.h, screens.second, second)]),
    group([spec.bag ? at(backpack(BAGS[spec.bag.cloth]), [0, bag.lying ? 0.13 : 0, 0], [bag.lying ? -Math.PI / 2 : 0, 0, 0]) : drawers()], [bag.x, 0, bag.z], bag.ry),
    group([spec.laptop.standing ? standingLaptop(initials) : laptop(initials)], [spec.laptop.x, T, spec.laptop.z], spec.laptop.ry),
    // A shelf that lifts the monitors.
    ...(spec.riser ? [
      at(slab(1.4, 0.24, 0.018, 0.008, OAK, 0.002), [0.12, T + spec.riser - 0.018, -0.2]),
      ...[-0.55, 0.12, 0.79].map((x) => at(slab(0.018, 0.22, spec.riser - 0.018, 0.002, OAK, 0.001), [x, T, -0.2])),
    ] : []),
  ];
}
