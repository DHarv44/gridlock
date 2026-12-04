// Traffic-light heads, drawn live (packs streetProps `head`): a three-section head over each lane
// coming up to the junction, hung under the mast arm, and one on a bracket on the side of the post,
// all facing that traffic. The lenses face the driver (first person, chase view); the lit section's
// visor carries its color on its top, so the overhead camera reads the light too. A knocked-over
// post's heads go with it (the post and arm fall: render/breakables.ts).
import * as THREE from 'three';
import { STREET_PROPS } from '../../shared/packs';
import type { SignalHeadSpec } from '../../shared/packs/types';
import { signalPosts } from '../../shared/world/breakables';
import type { City, RoadNode } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { lightState } from '../../shared/world/traffic';
import { byTile } from './instancing';


/** One head: its middle (x, y on the map, z up), the way its lenses face (unit fx, fy), the ground
 *  its post stands on (`g`: on the raised sidewalk). */
interface Head { x: number; y: number; z: number; fx: number; fy: number; g: number }
export interface Signal { node: RoadNode; axis: 'h' | 'v'; heads: Head[]; down?: boolean; x: number; y: number }
type Part = 'housing' | 'plate' | 'border' | 'steel' | 'visor' | 'cap' | 'lens';
/** Each part's instances to a head. */
const PER: Record<Part, number> = { housing: 1, plate: 2, border: 1, steel: 2, visor: 3, cap: 3, lens: 3 };
const PARTS = Object.keys(PER) as Part[];
/** A lit lens, for its glow; the part of the map on screen. */
export interface SignalGlow { x: number; y: number; z: number; state: number }
export type View = { x0: number; y0: number; x1: number; y1: number };

/** The heads of the signals whose posts stand in one map tile. The heads are laid out tile by tile,
 *  so a tile is a run of instances in each part's mesh: the city's heads still draw in one call a
 *  part, and a far tile's run is emptied while its posts aren't drawn (render/breakables.ts `follow`). */
class Tile {
  private on = true;
  constructor(readonly x: number, readonly y: number, readonly ks: number[], private redraw: (k: number) => void) {}
  get visible(): boolean { return this.on; }
  set visible(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    for (const k of this.ks) this.redraw(k);
  }
}

/** A section's height for its lens; how far the visors stand out; the side head out from the
 *  post (m). */
const SEC = 1.27, VISOR = 0.24, POST = 0.56;

export class SignalHeads {
  readonly signals: Signal[] = [];
  /** The heads by their posts' map tile, for drawing only the tiles near you. */
  readonly tiles: Tile[] = [];
  private spec: SignalHeadSpec | undefined;
  private parts = {} as Record<Part, THREE.InstancedMesh>;
  /** Each part's instance matrices as placed, to put back a run that was emptied. */
  private placed = {} as Record<Part, Float32Array>;
  private lit: THREE.Color[] = []; private dark: THREE.Color[] = []; private capOff = new THREE.Color();
  private shown: number[] = [];
  /** Each signal's first head (its heads run on from there) and its tile. */
  private first: number[] = [];
  private tileOf: Tile[] = [];

  constructor(scene: THREE.Scene, city: City) {
    const prop = STREET_PROPS.find((p) => p.along === 'signal' && p.head);
    this.spec = prop?.head;
    if (!prop || !this.spec) return;
    const armY = prop.parts.find((p) => p.span === 'arm')?.y ?? 6;
    const L = this.spec.lens, H = 3 * L * SEC;
    for (const s of signalPosts(city)) {
      const fx = -s.ry, fy = s.rx, ox = -s.rx, oy = -s.ry, g = groundAt(s.x, s.y);
      // Over each lane, its top just under the arm; then on the post's road side, a step ahead of it.
      const heads: Head[] = s.lanes.map((d) => ({ x: s.x + ox * d, y: s.y + oy * d, z: g + armY - 0.15 - H / 2, fx, fy, g }));
      heads.push({ x: s.x + ox * POST + fx * 0.2, y: s.y + oy * POST + fy * 0.2, z: g + this.spec.poleY, fx, fy, g });
      this.signals.push({ node: s.node, axis: s.axis, heads, x: s.x, y: s.y });
    }
    if (!this.signals.length) return;
    let n = 0;
    for (const ks of byTile(this.signals.map((_, k) => k), (k) => [this.signals[k].x, this.signals[k].y]).values()) {
      const tile = new Tile(this.signals[ks[0]].x, this.signals[ks[0]].y, ks, (k) => this.write(k));
      for (const k of ks) { this.first[k] = n; n += this.signals[k].heads.length; this.tileOf[k] = tile; }
      this.tiles.push(tile);
    }
    this.build(scene, n, L, H, armY);
  }

