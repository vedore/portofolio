// The way to /bio: a glass globe with a strand of DNA inside, on a small base.
// Its origin is the middle of its foot; `centre` is the middle of the glass.
import * as THREE from 'three';
import { ball, canvasTexture, cyl, group, mat, plane, rod } from './kit.js';

export const GLOBE = { radius: 0.095, centre: 0.143 };

const STEEL = mat('#aab2b3', 0.3, 0.85);
const BASE = mat('#eceeec', 0.45, 0.1);
const STRANDS = [mat('#065f46', 0.35, 0.05), mat('#d8a24a', 0.35, 0.05)];
const RUNG = mat('#f1f4ea', 0.5);

// Glass is clear face on and shows more at its curved edge.
const glass = new THREE.MeshStandardMaterial({ color: '#9dbab8', roughness: 0.06, metalness: 0, transparent: true, depthWrite: false });
glass.userData.clear = true;
glass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    diffuseColor.a = mix(0.1, 0.8, rim * rim * rim);
    #include <opaque_fragment>`);
};

const sign = new THREE.MeshBasicMaterial({
  toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  map: canvasTexture(320, 128, (ctx, w, h) => {
    ctx.fillStyle = '#065f46';
    ctx.font = '600 92px Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('/bio', w / 2, h / 2);
  }),
});

function dna() {
  const [height, radius, turns, steps] = [0.128, 0.03, 1.35, 11];
  const at = (t, side) => new THREE.Vector3(Math.cos(t * turns * Math.PI * 2 + side * Math.PI) * radius, (t - 0.5) * height, Math.sin(t * turns * Math.PI * 2 + side * Math.PI) * radius);
  const strands = STRANDS.map((material, side) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => at(i / 27, side)));
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.0048, 10), material);
  });
  const rungs = Array.from({ length: steps }, (_, i) => rod(at((i + 0.5) / steps, 0).toArray(), at((i + 0.5) / steps, 1).toArray(), 0.0022, RUNG));
  const ends = [0, 1].flatMap((t) => STRANDS.map((material, side) => ball(0.0048, material, at(t, side).toArray())));
  const strand = group([...strands, ...rungs, ...ends], [0, GLOBE.centre, 0]);
  strand.rotation.z = 0.22;
  return strand;
}

export function buildGlobe() {
  const shell = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.radius, 64, 40), glass);
  shell.position.y = GLOBE.centre;
  return group([
    cyl(0.062, 0.066, 0.04, BASE, [0, 0.02, 0], undefined, 64),
    cyl(0.046, 0.058, 0.014, STEEL, [0, 0.047, 0], undefined, 64),
    // The sign is flat, so it stands just in front of the round base.
    plane(0.07, 0.028, sign, [0, 0.0205, 0.0665]),
    dna(),
    shell,
  ]);
}
