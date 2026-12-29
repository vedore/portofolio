// Small helpers for building simple shapes in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const materials = new Map();
export function mat(color, roughness = 0.7, metalness = 0, extra) {
  const key = `${color}|${roughness}|${metalness}|${JSON.stringify(extra ?? '')}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  return materials.get(key);
}

function mesh(geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}
export const cyl = (top, bottom, h, m, p, r, sides = 24) => mesh(new THREE.CylinderGeometry(top, bottom, h, sides), m, p, r);
export const ball = (radius, m, p) => mesh(new THREE.SphereGeometry(radius, 18, 12), m, p);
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
export function bake(root) {
  root.updateMatrixWorld(true);
  const byMaterial = new Map();
  root.traverse((node) => {
    if (!node.isMesh) return;
    const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    }
    geometry.applyMatrix4(node.matrixWorld);
    const entry = byMaterial.get(node.material) ?? [];
    entry.push(geometry);
    byMaterial.set(node.material, entry);
  });
  const baked = new THREE.Group();
  for (const [material, geometries] of byMaterial) {
    const joined = new THREE.Mesh(mergeGeometries(geometries), material);
    joined.castShadow = joined.receiveShadow = !material.isMeshBasicMaterial && !material.userData.clear;
    if (material.userData.clear) joined.renderOrder = 3;
    baked.add(joined);
    geometries.forEach((g) => g.dispose());
  }
  return baked;
}
