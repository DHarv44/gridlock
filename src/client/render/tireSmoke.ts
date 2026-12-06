// Burnout smoke (render/skids.ts): soft puffs turned to face you, each shaded like a ball of
// cloud under the scene's sun and sky (render/scene.ts) so the smoke has body instead of reading as
// flat cards. A burnout starts as a thin wisp off the rear tires; the hotter they get (`heat` 0..1
// toward TYRES_BLOW_S) the faster and thicker it pours, each puff growing, rising and spreading as
// it ages and drifting off on the breeze, and a long one piles into a cloud that hangs around the car
// and slowly clears once it stops. One pool for every car: when it's busy, cars puff less and the
// oldest puffs go first.
import * as THREE from 'three';
import { groundAt } from '../../shared/world/terrain';

/** The most puffs alive at once, every car together. */
export const SMOKE_CAP = 700;

interface Puff {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number; grow: number; top: number;
  life: number; max: number;
  a: number; shade: number; seed: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** A tiling cloud-noise texture: a few octaves of smoothed random values (made once). */
let noiseTex: THREE.Texture | null = null;
function noiseTexture(): THREE.Texture {
  if (noiseTex) return noiseTex;
  const N = 128, out = new Float32Array(N * N);
  for (let o = 0, cells = 4, amp = 0.5; o < 4; o++, cells *= 2, amp *= 0.5) {
    const v = Array.from({ length: cells * cells }, () => Math.random());
    const at = (i: number, j: number) => v[((j + cells) % cells) * cells + ((i + cells) % cells)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells, fy = (y / N) * cells, i = Math.floor(fx), j = Math.floor(fy);
      const sx = fx - i, sy = fy - j, ux = sx * sx * (3 - 2 * sx), uy = sy * sy * (3 - 2 * sy);
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * ux, bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * ux;
      out[y * N + x] += (top + (bot - top) * uy) * amp;
    }
  }
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) data.fill(Math.round(Math.min(1, out[i] / 0.94) * 255), i * 4, i * 4 + 4);
  noiseTex = new THREE.DataTexture(data, N, N);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

const vertex = /* glsl */ `
  attribute vec4 aPuff; // shade, alpha, seed, spin
  uniform vec3 uSunDir;
  varying vec2 vP; varying vec4 vPuff; varying vec3 vRight; varying vec3 vUp; varying vec3 vToCam;
  void main() {
    vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float s = length(instanceMatrix[0].xyz);
    float r = aPuff.w;
    vec2 q = vec2(position.x * cos(r) - position.y * sin(r), position.x * sin(r) + position.y * cos(r));
    c.xy += vec2(position.x, position.y) * s;
    gl_Position = projectionMatrix * c;
    vP = q * 2.0; vPuff = aPuff;
    // The camera's axes in the world, to light each puff as a ball.
    vRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vToCam = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  }`;

const fragment = /* glsl */ `
  uniform sampler2D uNoise; uniform vec3 uSunDir, uSun, uSky, uGround;
  varying vec2 vP; varying vec4 vPuff; varying vec3 vRight; varying vec3 vUp; varying vec3 vToCam;
  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    vec2 nuv = vP * 0.35 + vPuff.z * vec2(7.13, 3.71);
    float n = texture2D(uNoise, nuv).r, n2 = texture2D(uNoise, nuv * 2.3 + 0.5).r;
    // (smoothstep's edges must rise: reversed, it's undefined, and some GPUs draw nothing.)
    float body = 1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.55);
    float a = body * (0.55 + 0.6 * n2) * vPuff.y;
    if (a < 0.004) discard;
    // A ball's normal under the quad, roughened by the noise.
    vec3 p = vec3(vP + (vec2(n, n2) - 0.5) * 0.6, sqrt(max(0.0, 1.0 - r * r)));
    vec3 nw = normalize(vRight * p.x + vUp * p.y + vToCam * p.z);
    float sun = max(0.0, dot(nw, uSunDir)) * 0.75 + 0.25 * (0.5 + 0.5 * dot(nw, uSunDir));
    vec3 sky = mix(uGround, uSky, 0.5 + 0.5 * nw.y);
    // The ball's rim and the noise's hollows a little in its own shadow: depth, not a flat card.
    vec3 light = sky * (0.65 + 0.35 * p.z) + uSun * sun * (0.4 + 0.8 * n);
    gl_FragColor = vec4(vPuff.x * light, min(1.0, a));
  }`;

export class TireSmoke {
  private list: Puff[] = [];
  private mesh: THREE.InstancedMesh;
  private puffAttr: THREE.InstancedBufferAttribute;
  private uniforms = {
    uNoise: { value: noiseTexture() },
    uSunDir: { value: new THREE.Vector3(0.3, 1, 0.2).normalize() },
    uSun: { value: new THREE.Color(0.9, 0.85, 0.8) },
    uSky: { value: new THREE.Color(0.55, 0.58, 0.62) },
    uGround: { value: new THREE.Color(0.25, 0.24, 0.22) },
  };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private sun: THREE.DirectionalLight | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  /** The breeze the smoke drifts on (m/s, on the map's x and y). */
  wind = { x: 0.7, y: 0.35 };

