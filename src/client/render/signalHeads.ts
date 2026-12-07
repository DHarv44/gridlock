// Traffic-light heads, drawn live (packs streetProps `head`): a three-section head over each lane
// coming up to the junction, hung under the mast arm, and one on a bracket on the side of the post,
// all facing that traffic. The lenses face the driver (first person, chase view); the lit section's
// visor carries its color on its top, so the overhead camera reads the light too. A knocked-over
// post's heads go with it (the post and arm fall: render/breakables.ts). They are drawn in the
// post's map tile (render/tileBatches.ts), so they go with its other props when far off.
import * as THREE from 'three';
import { STREET_PROPS } from '../../shared/packs';
import type { SignalHeadSpec } from '../../shared/packs/types';
import { signalPosts } from '../../shared/world/breakables';
import type { City, RoadNode } from '../../shared/world/cityTypes';
import { groundAt } from '../../shared/world/terrain';
import { lightState } from '../../shared/world/traffic';
import { atEyeLevel } from './eyeLevel';
import { signalHalo } from './signalHalo';
import { bothSides, type BatchSlot, type TileBatches } from './tileBatches';

/** One head: its middle (x, y on the map, z up), the way its lenses face (unit fx, fy), the ground
 *  its post stands on (`g`: on the raised sidewalk). */
interface Head { x: number; y: number; z: number; fx: number; fy: number; g: number }
export interface Signal { node: RoadNode; axis: 'h' | 'v'; heads: Head[]; down?: boolean }
/** A lit lens, for its glow; the part of the map on screen. */
export interface SignalGlow { x: number; y: number; z: number; state: number }
export type View = { x0: number; y0: number; x1: number; y1: number };

/** A section's height for its lens; how far the visors stand out; the side head out from the
 *  post (m). */
const SEC = 1.27, VISOR = 0.24, POST = 0.56;

export class SignalHeads {
  readonly signals: Signal[] = [];
  private spec: SignalHeadSpec | undefined;
  private lit: THREE.Color[] = []; private dark: THREE.Color[] = []; private capOff = new THREE.Color();
  private halo?: THREE.ShaderMaterial;
  private halos: BatchSlot[][] = [];
  private haloMatrix = new THREE.Matrix4();
  private shown: number[] = [];
  /** Each signal's parts, and the caps and lenses of its heads' sections (three a head, in order). */
  private parts: BatchSlot[][] = [];
  private caps: BatchSlot[][] = [];
  private lenses: BatchSlot[][] = [];

