// The sky you see at eye level (eyeLevel.ts): from the fog's color at the horizon up to a deeper
// zenith, grayer under cloud, near black at night with the stars (starMap.ts) when it's clear and
// the city's sodium glow on the haze low over the rooftops (stronger under cloud). From above the
// camera only ever sees the ground, so the dome is drawn at eye level only.
import * as THREE from 'three';
import { atEyeLevel } from './eyeLevel';
import { StarMap } from './starMap';

/** Inside the camera's far plane (scene.ts: 900 m). */
const R = 820;

/** Where the stars are seen from: how far through the year (shared/calendar.ts; the stage's daylight
 *  follows it too: scene.ts), and the faintest magnitude its lights let through (starMap.ts starLimit). */
export interface StarSight { yearT: number; limit: number }

export class SkyDome {
  private uniforms = {
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uGlow: { value: 0 },
  };
  private mesh: THREE.Mesh;
  private stars: StarMap;
  private zenithDay = new THREE.Color('#3f74c4');
  private zenithGrey = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform vec3 uHorizon; uniform vec3 uZenith; uniform float uGlow; varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float t = pow(clamp(d.y, 0.0, 1.0), 0.55);
          vec3 c = mix(uHorizon, uZenith, t);
          // The city's own light on the haze at night: sodium orange low down, fading up the sky.
          c += vec3(0.08, 0.044, 0.019) * uGlow * (exp(-max(d.y, 0.0) * 11.0) * 0.9 + exp(-max(d.y, 0.0) * 4.0) * 0.08);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.stars = new StarMap(scene);
  }

  /** After the weather's set the fog: `horizon` its color, `night` 0..1, `grey` cloud/fog 0..1, the
   *  game's `hour`, where the stars are seen from (`sight`), and the renderer's pixel ratio. */
  update(camera: THREE.Camera, horizon: THREE.Color, night: number, grey: number, hour: number, sight: StarSight, px: number): void {
    this.mesh.visible = atEyeLevel();
    // Stars come out only once the dusk's gone (and go before the dawn shows), and any cloud, fog or
    // haze soon hides them.
    const dark = THREE.MathUtils.smoothstep(night, 0.6, 1), clear = 1 - THREE.MathUtils.smoothstep(grey, 0, 0.3);
    this.stars.update(camera, this.mesh.visible ? dark * dark * clear : 0, sight.yearT, hour, sight.limit, px);
    if (!this.mesh.visible) return;
    this.mesh.position.copy(camera.position);
    const u = this.uniforms;
    u.uHorizon.value.copy(horizon);
    // Clear day: a deeper blue overhead; cloud: a little darker than the horizon; night: darker still.
    this.zenithGrey.copy(horizon).multiplyScalar(0.82);
    u.uZenith.value.copy(this.zenithDay).lerp(this.zenithGrey, Math.max(grey, night));
    if (night > 0) u.uZenith.value.multiplyScalar(1 - 0.6 * night);
    // Under cloud the glow is stronger (the cloud base takes the light).
    u.uGlow.value = night * (0.55 + 0.45 * grey);
  }
}