  constructor(private scene: THREE.Scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.puffAttr = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPuff', this.puffAttr);
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, SMOKE_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  /** How full the pool is (0..1): a burnout puffs less the busier it is. */
  get load(): number { return this.list.length / SMOKE_CAP; }

  /** One puff off a spinning tire at (x, y), `heat` 0..1 into the burnout; `dx, dy` the way the tire
   *  throws it (out behind the car). */
  puff(x: number, y: number, heat: number, dx: number, dy: number): void {
    if (this.list.length >= SMOKE_CAP) this.list.shift();
    const h = heat, throwK = rnd(0.6, 1.6) * (1 + h);
    const size = rnd(0.25, 0.45) * (1 + h * 1.5);
    this.list.push({
      x: x + rnd(-0.2, 0.2), y: y + rnd(-0.2, 0.2), z: groundAt(x, y) + 0.3,
      vx: dx * throwK + rnd(-0.7, 0.7) * (1 + h), vy: dy * throwK + rnd(-0.7, 0.7) * (1 + h), vz: rnd(0.35, 0.9),
      size, grow: rnd(0.5, 0.8) + h * 1.6, top: size + 1.2 + h * rnd(2.5, 3.8),
      life: 0, max: 1.3 + 9.5 * h ** 1.3 * rnd(0.75, 1.15),
      a: 0.2 + 0.3 * h, shade: rnd(0.8, 0.94) - h * 0.26, seed: Math.random(),
    });
  }

  /** A tire blowing at (x, y): a quick ring of dark rubber smoke thrown out low; `cooked` (a burnout's)
   *  a bigger, darker one that hangs a while. */
  burst(x: number, y: number, cooked: boolean): void {
    const n = cooked ? 14 : 8, z = groundAt(x, y) + 0.25;
    for (let i = 0; i < n; i++) {
      if (this.list.length >= SMOKE_CAP) this.list.shift();
      const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), v = rnd(2.5, 5), size = rnd(0.35, 0.6);
      this.list.push({
        x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(0.4, 1.4),
        size, grow: rnd(1.6, 2.4), top: size + (cooked ? rnd(1.6, 2.6) : rnd(0.8, 1.4)),
        life: 0, max: cooked ? rnd(3, 5) : rnd(1.2, 2),
        a: cooked ? 0.5 : 0.35, shade: rnd(0.4, 0.55), seed: Math.random(),
      });
    }
  }

  update(dt: number): void {
    this.light();
    const wx = this.wind.x, wy = this.wind.y;
    const drag = Math.exp(-1.6 * dt), ride = 1 - Math.exp(-0.5 * dt);
    let n = 0, alive = 0;
    for (const p of this.list) {
      p.life += dt;
      if (p.life >= p.max) continue;
      this.list[alive++] = p;
      // Thrown out, slowed by the air, then carried off on the breeze, still rising a little.
      p.vx = p.vx * drag + (wx - p.vx) * ride; p.vy = p.vy * drag + (wy - p.vy) * ride;
      p.vz = p.vz * drag + 0.12 * (1 - drag);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size = Math.min(p.top, p.size + p.grow * dt * (1 - 0.6 * p.size / p.top));
      const t = p.life / p.max;
      // In fast, out slow; and thinner as it spreads.
      const fade = Math.min(1, t / 0.08) * (1 - THREE.MathUtils.smoothstep(t, 0.45, 1));
      this.m.compose(this.p.set(p.x, p.z + p.size * 0.35, p.y), this.q, this.s.setScalar(p.size * 2));
      this.mesh.setMatrixAt(n, this.m);
      this.puffAttr.setXYZW(n, p.shade, p.a * fade * Math.sqrt(0.6 / (0.3 + p.size)), p.seed, p.seed * 6.28 + p.life * 0.15);
      n++;
    }
    this.list.length = alive;
    this.mesh.count = n;
    if (n) for (const attr of [this.mesh.instanceMatrix, this.puffAttr]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  /** The scene's sun and sky (render/scene.ts), so the smoke is lit like everything else. */
  private light(): void {
    if (!this.sun || !this.hemi) for (const o of this.scene.children) {
      if ((o as THREE.DirectionalLight).isDirectionalLight && !this.sun) this.sun = o as THREE.DirectionalLight;
      if ((o as THREE.HemisphereLight).isHemisphereLight && !this.hemi) this.hemi = o as THREE.HemisphereLight;
    }
    const u = this.uniforms;
    if (this.sun) {
      u.uSunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
      u.uSun.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.32);
    }
    if (this.hemi) {
      u.uSky.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * 0.62);
      u.uGround.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity * 0.62);
    }
  }
}
