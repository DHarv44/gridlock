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
/** The heads of the signals whose posts stand in one map tile: a set of instanced meshes, one per
 *  part, so a far tile's are skipped with its posts (render/breakables.ts `follow`). */
interface Tile { x: number; y: number; parts: Record<Part, THREE.InstancedMesh> }
type Part = 'housing' | 'plate' | 'border' | 'steel' | 'visor' | 'cap' | 'lens';
/** Each part's instances to a head. */
const PER: Record<Part, number> = { housing: 1, plate: 2, border: 1, steel: 2, visor: 3, cap: 3, lens: 3 };
/** A lit lens, for its glow; the part of the map on screen. */
export interface SignalGlow { x: number; y: number; z: number; state: number }
export type View = { x0: number; y0: number; x1: number; y1: number };

/** A section's height for its lens; how far the visors stand out; the side head out from the
 *  post (m). */
const SEC = 1.27, VISOR = 0.24, POST = 0.56;

export class SignalHeads {
  readonly signals: Signal[] = [];
  /** The heads by map tile (their posts'), for drawing only the tiles near you. */
  readonly tiles: Tile[] = [];
  private spec: SignalHeadSpec | undefined;
  private lit: THREE.Color[] = []; private dark: THREE.Color[] = []; private capOff = new THREE.Color();
  private shown: number[] = [];
  /** Each signal's tile, and its first head's index there (its heads run on from there). */
  private at: { tile: Tile; first: number }[] = [];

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
    this.lit = this.spec.lit.map((c) => new THREE.Color(c));
    this.dark = this.spec.dark.map((c) => new THREE.Color(c));
    this.capOff.set(this.spec.housing);
    this.at = new Array(this.signals.length);
    const kit = this.kit();
    for (const ks of byTile(this.signals.map((_, k) => k), (k) => [this.signals[k].x, this.signals[k].y]).values()) {
      const n = ks.reduce((a, k) => a + this.signals[k].heads.length, 0);
      const parts = Object.fromEntries((Object.keys(PER) as Part[]).map((p) => [p, kit.mesh(p, PER[p] * n)])) as Tile['parts'];
      const tile: Tile = { x: this.signals[ks[0]].x, y: this.signals[ks[0]].y, parts };
      let h = 0;
      for (const k of ks) { this.at[k] = { tile, first: h }; h += this.signals[k].heads.length; }
      for (const m of Object.values(parts)) scene.add(m);
      this.tiles.push(tile);
    }
    this.place(L, H, armY);
    this.shown = this.signals.map(() => -1);
  }

  /** The parts' shapes and materials, shared by every tile. */
  private kit() {
    const sp = this.spec!, L = sp.lens;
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
    return {
      mesh: (p: Part, count: number) => {
        const m = new THREE.InstancedMesh(look[p][0], look[p][1], count);
        m.castShadow = look[p][2];
        return m;
      },
    };
  }

  /** Puts every head's parts in its tile's meshes. */
  private place(L: number, H: number, armY: number): void {
    const D = L * 0.85, W = L * 1.4, PW = W + 0.28, PH = H + 0.28, B = 0.07;
    const base = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3(), sc = new THREE.Vector3();
    this.signals.forEach((s, k) => s.heads.forEach((hd, j) => {
      const { tile, first } = this.at[k], h = first + j, P = tile.parts;
      const put = (target: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
        target.setMatrixAt(i, m.compose(v.set(x, y, z), q.identity(), sc.set(sx, sy, sz)).premultiply(base));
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
    for (const t of this.tiles) for (const p of Object.values(t.parts)) p.computeBoundingSphere();
  }

  /** Which way the post is from its side head, along the head's own x (+1 or -1). */
  private postSide(hd: Head, k: number): number {
    const arm = this.signals[k].heads[0];
    // The arm heads are out over the road from the post; the post is the other way from this head.
    const dx = arm.x - hd.x, dy = arm.y - hd.y;
    const yaw = Math.atan2(hd.fx, hd.fy);
    return dx * Math.cos(yaw) - dy * Math.sin(yaw) > 0 ? -1 : 1;
  }

  /** Lights each head's lens for the time; returns the lit lenses of standing posts in `view`, for
   *  glows. */
  update(serverSeconds: number, view: View): SignalGlow[] {
    const out: SignalGlow[] = [];
    if (!this.spec || !this.tiles.length) return out;
    const sec = this.spec.lens * SEC, D = this.spec.lens * 0.85;
    this.signals.forEach((s, k) => {
      const st = lightState(s.node, s.axis, serverSeconds);
      if (st !== this.shown[k]) {
        this.shown[k] = st;
        const { tile, first } = this.at[k], { lens, cap } = tile.parts;
        for (let h = first; h < first + s.heads.length; h++) {
          for (let i = 0; i < 3; i++) {
            lens.setColorAt(3 * h + i, i === st ? this.lit[i] : this.dark[i]);
            cap.setColorAt(3 * h + i, i === st ? this.lit[i] : this.capOff);
          }
        }
        lens.instanceColor!.needsUpdate = true; cap.instanceColor!.needsUpdate = true;
      }
      if (s.down) return;
      for (const hd of s.heads) if (hd.x >= view.x0 && hd.x <= view.x1 && hd.y >= view.y0 && hd.y <= view.y1) out.push({ x: hd.x + hd.fx * (D / 2 + 0.12), y: hd.y + hd.fy * (D / 2 + 0.12), z: hd.z + sec * (1 - st), state: st });
    });
    return out;
  }

  /** A traffic light knocked over (or stood up again): its heads go (or come back). */
  setDown(k: number, down: boolean): void {
    const s = this.signals[k];
    if (!s || !this.at[k] || !!s.down === down) return;
    s.down = down;
    const none = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4();
    const { tile, first } = this.at[k];
    for (const [name, p] of Object.entries(tile.parts) as [Part, THREE.InstancedMesh][]) {
      const per = PER[name];
      for (let i = first * per; i < (first + s.heads.length) * per; i++) {
        const key = `${p.id}:${i}`;
        if (down) { p.getMatrixAt(i, m); this.saved.set(key, m.clone()); p.setMatrixAt(i, none); }
        else { const was = this.saved.get(key); if (was) p.setMatrixAt(i, was); }
      }
      p.instanceMatrix.needsUpdate = true;
    }
  }

  /** A knocked post's instance matrices, to stand it back up. */
  private saved = new Map<string, THREE.Matrix4>();
}
