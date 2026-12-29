// Small helpers for building simple shapes in code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function random(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const materials = new Map();
export function mat(color, roughness = 0.7, metalness = 0, extra) {
  const key = `${color}|${roughness}|${metalness}|${JSON.stringify(extra ?? '')}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  return materials.get(key);
}

export function glow(color) {
  const key = `glow|${color}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  return materials.get(key);
}

function mesh(geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}
export const box = (w, h, d, m, p, r) => mesh(new THREE.BoxGeometry(w, h, d), m, p, r);
export const rbox = (w, h, d, radius, m, p, r) =>
  mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)), m, p, r);
export const cyl = (top, bottom, h, m, p, r, sides = 24) => mesh(new THREE.CylinderGeometry(top, bottom, h, sides), m, p, r);
export const ball = (radius, m, p) => mesh(new THREE.SphereGeometry(radius, 18, 12), m, p);
export const torus = (radius, tube, m, p, r, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(radius, tube, 10, 28, arc), m, p, r);
export const lathe = (points, m, p) => mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 24), m, p);
export const plane = (w, h, m, p, r) => mesh(new THREE.PlaneGeometry(w, h), m, p, r);

export function rod(from, to, radius, m) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const r = cyl(radius, radius, a.distanceTo(b), m, a.clone().lerp(b, 0.5).toArray(), undefined, 10);
  r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return r;
}

export function group(children, [x, y, z] = [0, 0, 0], ry = 0) {
  const g = new THREE.Group();
  g.add(...children);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  return g;
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Joins everything that shares a material, so hundreds of parts become a few draw calls.
// Returns the parts' oriented boxes too, for checking that the camera never enters one.
export function bake(root) {
  root.updateMatrixWorld(true);
  const byMaterial = new Map();
  const solids = [];
  root.traverse((node) => {
    if (!node.isMesh) return;
    if (!node.userData.decal) {
      node.geometry.computeBoundingBox();
      solids.push({ box: node.geometry.boundingBox.clone(), inverse: node.matrixWorld.clone().invert(), name: node.name || node.parent?.name || node.geometry.type });
    }
    const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    }
    geometry.applyMatrix4(node.matrixWorld);
    const entry = byMaterial.get(node.material) ?? { geometries: [], decal: node.userData.decal };
    entry.geometries.push(geometry);
    byMaterial.set(node.material, entry);
  });
  const baked = new THREE.Group();
  for (const [material, { geometries, decal }] of byMaterial) {
    const joined = new THREE.Mesh(mergeGeometries(geometries), material);
    joined.castShadow = joined.receiveShadow = !decal && !material.isMeshBasicMaterial && !material.userData.clear;
    if (material.userData.clear) joined.renderOrder = 3;
    if (decal) joined.renderOrder = 2;
    baked.add(joined);
    geometries.forEach((g) => g.dispose());
  }
  return { baked, solids };
}
