// The sky you see at eye level (eyeLevel.ts): from the fog's color at the horizon up to a deeper
// zenith, grayer under cloud, near black at night with stars when it's clear and the city's sodium
// glow on the haze low over the rooftops (stronger under cloud). From above the camera
// only ever sees the ground, so the dome is drawn at eye level only.
import * as THREE from 'three';
import { atEyeLevel } from './eyeLevel';

/** Inside the camera's far plane (scene.ts: 900 m). */
const R = 820;
/** The sky's split into cells this many across (a cell's about 0.3°, a few pixels); one in
 *  1/(1 - STAR_ODDS) holds a star, a point STAR_R of a cell in radius (or about a pixel, if that's
 *  more, and dimmer to match). */
const STAR_CELLS = 200, STAR_ODDS = 0.9956, STAR_R = 0.25;
/** How bright the brightest star is (most are far fainter: skyDome's shader). */
const STAR_PEAK = 0.55;

export class SkyDome {
  private uniforms = {
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uStars: { value: 0 },
    uGlow: { value: 0 },
  };
  private mesh: THREE.Mesh;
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
      defines: { STAR_CELLS: STAR_CELLS.toFixed(1), STAR_ODDS: STAR_ODDS.toFixed(5), STAR_R: STAR_R.toFixed(2) },
      fragmentShader: `uniform vec3 uHorizon; uniform vec3 uZenith; uniform float uStars; uniform float uGlow; varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float t = pow(clamp(d.y, 0.0, 1.0), 0.55);
          vec3 c = mix(uHorizon, uZenith, t);
          // The city's own light on the haze at night: sodium orange low down, fading up the sky.
          c += vec3(0.08, 0.044, 0.019) * uGlow * (exp(-max(d.y, 0.0) * 11.0) * 0.9 + exp(-max(d.y, 0.0) * 4.0) * 0.08);
          // Stars: a few in each patch of sky, each a soft point at least a pixel across (so it doesn't
          // flicker as you look around), most of them faint and only the odd one bright. They thin
          // out down into the haze and the city's glow over the rooftops.
          if (uStars > 0.0 && d.y > 0.08) {
            vec3 g = d * STAR_CELLS, cell = floor(g);
            if (hash(cell) > STAR_ODDS) {
              vec3 at = normalize(cell + 0.5) * STAR_CELLS - cell; // the star, on the sky, in its cell
              float px = length(dFdx(g)), r = clamp(px * 0.75, STAR_R, 0.45);
              // Only a star whose point sits clear of its cell's walls (or it'd show cut in half).
              if (min(min(at.x, at.y), at.z) > r && max(max(at.x, at.y), at.z) < 1.0 - r) {
                float lit = 1.0 - smoothstep(0.0, r, length(g - cell - at));
                float b = 0.18 + 0.82 * pow(hash(cell + 7.0), 6.0);
                float low = smoothstep(0.08, 0.45, d.y);
                c += vec3(lit * b * low * uStars * min(1.0, (STAR_R * STAR_R) / (r * r)));
              }
            }
          }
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
  }

  /** After the weather's set the fog: `horizon` its color, `night` 0..1, `grey` cloud/fog 0..1. */
  update(camera: THREE.Camera, horizon: THREE.Color, night: number, grey: number): void {
    this.mesh.visible = atEyeLevel();
    if (!this.mesh.visible) return;
    this.mesh.position.copy(camera.position);
    const u = this.uniforms;
    u.uHorizon.value.copy(horizon);
    // Clear day: a deeper blue overhead; cloud: a little darker than the horizon; night: darker still.
    this.zenithGrey.copy(horizon).multiplyScalar(0.82);
    u.uZenith.value.copy(this.zenithDay).lerp(this.zenithGrey, Math.max(grey, night));
    if (night > 0) u.uZenith.value.multiplyScalar(1 - 0.6 * night);
    // Stars come out only once the dusk's gone (and go before the dawn shows), and any cloud, fog or
    // haze soon hides them. Under cloud the glow is stronger (the cloud base takes the light).
    const dark = THREE.MathUtils.smoothstep(night, 0.6, 1), clear = 1 - THREE.MathUtils.smoothstep(grey, 0, 0.3);
    u.uStars.value = dark * dark * clear * STAR_PEAK;
    u.uGlow.value = night * (0.55 + 0.45 * grey);
  }
}