  private build(scene: THREE.Scene, n: number, L: number, H: number, armY: number): void {
    const sp = this.spec!;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const flat = (c: string) => new THREE.MeshLambertMaterial({ color: c });
    const glowing = () => new THREE.MeshBasicMaterial({ toneMapped: false });
    const r = L / 2 + 0.025, D = L * 0.85;
    // The visor: a cap over the top and down the sides, open underneath; its top strip, a hair
    // outside it, carries the lit color up to the overhead camera.
    const shell = (rad: number, arc: number) => new THREE.CylinderGeometry(rad, rad, VISOR, 14, 1, true, Math.PI - arc / 2, arc)
      .rotateX(Math.PI / 2).translate(0, 0, D / 2 + VISOR / 2);
    const look: Record<Part, [THREE.BufferGeometry, THREE.Material, boolean]> = {
      housing: [box, flat(sp.housing), true], plate: [box, flat(sp.backplate), true], border: [box, flat(sp.border), false],
      steel: [box, flat('#3b3f44'), true],
      visor: [shell(r, (4 * Math.PI) / 3), new THREE.MeshLambertMaterial({ color: sp.housing, side: THREE.DoubleSide }), false],
      cap: [shell(r + 0.006, (5 * Math.PI) / 9), glowing(), false], lens: [new THREE.CircleGeometry(L / 2, 20), glowing(), false],
    };
    for (const p of PARTS) {
      const m = new THREE.InstancedMesh(look[p][0], look[p][1], PER[p] * n);
      m.castShadow = look[p][2];
      this.parts[p] = m; scene.add(m);
    }
    this.lit = sp.lit.map((c) => new THREE.Color(c));
    this.dark = sp.dark.map((c) => new THREE.Color(c));
    this.capOff.set(sp.housing);
    const W = L * 1.4, PW = W + 0.28, PH = H + 0.28, B = 0.07;
    const base = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3(), sc = new THREE.Vector3();
    const put = (target: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
      target.setMatrixAt(i, m.compose(v.set(x, y, z), q.identity(), sc.set(sx, sy, sz)).premultiply(base));
    const P = this.parts;
    this.signals.forEach((s, k) => s.heads.forEach((hd, j) => {
      const h = this.first[k] + j;
      const yaw = Math.atan2(hd.fx, hd.fy);
      base.compose(v.set(hd.x, hd.z, hd.y), q.setFromAxisAngle(up, yaw), sc.set(1, 1, 1));
      put(P.housing, h, 0, 0, 0, W, H, D);
      // Backplate: black behind, the reflective border, black again inside it.
      put(P.plate, 2 * h, 0, 0, -D / 2 - 0.022, PW, PH, 0.02);
      put(P.border, h, 0, 0, -D / 2 - 0.008, PW - 0.004, PH - 0.004, 0.01);
      put(P.plate, 2 * h + 1, 0, 0, -D / 2 - 0.002, PW - 2 * B, PH - 2 * B, 0.01);
      if (j < s.heads.length - 1) {
        // Hung from the arm: a stem up from the housing and a clamp round the arm.
        const arm = hd.g + armY - hd.z, top = arm - 0.05;
        put(P.steel, 2 * h, 0, (H / 2 + top) / 2, 0, 0.09, top - H / 2, 0.09);
        put(P.steel, 2 * h + 1, 0, arm + 0.085, 0, 0.13, 0.27, 0.25);
      } else {
        // On the side of the post: two arms from behind the backplate back to the pole.
        const side = this.postSide(hd, k);
        for (const [i, yy] of [[0, H / 3], [1, -H / 3]] as const) put(P.steel, 2 * h + i, side * POST / 2, yy, -0.2, POST, 0.07, 0.07);
      }
      for (let i = 0; i < 3; i++) {
        const y = L * SEC * (1 - i);
        put(P.visor, 3 * h + i, 0, y, 0);
        put(P.cap, 3 * h + i, 0, y, 0);
        put(P.lens, 3 * h + i, 0, y, D / 2 + 0.006);
        P.lens.setColorAt(3 * h + i, this.dark[i]);
        P.cap.setColorAt(3 * h + i, this.capOff);
      }
    }));
    this.shown = this.signals.map(() => -1);
    for (const p of PARTS) { P[p].computeBoundingSphere(); this.placed[p] = (P[p].instanceMatrix.array as Float32Array).slice(); }
  }

  /** Which way the post is from its side head, along the head's own x (+1 or -1). */
  private postSide(hd: Head, k: number): number {
    const arm = this.signals[k].heads[0];
    // The arm heads are out over the road from the post; the post is the other way from this head.
    const dx = arm.x - hd.x, dy = arm.y - hd.y;
    const yaw = Math.atan2(hd.fx, hd.fy);
    return dx * Math.cos(yaw) - dy * Math.sin(yaw) > 0 ? -1 : 1;
  }

  /** Lights each head's lens for the time; returns the lit lenses of standing, drawn posts in
   *  `view`, for glows. */
  update(serverSeconds: number, view: View): SignalGlow[] {
    const out: SignalGlow[] = [];
    const { lens, cap } = this.parts;
    if (!this.spec || !lens) return out;
    const sec = this.spec.lens * SEC, D = this.spec.lens * 0.85;
    let dirty = false;
    this.signals.forEach((s, k) => {
      const st = lightState(s.node, s.axis, serverSeconds);
      if (st !== this.shown[k]) {
        this.shown[k] = st; dirty = true;
        for (let h = this.first[k]; h < this.first[k] + s.heads.length; h++) {
          for (let i = 0; i < 3; i++) {
            lens.setColorAt(3 * h + i, i === st ? this.lit[i] : this.dark[i]);
            cap.setColorAt(3 * h + i, i === st ? this.lit[i] : this.capOff);
          }
        }
      }
      if (s.down || !this.tileOf[k].visible) return;
      for (const hd of s.heads) if (hd.x >= view.x0 && hd.x <= view.x1 && hd.y >= view.y0 && hd.y <= view.y1) out.push({ x: hd.x + hd.fx * (D / 2 + 0.12), y: hd.y + hd.fy * (D / 2 + 0.12), z: hd.z + sec * (1 - st), state: st });
    });
    if (dirty) { lens.instanceColor!.needsUpdate = true; cap.instanceColor!.needsUpdate = true; }
    return out;
  }

  /** A traffic light knocked over (or stood up again): its heads go (or come back). */
  setDown(k: number, down: boolean): void {
    const s = this.signals[k];
    if (!s || !this.parts.lens || !!s.down === down) return;
    s.down = down;
    this.write(k);
  }

  /** Puts signal `k`'s heads in place if they're drawn (standing, in a tile in reach), or empties
   *  their run (scaled to nothing). */
  private write(k: number): void {
    const s = this.signals[k], on = !s.down && this.tileOf[k].visible;
    for (const p of PARTS) {
      const attr = this.parts[p].instanceMatrix, a = attr.array as Float32Array;
      const i0 = this.first[k] * PER[p] * 16, i1 = i0 + s.heads.length * PER[p] * 16;
      if (on) a.set(this.placed[p].subarray(i0, i1), i0);
      else { a.fill(0, i0, i1); for (let i = i0 + 15; i < i1; i += 16) a[i] = 1; }
      attr.addUpdateRange(i0, i1 - i0);
      attr.needsUpdate = true;
    }
  }
}
