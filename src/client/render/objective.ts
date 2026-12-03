// The job objective on the ground, where it is, saying what to do there (shared/marks.ts): a pad on
// the doorstep for a delivery, the bay's outline to park in, brackets round a car to take or a mark
// to kill, a ring for anywhere else. It settles in when it changes and sends out a slow ping, and a
// small ring at the van's cargo doors when there's a box to fetch first. Off screen and far off,
// the badge (hud/objectiveBadge.ts) shows the way; the road route is on the radar and the map.
import * as THREE from 'three';
import { MarkKind } from '../../shared/marks';
import type { YouState } from '../../shared/protocol';
import { FLOOR_H } from '../../shared/world/levels';
import { markColor, padShape } from '../hud/markIcons';
import { padTexture } from './padTextures';
import type { ParticleLayer } from './particles';

/** Where a moving objective is drawn now (the car or person under it), and how big it is (m). */
export type Snap = (x: number, y: number) => { x: number; y: number; size: number } | null;

const LIFT = 0.06, PING_S = 1.7, SETTLE_S = 0.3;
/** Across (m), by kind, for the ring and the brackets. */
const SIZE: Partial<Record<MarkKind, number>> = {
  [MarkKind.Go]: 5, [MarkKind.Pickup]: 3, [MarkKind.Person]: 3.2, [MarkKind.Start]: 4.5, [MarkKind.Park]: 6, [MarkKind.Drop]: 3, [MarkKind.Area]: 40,
};

const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const tint = new THREE.Color();
const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });

class Marking {
  readonly root = new THREE.Group();
  private face = new THREE.Mesh(plane, mat());
  private ping = new THREE.Mesh(plane, mat());
  private look = '';
  private w = 1;
  private d = 1;
  private born = 0;
  private x = 0;
  private y = 0;

  constructor(scene: THREE.Scene) {
    this.face.renderOrder = this.ping.renderOrder = 3;
    this.root.add(this.face, this.ping);
    this.root.visible = false;
    scene.add(this.root);
  }

  hide(): void { this.root.visible = false; this.look = ''; }

  /** Shows it at (x, y) at height `h`; `bay`: [width, depth, angle]. */
  show(t: number, dt: number, kind: MarkKind, x: number, y: number, h: number, bay: number[] | undefined, size?: number): void {
    const shape = padShape(kind, !!bay);
    const look = `${shape}:${kind}:${bay ? bay.join() : ''}`;
    const moved = Math.hypot(x - this.x, y - this.y) > 12;
    if (look !== this.look || !this.root.visible || moved) {
      this.look = look; this.born = t;
      const aspect = bay ? bay[1] / bay[0] : 1;
      (this.face.material as THREE.MeshBasicMaterial).map = padTexture(shape, kind, aspect);
      (this.face.material as THREE.MeshBasicMaterial).needsUpdate = true;
      (this.ping.material as THREE.MeshBasicMaterial).map = padTexture('ping', kind);
      (this.ping.material as THREE.MeshBasicMaterial).needsUpdate = true;
      this.x = x; this.y = y;
    }
    // Something moving is followed closely; a fixed spot eases over if it shifts a little.
    const k = shape === 'brackets' ? 1 : 1 - Math.exp(-dt * 10);
    this.x += (x - this.x) * k; this.y += (y - this.y) * k;
    this.d = bay ? bay[1] : size ?? SIZE[kind] ?? 5;
    this.w = bay ? bay[0] : this.d;
    this.root.visible = true;
    this.root.position.set(this.x, h + LIFT, this.y);
    this.root.rotation.y = bay ? -bay[2] : shape === 'brackets' ? t * 0.5 : 0;
    // Settling in: from a little larger and clear to its size, eased out.
    const s = Math.min(1, (t - this.born) / SETTLE_S), ease = 1 - (1 - s) ** 3;
    const grow = 1 + (1 - ease) * 0.4 + (shape === 'brackets' ? Math.sin(t * 3) * 0.04 : 0);
    this.face.scale.set(this.d * grow, 1, this.w * grow);
    (this.face.material as THREE.MeshBasicMaterial).opacity = ease * (0.88 + Math.sin(t * 3) * 0.12);
    // The ping: a ring widening out from it and fading, now and then.
    const pings = shape === 'ring' || shape === 'pad';
    this.ping.visible = pings && s >= 1;
    if (this.ping.visible) {
      const p = ((t - this.born) % PING_S) / PING_S, r = this.d * (shape === 'pad' ? 1.1 : 0.9) * (0.75 + p * 0.7);
      this.ping.scale.set(r, 1, r);
      (this.ping.material as THREE.MeshBasicMaterial).opacity = (1 - p) ** 2 * 0.7;
    }
  }

  get pos(): { x: number; y: number } { return { x: this.x, y: this.y }; }
}

export class ObjectiveMarker {
  private main: Marking;
  private hint: Marking;
  private t = 0;

  constructor(scene: THREE.Scene) {
    this.main = new Marking(scene);
    this.hint = new Marking(scene);
  }

  /** Where the marking is drawn (null: not drawn here, so go by the objective point). */
  get at(): { x: number; y: number } | null { return this.main.root.visible ? this.main.pos : null; }

  /** `floor`: the one you're on. Upstairs on its floor, it's on that floor; on another, only the
   *  badge shows it (over its building). `night` 0..1: it casts a little light then. */
  update(dt: number, you: YouState | null, glow: ParticleLayer, floor = 0, night = 0, snap?: Snap): void {
    this.t += dt;
    const target = you?.mt;
    if (!target) { this.main.hide(); this.hint.hide(); return; }
    const [tx, ty, tf = 0] = target;
    if (tf > 0 && tf !== floor) { this.main.hide(); this.hint.hide(); return; }
    const kind = (you.mk ?? MarkKind.Go) as MarkKind, h = tf * FLOOR_H;
    // A story mission's start has its own column of light (story/storyView.ts).
    if (kind === MarkKind.Start) { this.main.hide(); this.hint.hide(); return; }
    const on = padShape(kind, !!you.mb) === 'brackets' ? snap?.(tx, ty) : null;
    this.main.show(this.t, dt, kind, on?.x ?? tx, on?.y ?? ty, h, you.mb, on ? on.size : undefined);
    const mh = you.mh;
    if (mh) this.hint.show(this.t, dt, MarkKind.Pickup, mh[0], mh[1], h, undefined, 2.2);
    else this.hint.hide();
    if (night > 0.2) {
      const c = tint.set(markColor(kind)), p = this.main.pos;
      glow.put(p.x, p.y, h + 0.09, 3.5, 1, 0, c.r, c.g, c.b, 0.3 * night);
    }
  }
}
