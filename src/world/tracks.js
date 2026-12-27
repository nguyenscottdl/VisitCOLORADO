// What your boots leave: a few prints of snow on a floor that melt to wet and dry away, or prints pressed into snow that stay
import { SOLE, soleCanvas } from './sole.js';

// how many lie at once, and the seconds until one is water and until it has dried
export const TRACKS = { most: 16, melt: 38, dry: 95 };

// coat(material, tag): gives it the light and air of the scene it lies in; pressed: they are hollows in snow, most of them at once
export function createTracks(THREE, { coat, pressed = false, most = TRACKS.most }) {
  const geometry = new THREE.PlaneGeometry(SOLE.wide * 1.16, SOLE.long * 1.12).rotateX(-Math.PI / 2);
  const own = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  geometry.setAttribute('aTrack', own);
  const map = new THREE.CanvasTexture(soleCanvas());
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTrack;\nvarying vec4 vTrack;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv.x = vMapUv.x * 0.5 + aTrack.x;\n  vTrack = aTrack;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTrack;').replace(
      '#include <map_fragment>',
      pressed ? `float tkSole = texture2D(map, vMapUv).r;
  // shade in the hollow, the lugs' snow a little lighter, a lit rim on its far side
  float tkIn = smoothstep(0.02, 0.2, tkSole);
  float tkRim = clamp(smoothstep(0.02, 0.2, texture2D(map, vMapUv + vec2(0.006, 0.022)).r) - tkIn, 0.0, 1.0);
  diffuseColor = vec4(mix(mix(vec3(0.2, 0.21, 0.25), vec3(0.42, 0.43, 0.48), smoothstep(0.35, 0.8, tkSole)), vec3(0.95), tkRim), 0.72 * vTrack.z * max(tkIn, 0.7 * tkRim));` : `float tkSole = texture2D(map, vMapUv).r;
  vec2 tkP = floor(vMapUv * vec2(46.0, 52.0) + vTrack.w * 71.0);
  float tkN = fract(sin(dot(tkP, vec2(12.99, 78.23))) * 43758.55) * 0.6 + 0.4 * fract(sin(dot(floor(tkP / 5.0), vec2(39.3, 11.1))) * 24634.6);
  // what is still snow, clinging longest where the lugs packed it, and the water round it
  float tkSnow = step(tkN, vTrack.z * (1.0 - vTrack.y) * (0.35 + 0.75 * tkSole)) * step(0.1, tkSole);
  float tkWet = smoothstep(0.05, 0.6, tkSole) * smoothstep(0.0, 0.25, vTrack.y) * (1.0 - smoothstep(1.0, 2.0, vTrack.y));
  diffuseColor = vec4(mix(vec3(0.015, 0.02, 0.022), vec3(0.72, 0.8, 0.84), tkSnow), max(0.94 * tkSnow, 0.5 * tkWet * vTrack.z));`,
    );
  };
  const mesh = new THREE.InstancedMesh(geometry, coat(material, pressed ? 'prints' : 'tracks'), most);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.visible = false;
  const [put, one] = [new THREE.Object3D(), new Array(most).fill(null)];
  const dry = pressed ? Infinity : TRACKS.dry;
  let made = 0;
  let now = 0;
  return {
    mesh,
    get count() {
      return one.filter((q) => q !== null && now - q < dry).length;
    },
    // lays one at a footfall { x, y, z, yaw, side }, thick 0..1 with snow
    add({ x, y = 0, z, yaw, side }, thick) {
      const i = made++ % most;
      put.position.set(x, y + 0.006, z);
      put.rotation.set(0, yaw, 0);
      put.updateMatrix();
      mesh.setMatrixAt(i, put.matrix);
      mesh.instanceMatrix.needsUpdate = true;
      one[i] = now;
      own.setXYZW(i, side < 0 ? 0 : 0.5, 0, thick, (made * 0.618) % 1);
      own.needsUpdate = true;
      mesh.count = Math.min(made, most);
      mesh.visible = true;
    },
    // melts them to the moment, seconds
    at(s) {
      now = s;
      if (!mesh.visible || pressed) return;
      for (let i = 0; i < mesh.count; i++) {
        const age = s - one[i];
        own.setY(i, age < TRACKS.melt ? age / TRACKS.melt : Math.min(2, 1 + (age - TRACKS.melt) / (TRACKS.dry - TRACKS.melt)));
      }
      own.needsUpdate = true;
      mesh.visible = this.count > 0;
    },
    dispose() {
      for (const x of [geometry, map, material, mesh]) x.dispose();
    },
  };
}
