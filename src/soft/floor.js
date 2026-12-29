// Soft shadows on an invisible floor, or on a tabletop. Light comes from the whole sky, so shadows are dark where
// things touch the ground and fade out around them. Worked out once, from many shadow maps.
import * as THREE from 'three';


export function softFloor(renderer, objects, { w = 14, d = 14, x = 0, y = 0, z = 0, reach = 6, rays = 128, fade = true, dark = 0.78, color = [0.1, 0.13, 0.14] } = {}) {
  const target = new THREE.WebGLRenderTarget(1024, Math.round((1024 * d) / w), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const work = new THREE.Scene();
  // Both sides cast here, or light leaks in under things that stand flat on the floor.
  const sides = new Map();
  objects.traverse(({ material }) => { if (material) sides.set(material, material.shadowSide); });
  sides.forEach((_, material) => { material.shadowSide = THREE.DoubleSide; });
  work.add(objects);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShadowMaterial({
    color: '#000', opacity: 1 / rays, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.set(x, y, z);
  catcher.receiveShadow = true;
  const light = new THREE.DirectionalLight('#fff', 1);
  light.castShadow = true;
  light.target.position.set(x, y, z);
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 30 });
  light.shadow.bias = -0.0005;
  light.shadow.radius = 6;
  work.add(catcher, light, light.target);

  // A camera just above the floor, looking down, sees the floor and nothing else.
  const above = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 0, 0.0007);
  above.position.set(x, y + 0.0005, z);
  above.rotation.x = -Math.PI / 2;

  const before = {
    target: renderer.getRenderTarget(), clear: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
    enabled: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate,
  };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = true;
  renderer.autoClear = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor('#000', 0);
  renderer.clear();
  for (let i = 0; i < rays; i += 1) {
    // Evenly spread over the sky, more from above than from the sides.
    const up = Math.sqrt(1 - ((i + 0.5) / rays) * 0.94);
    const out = Math.sqrt(1 - up * up);
    const turn = i * 2.39996;
    light.position.set(Math.cos(turn) * out, up, Math.sin(turn) * out).multiplyScalar(14).add(light.target.position);
    renderer.render(work, above);
  }
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  renderer.autoClear = before.clear;
  renderer.shadowMap.enabled = before.enabled;
  renderer.shadowMap.autoUpdate = before.auto;
  light.dispose();
  catcher.material.dispose();
  sides.forEach((side, material) => { material.shadowSide = side; });
  work.remove(objects);

  const floor = new THREE.Mesh(catcher.geometry, new THREE.ShaderMaterial({
    uniforms: { shade: { value: target.texture }, fade: { value: Number(fade) }, dark: { value: dark }, color: { value: new THREE.Vector3(...color) } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D shade; uniform float fade, dark; uniform vec3 color; varying vec2 at;
      void main() {
        float edge = 1.0 - fade * smoothstep(0.36, 0.5, length(at - 0.5));
        gl_FragColor = vec4(color, texture2D(shade, at).a * dark * edge);
      }`,
    transparent: true, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, y, z);
  floor.renderOrder = 1;
  return floor;
}