  /** Asks `batches` for its heads' places, and places them once it's built. */
  constructor(scene: THREE.Scene, city: City, batches: TileBatches) {
    const prop = STREET_PROPS.find((p) => p.along === 'signal' && p.head);
    this.spec = prop?.head;
    if (!prop || !this.spec) return;
    const glow = signalHalo(scene), quad = new THREE.PlaneGeometry(1, 1);
    this.halo = glow;
    glow.visible = false;
    const sp = this.spec, armY = prop.parts.find((p) => p.span === 'arm')?.y ?? 6;
    const L = sp.lens, H = 3 * L * SEC, D = L * 0.85, r = L / 2 + 0.025;
    // The visor: a cap over the top and down the sides, open underneath; its top strip, a hair
    // outside it, carries the lit color up to the overhead camera.
    const shell = (rad: number, arc: number) => new THREE.CylinderGeometry(rad, rad, VISOR, 14, 1, true, Math.PI - arc / 2, arc)
      .rotateX(Math.PI / 2).translate(0, 0, D / 2 + VISOR / 2);
    const box = new THREE.BoxGeometry(1, 1, 1), visor = bothSides(shell(r, (4 * Math.PI) / 3));
    const cap = shell(r + 0.006, (5 * Math.PI) / 9), lens = new THREE.CircleGeometry(L / 2, 20);
    this.lit = sp.lit.map((c) => new THREE.Color(c));
    this.dark = sp.dark.map((c) => new THREE.Color(c));
    this.capOff.set(sp.housing);
    const color = { housing: new THREE.Color(sp.housing), plate: new THREE.Color(sp.backplate), border: new THREE.Color(sp.border), steel: new THREE.Color('#3b3f44') };
    const W = L * 1.4, PW = W + 0.28, PH = H + 0.28, B = 0.07;
    const todo: { slot: BatchSlot; m: THREE.Matrix4; c: THREE.Color }[] = [];
    const base = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const s of signalPosts(city)) {
      const fx = -s.ry, fy = s.rx, ox = -s.rx, oy = -s.ry, g = groundAt(s.x, s.y), k = this.signals.length;
      // Over each lane, its top just under the arm; then on the post's road side, a step ahead of it.
      const heads: Head[] = s.lanes.map((d) => ({ x: s.x + ox * d, y: s.y + oy * d, z: g + armY - 0.15 - H / 2, fx, fy, g }));
      heads.push({ x: s.x + ox * POST + fx * 0.2, y: s.y + oy * POST + fy * 0.2, z: g + sp.poleY, fx, fy, g });
      this.signals.push({ node: s.node, axis: s.axis, heads });
      const parts: BatchSlot[] = [], caps: BatchSlot[] = [], lenses: BatchSlot[] = [];
      // In the post's tile, all of them.
      const put = (look: 'solid' | 'glow', geo: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
        const slot = batches.add(s.x, s.y, look, geo);
        parts.push(slot);
        todo.push({ slot, c, m: new THREE.Matrix4().compose(v.set(x, y, z), q.identity(), sc.set(sx, sy, sz)).premultiply(base) });
        return slot;
      };
      this.halos[k] = [];
      heads.forEach((hd, j) => {
        const halo = batches.add(s.x, s.y, 'glow', quad, glow);
        this.halos[k].push(halo);
        parts.push(halo);
        base.compose(v.set(hd.x, hd.z, hd.y), q.setFromAxisAngle(up, Math.atan2(hd.fx, hd.fy)), sc.set(1, 1, 1));
        put('solid', box, color.housing, 0, 0, 0, W, H, D);
        // Backplate: black behind, the reflective border, black again inside it.
        put('solid', box, color.plate, 0, 0, -D / 2 - 0.022, PW, PH, 0.02);
        put('solid', box, color.border, 0, 0, -D / 2 - 0.008, PW - 0.004, PH - 0.004, 0.01);
        put('solid', box, color.plate, 0, 0, -D / 2 - 0.002, PW - 2 * B, PH - 2 * B, 0.01);
        if (j < heads.length - 1) {
          // Hung from the arm: a stem up from the housing and a clamp round the arm.
          const arm = hd.g + armY - hd.z, top = arm - 0.05;
          put('solid', box, color.steel, 0, (H / 2 + top) / 2, 0, 0.09, top - H / 2, 0.09);
          put('solid', box, color.steel, 0, arm + 0.085, 0, 0.13, 0.27, 0.25);
        } else {
          // On the side of the post: two arms from behind the backplate back to the pole.
          const side = postSide(hd, heads[0]);
          for (const yy of [H / 3, -H / 3]) put('solid', box, color.steel, side * POST / 2, yy, -0.2, POST, 0.07, 0.07);
        }
        for (let i = 0; i < 3; i++) {
          const y = L * SEC * (1 - i);
          put('solid', visor, color.housing, 0, y, 0);
          caps.push(put('glow', cap, this.capOff, 0, y, 0));
          lenses.push(put('glow', lens, this.dark[i], 0, y, D / 2 + 0.006));
        }
      });
      this.parts[k] = parts; this.caps[k] = caps; this.lenses[k] = lenses;
    }
    this.shown = this.signals.map(() => -1);
    batches.afterBuild(() => { for (const t of todo) { t.slot.setMatrix(t.m); t.slot.setColor(t.c); } });
  }

  /** Lights each head's lens for the time; returns the lit lenses of standing posts drawn in
   *  `view`, for glows. */
  update(serverSeconds: number, view: View, gloom: number): SignalGlow[] {
    const out: SignalGlow[] = [];
    if (!this.spec || !this.halo) return out;
    const eyes = atEyeLevel();
    this.halo.visible = eyes;
    this.halo.uniforms.gloom.value = gloom;
    const sec = this.spec.lens * SEC, D = this.spec.lens * 0.85;
    this.signals.forEach((s, k) => {
      const st = lightState(s.node, s.axis, serverSeconds);
      if (st !== this.shown[k]) {
        this.shown[k] = st;
        s.heads.forEach((hd, j) => {
          const halo = this.halos[k][j], offset = D / 2 + VISOR;
          this.haloMatrix.makeRotationY(Math.atan2(hd.fx, hd.fy))
            .setPosition(hd.x + hd.fx * offset, hd.z + sec * (1 - st), hd.y + hd.fy * offset);
          halo.setMatrix(this.haloMatrix);
          halo.setColor(this.lit[st]);
        });
        this.lenses[k].forEach((l, n) => l.setColor(n % 3 === st ? this.lit[st] : this.dark[n % 3]));
        this.caps[k].forEach((c, n) => c.setColor(n % 3 === st ? this.lit[st] : this.capOff));
      }
      // Down, or its tile too far off to draw.
      // The street view's camera-facing halos draw with their own posts. Overhead keeps the flat glows.
      if (eyes || s.down || !this.lenses[k][0]?.drawn) return;
      for (const hd of s.heads) if (hd.x >= view.x0 && hd.x <= view.x1 && hd.y >= view.y0 && hd.y <= view.y1) out.push({ x: hd.x + hd.fx * (D / 2 + 0.12), y: hd.y + hd.fy * (D / 2 + 0.12), z: hd.z + sec * (1 - st), state: st });
    });
    return out;
  }

  /** A traffic light knocked over (or stood up again): its heads go (or come back). */
  setDown(k: number, down: boolean): void {
    const s = this.signals[k];
    if (!s || !!s.down === down) return;
    s.down = down;
    for (const p of this.parts[k]) p.setVisible(!down);
  }
}

/** Which way the post is from its side head `hd`, along the head's own x (+1 or -1): the arm heads
 *  (`arm`, the first) are out over the road from the post, the post the other way. */
function postSide(hd: Head, arm: Head): number {
  const dx = arm.x - hd.x, dy = arm.y - hd.y;
  const yaw = Math.atan2(hd.fx, hd.fy);
  return dx * Math.cos(yaw) - dy * Math.sin(yaw) > 0 ? -1 : 1;
}
