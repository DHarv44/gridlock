// Ambient 3D-tumbling drifting spring cherry petals (Apr-May) and falling autumn leaves (Oct-Nov).
// Spawns right inside nearby tree canopies around the camera (O(1) spatial cell lookup), flutters
// and tumbles in 3D with live wind/storm speed, rests flat on the ground for a few seconds, and
// draws 0 instances (0 GPU cost) in summer and winter.
import * as THREE from 'three';
import type { City, Tree } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { leafSeason, windState } from './seasonLook';

const CAP = 260;
const CELL = 40;
const RANGE = 44;

interface Drop {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number;
  vrx: number; vry: number; vrz: number;
  w: number; h: number;
  phase: number; sway: number;
  land: number; landed: boolean;
  life: number; max: number;
  r: number; g: number; b: number;
}

const PETAL_COLORS = [
  [0.98, 0.80, 0.86], [0.99, 0.90, 0.93], [0.95, 0.64, 0.75], [0.98, 0.86, 0.89],
] as const;

const LEAF_COLORS = [
  [0.92, 0.62, 0.08], [0.88, 0.34, 0.06], [0.78, 0.14, 0.05], [0.95, 0.74, 0.12], [0.68, 0.28, 0.06],
] as const;

let leafTex: THREE.Texture | null = null;
function leafTexture(): THREE.Texture {
  if (leafTex) return leafTex;
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return (leafTex = t);
  }
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(54, 16, 56, 46, 32, 60);
  g.bezierCurveTo(8, 46, 10, 16, 32, 4);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (leafTex = tex);
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class SeasonalParticles {
  private readonly mesh: THREE.InstancedMesh;
  private readonly cells = new Map<number, Tree[]>();
  private readonly drops: Drop[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private carry = 0;

  constructor(scene: THREE.Scene, city: City) {
    for (const t of city.trees) {
      const k = Math.floor(t.y / CELL) * 4096 + Math.floor(t.x / CELL);
      let list = this.cells.get(k);
      if (!list) this.cells.set(k, (list = []));
      list.push(t);
    }
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshLambertMaterial({
      map: leafTexture(),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  update(dt: number, cx: number, cy: number): void {
    const full = leafSeason.value.x;
    const autumn = leafSeason.value.y;
    const blossom = leafSeason.value.w;
    const wind = windState.value.y;
    const wx = windState.value.z, wy = windState.value.w;

    const petalDrive = blossom > 0.14 && full > 0.2 ? blossom : 0;
    const leafDrive = autumn > 0.25 && full > 0.08 ? autumn * Math.min(1, full * 1.4) : 0;
    const active = Math.max(petalDrive, leafDrive);

    if (active > 0) {
      const near = this.nearbyTrees(cx, cy);
      if (near.length > 0) {
        // Scale spawn rate gently by local tree density and live wind/storm strength.
        const rate = active * Math.min(1, near.length / 8) * (petalDrive >= leafDrive ? 18 : 22) * (0.75 + wind * 2.1);
        this.carry += dt * rate;
        let spawns = Math.min(6, Math.floor(this.carry));
        this.carry -= spawns;
        while (spawns-- > 0) {
          const t = near[Math.floor(Math.random() * near.length)];
          const isPetal = petalDrive >= leafDrive;
          this.spawnFrom(t, isPetal, wind, wx, wy);
        }
      }
    }

    if (this.drops.length === 0) {
      this.mesh.count = 0;
      return;
    }

    let alive = 0;
    const nowT = windState.value.x;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.life += dt;
      if (d.life >= d.max) continue;
      if (!d.landed) {
        const flutter = Math.sin(nowT * 3.2 + d.phase) * d.sway;
        d.x += (d.vx + wx * wind * 2.6 + flutter) * dt;
        d.y += (d.vy + wy * wind * 2.6 + Math.cos(nowT * 2.7 + d.phase) * d.sway * 0.7) * dt;
        d.z += d.vz * dt;
        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        d.rz += d.vrz * dt;
        if (d.z <= d.land) {
          d.z = d.land;
          d.landed = true;
          d.rx = -Math.PI / 2;
          d.rz = 0;
          d.max = Math.min(d.max, d.life + rnd(2.2, 4.2));
        }
      }
      const fade = d.life > d.max - 0.8 ? Math.max(0.01, (d.max - d.life) / 0.8) : 1;
      this.e.set(d.rx, d.ry, d.rz);
      this.q.setFromEuler(this.e);
      this.p.set(d.x, d.z, d.y);
      this.s.set(d.w * fade, d.h * fade, 1);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(alive, this.m);
      this.c.setRGB(d.r, d.g, d.b, THREE.SRGBColorSpace);
      this.mesh.setColorAt(alive, this.c);
      this.drops[alive++] = d;
    }
    this.drops.length = alive;
    this.mesh.count = alive;
    if (alive > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  private nearbyTrees(cx: number, cy: number): Tree[] {
    const out: Tree[] = [];
    const ix0 = Math.floor((cx - RANGE) / CELL), ix1 = Math.floor((cx + RANGE) / CELL);
    const iy0 = Math.floor((cy - RANGE) / CELL), iy1 = Math.floor((cy + RANGE) / CELL);
    const r2 = RANGE * RANGE;
    for (let iy = iy0; iy <= iy1; iy++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const list = this.cells.get(iy * 4096 + ix);
        if (!list) continue;
        for (const t of list) {
          const dx = t.x - cx, dy = t.y - cy;
          if (dx * dx + dy * dy <= r2) out.push(t);
        }
      }
    }
    return out;
  }

  private spawnFrom(t: Tree, isPetal: boolean, wind: number, wx: number, wy: number): void {
    if (this.drops.length >= CAP) this.drops.shift();
    const ang = Math.random() * Math.PI * 2;
    const rad = t.r * rnd(0.25, 1.05);
    const x = t.x + Math.cos(ang) * rad;
    const y = t.y + Math.sin(ang) * rad;
    const g = groundAt(x, y);
    const pal = isPetal ? PETAL_COLORS : LEAF_COLORS;
    const [r, gr, b] = pal[Math.floor(Math.random() * pal.length)];
    const w = isPetal ? rnd(0.11, 0.18) : rnd(0.16, 0.26);
    this.drops.push({
      x, y, z: g + t.r * rnd(1.55, 2.75),
      vx: wx * (0.4 + wind * 1.8) + rnd(-0.4, 0.4),
      vy: wy * (0.4 + wind * 1.8) + rnd(-0.4, 0.4),
      vz: isPetal ? -rnd(0.55, 0.95) : -rnd(0.85, 1.45),
      rx: rnd(0, 6.28), ry: rnd(0, 6.28), rz: rnd(0, 6.28),
      vrx: rnd(-3.2, 3.2), vry: rnd(-2.6, 2.6), vrz: rnd(-3.2, 3.2),
      w, h: w * (isPetal ? 1.25 : 1.55),
      phase: rnd(0, 6.28), sway: isPetal ? rnd(0.5, 1.0) : rnd(0.4, 0.9),
      land: g + 0.04, landed: false,
      life: 0, max: rnd(7, 11),
      r, g: gr, b,
    });
  }
}
