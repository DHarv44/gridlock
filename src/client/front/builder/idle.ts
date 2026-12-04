// The title screen's character passing the time (front/screens/main.ts, on the builder's Stage):
// now and then a cigarette (a few drags, the tip glowing, smoke breathed out and curling off the
// tip), a scratch of the head, a look at their watch, hands on hips, a look round. Never the same
// thing twice running, a few seconds standing easy in between. Behind bars (Jail Time), arms out
// through the bars: a shift of weight, a look round, a lean on the bars, knuckles tapping a bar, a
// sigh, oftener (BAR_ACTS). The hands are placed with the arm
// IK (render/armIk.ts), eased between keyframes in the body's own space (life size: x forward, y
// up, z to the right).
import * as THREE from 'three';
import { FORE, POLE_L, POLE_R, reach, SHOULDER_L, SHOULDER_R } from '../../render/armIk';
import { PED_S, type PedView } from '../../render/pedMesh';

type V = [number, number, number];
/** A keyframe: when (s), each hand's spot (null: hanging), the body's turn, its lean forward and
 *  its roll (weight onto one hip), and where the head points (turn left +, nod up +, tilt; none:
 *  wherever they were glancing). */
interface Key { t: number; r?: V | null; l?: V | null; yaw?: number; lean?: number; roll?: number; head?: V }
interface Act { name: string; weight: number; keys: Key[]; cig?: boolean; drags?: [number, number][]; exhale?: number[]; elbowsOut?: boolean }

const REST_R: V = [0.03, 0.83, 0.36], REST_L: V = [0.03, 0.83, -0.36];
const MOUTH: V = [0.2, 1.66, 0.06], HOLD: V = [0.2, 1.04, 0.3];
const HEAD: V = [0.02, 1.86, 0.2], WATCH: V = [0.34, 1.22, -0.02];
const HIP_R: V = [-0.02, 1.02, 0.33], HIP_L: V = [-0.02, 1.02, -0.33];

const ACTS: Act[] = [
  { name: 'smoke', weight: 3, cig: true, keys: [
    { t: 0 }, { t: 0.9, r: HOLD }, { t: 1.6, r: MOUTH, head: [0, 0.04, 0] }, { t: 2.7, r: MOUTH, head: [0, 0.04, 0] }, { t: 3.4, r: HOLD, head: [-0.1, 0.16, 0] },
    { t: 4.6, r: HOLD }, { t: 6.2, r: HOLD, yaw: 0.08 }, { t: 6.9, r: MOUTH, head: [0, 0.04, 0] }, { t: 7.9, r: MOUTH, head: [0, 0.04, 0] },
    { t: 8.6, r: HOLD, head: [0.12, 0.14, 0] }, { t: 9.8, r: HOLD }, { t: 11.2, r: HOLD, yaw: -0.06 }, { t: 12 }],
    drags: [[1.6, 2.7], [6.9, 7.9]], exhale: [3.3, 8.5] },
  { name: 'scratch', weight: 1, keys: [{ t: 0 }, { t: 0.7, r: HEAD, head: [-0.12, -0.08, 0.12] }, { t: 2.1, r: HEAD, head: [-0.12, -0.08, 0.12] }, { t: 2.8 }] },
  { name: 'watch', weight: 1, keys: [{ t: 0 }, { t: 0.8, l: WATCH, lean: 0.05, head: [0.32, -0.4, 0] }, { t: 2.4, l: WATCH, lean: 0.05, head: [0.32, -0.4, 0] }, { t: 3.2 }] },
  { name: 'hips', weight: 1, elbowsOut: true, keys: [{ t: 0 }, { t: 0.9, r: HIP_R, l: HIP_L }, { t: 4.6, r: HIP_R, l: HIP_L, yaw: 0.12 }, { t: 5.5 }] },
  { name: 'look', weight: 1, keys: [{ t: 0 }, { t: 1, yaw: 0.14, head: [0.55, 0, 0] }, { t: 2.2, yaw: 0.14, head: [0.55, 0.05, 0] },
    { t: 3.1, yaw: -0.1, head: [-0.5, 0, 0] }, { t: 4.1, yaw: -0.1, head: [-0.5, -0.03, 0] }, { t: 4.9 }] },
];
/** Seconds standing easy between the bigger things they do: rare. */
const GAP = [9, 20];

// Behind bars (a character doing Jail Time: Stage.bars): forearms out through the bars over the
// crossbar, the hands hanging outside, and passing the time there. Hands unset in these keys rest
// out through the bars, not hanging at their sides.
const BARS_R: V = [0.45, 1.06, 0.28], BARS_L: V = [0.45, 1.06, -0.28];
/** Elbows forward and up, onto the crossbar, the forearms hanging over it. */
const BARS_POLE_R = new THREE.Vector3(1, 0.6, 0.15).normalize(), BARS_POLE_L = new THREE.Vector3(1, 0.6, -0.15).normalize();
const BAR_ACTS: Act[] = [
  { name: 'shift', weight: 2, keys: [{ t: 0 }, { t: 1.3, roll: 0.05, yaw: 0.06 }, { t: 4.2, roll: 0.05, yaw: 0.06, head: [0.1, -0.05, 0.06] },
    { t: 5.6, roll: -0.045, yaw: -0.05 }, { t: 8.4, roll: -0.045, yaw: -0.05, head: [-0.12, -0.04, -0.05] }, { t: 9.6 }] },
  { name: 'look', weight: 2, keys: [{ t: 0 }, { t: 1, yaw: 0.12, head: [0.6, 0, 0] }, { t: 2.4, yaw: 0.12, head: [0.62, 0.04, 0] },
    { t: 3.4, yaw: -0.1, head: [-0.58, 0, 0] }, { t: 4.6, yaw: -0.1, head: [-0.6, -0.04, 0] }, { t: 5.5 }] },
  { name: 'lean', weight: 2, keys: [{ t: 0 }, { t: 1.2, lean: 0.1, r: [0.5, 0.98, 0.27], l: [0.5, 0.98, -0.27], head: [0, -0.22, 0] },
    { t: 5, lean: 0.1, r: [0.5, 0.98, 0.27], l: [0.5, 0.98, -0.27], head: [0.08, -0.26, 0.05] }, { t: 6.2 }] },
  // The right hand back in, gripping a bar above the crossbar, knuckles rapping it.
  { name: 'tap', weight: 1, keys: [{ t: 0 }, { t: 0.7, r: [0.24, 1.42, 0.22], head: [0.2, -0.12, 0] }, { t: 3.4, r: [0.24, 1.42, 0.22], head: [0.24, -0.1, 0] }, { t: 4.1 }] },
  { name: 'sigh', weight: 1, keys: [{ t: 0 }, { t: 1.1, head: [0, 0.3, 0], lean: -0.03 }, { t: 1.8, head: [0, 0.3, 0], lean: -0.03 },
    { t: 2.9, head: [0, -0.32, 0], lean: 0.07 }, { t: 4.6, head: [0.05, -0.3, 0], lean: 0.07 }, { t: 5.8 }] },
];
const BAR_GAP = [3, 7];

const ease = (u: number) => u * u * (3 - 2 * u);
const a = new THREE.Vector3(), b = new THREE.Vector3(), out = new THREE.Vector3(), tip = new THREE.Vector3();
const ELBOW_OUT_R = new THREE.Vector3(-0.25, -0.1, 1).normalize(), ELBOW_OUT_L = new THREE.Vector3(-0.25, -0.1, -1).normalize();

/** A soft round puff, drawn once. */
let puffTex: THREE.Texture | null = null;
function puffTexture(): THREE.Texture {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return (puffTex = new THREE.CanvasTexture(c));
}

interface Puff { s: THREE.Sprite; age: number; life: number; v: THREE.Vector3; grow: number; alpha: number }

export class Idler {
  private v: PedView | null = null;
  private act: Act | null = null;
  private t = 0;
  private wait = 1.4;
  private last = '';
  private cig: THREE.Group | null = null;
  private ember: THREE.MeshBasicMaterial | null = null;
  private puffs: Puff[] = [];
  private wisp = 0;
  private trail = 0;
  /** Where they're glancing (turn, nod, tilt) and where they'll glance next, and when. */
  private gaze: V = [0, 0, 0];
  private gazeTo: V = [0, 0, 0];
  private glance = 1;
  private clock = 0;
  private bars = false;

  /** Behind bars (Jail Time) or not: what they do changes, from standing easy. */
  set behindBars(on: boolean) {
    if (on === this.bars) return;
    this.bars = on;
    this.act = null; this.last = ''; this.wait = on ? 1.5 : 5;
    if (this.cig) this.cig.visible = false;
  }

  /** A new figure (the character changed): starts over, standing easy. */
  attach(v: PedView): void {
    this.clear();
    this.v = v;
    this.act = null; this.wait = 5 + Math.random() * 4;
    if (v.head) v.head.rotation.order = 'YZX';
    // The cigarette between the fingers of the right hand, along the forearm's forward.
    const cig = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.013, 0.013), new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.8 }));
    this.ember = new THREE.MeshBasicMaterial({ color: '#ff6a1a' });
    const ember = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0135, 0.0135), this.ember);
    paper.position.x = 0.0375; ember.position.x = 0.081;
    cig.add(paper, ember);
    cig.position.set(0.035 * PED_S, -FORE * PED_S - 0.01 * PED_S, 0);
    cig.scale.setScalar(PED_S);
    cig.visible = false;
    v.foreR.add(cig);
    this.cig = cig;
  }

  clear(): void {
    for (const p of this.puffs) p.s.removeFromParent();
    this.puffs = [];
    this.cig?.removeFromParent();
    this.cig = null;
  }

  /** After the stage has posed them standing easy: this frame's idle on top. */
  update(dt: number): void {
    const v = this.v;
    if (!v) return;
    this.smoke(dt);
    this.glancing(dt);
    const bars = this.bars;
    if (!this.act) {
      if ((this.wait -= dt) > 0) { this.rest(); this.pose(this.gaze); return; }
      const pick = (bars ? BAR_ACTS : ACTS).filter((x) => x.name !== this.last);
      let r = Math.random() * pick.reduce((s, x) => s + x.weight, 0);
      this.act = pick.find((x) => (r -= x.weight) < 0) ?? pick[0];
      this.last = this.act.name;
      this.t = 0;
    }
    const act = this.act;
    this.t += dt;
    const keys = act.keys, end = keys[keys.length - 1].t;
    if (this.t >= end) {
      const gap = bars ? BAR_GAP : GAP;
      this.act = null; this.wait = gap[0] + Math.random() * (gap[1] - gap[0]);
      if (this.cig) this.cig.visible = false;
      this.rest(); this.pose(this.gaze); return;
    }
    let i = 0;
    while (i < keys.length - 2 && this.t > keys[i + 1].t) i++;
    const k0 = keys[i], k1 = keys[i + 1], u = ease(Math.min(1, (this.t - k0.t) / (k1.t - k0.t)));
    const pose = (from: V | null | undefined, to: V | null | undefined, rest: V, shoulder: THREE.Vector3, pole: THREE.Vector3, upper: THREE.Object3D, fore: THREE.Object3D) => {
      if (!from && !to && !bars) return; // (behind bars, their rest is out through the bars)
      a.fromArray(from ?? rest); b.fromArray(to ?? rest);
      out.lerpVectors(a, b, u);
      if (act.name === 'scratch' && from && to) out.y += Math.sin(this.t * 22) * 0.018;
      if (act.name === 'tap' && from && to) out.x += Math.max(0, Math.sin(this.t * 13)) * 0.025; // knuckles on the bar
      reach(upper, fore, shoulder, out, pole);
    };
    pose(k0.r, k1.r, bars ? BARS_R : REST_R, SHOULDER_R, act.elbowsOut ? ELBOW_OUT_R : bars && act.name !== 'tap' ? BARS_POLE_R : POLE_R, v.armR, v.foreR);
    pose(k0.l, k1.l, bars ? BARS_L : REST_L, SHOULDER_L, act.elbowsOut ? ELBOW_OUT_L : bars ? BARS_POLE_L : POLE_L, v.armL, v.foreL);
    v.body.rotation.y += (k0.yaw ?? 0) + ((k1.yaw ?? 0) - (k0.yaw ?? 0)) * u;
    v.body.rotation.z -= (k0.lean ?? 0) + ((k1.lean ?? 0) - (k0.lean ?? 0)) * u;
    v.body.rotation.x += (k0.roll ?? 0) + ((k1.roll ?? 0) - (k0.roll ?? 0)) * u;
    if (this.cig) this.cig.visible = !!act.cig && this.t > 0.35 && this.t < end - 0.5;
    // The head goes where the act puts it, from and back to wherever they were glancing.
    const h0 = k0.head ?? this.gaze, h1 = k1.head ?? this.gaze;
    this.pose([h0[0] + (h1[0] - h0[0]) * u, h0[1] + (h1[1] - h0[1]) * u, h0[2] + (h1[2] - h0[2]) * u]);
  }

  /** Standing easy: small glances about (a look off to one side, a nod down, a slight tilt) that
   *  drift to a new spot every few seconds, and a slow shift of weight. */
  private glancing(dt: number): void {
    this.clock += dt;
    if ((this.glance -= dt) <= 0) {
      this.glance = 1.6 + Math.random() * 3.4;
      const far = Math.random() < 0.25;
      this.gazeTo = [(Math.random() - 0.5) * (far ? 0.9 : 0.4), (Math.random() - 0.6) * 0.22, (Math.random() - 0.5) * 0.1];
      if (Math.random() < 0.3) this.gazeTo = [0, 0, 0]; // back to looking ahead
    }
    const k = 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < 3; i++) this.gaze[i] += (this.gazeTo[i] - this.gaze[i]) * k;
  }

  /** Between acts: behind bars, the arms back out through them (else hanging, as the stage put them). */
  private rest(): void {
    if (!this.bars) return;
    const v = this.v!;
    reach(v.armR, v.foreR, SHOULDER_R, out.fromArray(BARS_R), BARS_POLE_R);
    reach(v.armL, v.foreL, SHOULDER_L, out.fromArray(BARS_L), BARS_POLE_L);
  }

  private pose(head: V): void {
    const v = this.v!, t = this.clock;
    v.body.rotation.x += Math.sin(t * 0.37) * 0.018;
    v.body.rotation.y += Math.sin(t * 0.23 + 1) * 0.03;
    if (!v.head) return;
    // A little life on top: breath in the neck, the faintest sway.
    v.head.rotation.set(head[2] + Math.sin(t * 0.9) * 0.012, head[0] + Math.sin(t * 0.61) * 0.02, head[1] + Math.sin(t * 1.7) * 0.012);
  }

  /** The ember brightening on a drag, smoke breathed out after it and curling off the tip. */
  private smoke(dt: number): void {
    const v = this.v!, act = this.act;
    const dragging = !!act?.drags?.some(([s, e]) => this.t > s && this.t < e);
    this.ember?.color.setHex(dragging ? 0xffb347 : 0xff5a14);
    const exhaling = !!act?.exhale?.some((s) => this.t > s && this.t < s + 1.1);
    if (exhaling && (this.trail -= dt) <= 0) {
      this.trail = 0.07;
      tip.fromArray(MOUTH).set(tip.x + 0.03, tip.y - 0.03, 0).multiplyScalar(PED_S);
      this.puff(v, tip, new THREE.Vector3(0.32, 0.1, (Math.random() - 0.5) * 0.08), 2.4, 0.65);
    }
    if (this.cig?.visible && (this.wisp -= dt) <= 0) {
      this.wisp = 0.22;
      this.cig.children[1].getWorldPosition(tip);
      v.body.worldToLocal(tip);
      this.puff(v, tip, new THREE.Vector3((Math.random() - 0.5) * 0.03, 0.16, (Math.random() - 0.5) * 0.03), 2.2, 0.22);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { p.s.removeFromParent(); p.s.material.dispose(); this.puffs.splice(i, 1); continue; }
      p.v.multiplyScalar(1 - dt * 0.9);
      p.v.y += dt * 0.05;
      p.s.position.addScaledVector(p.v, dt * PED_S);
      p.s.scale.setScalar((0.05 + p.grow * k) * PED_S);
      (p.s.material as THREE.SpriteMaterial).opacity = p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.6 + 0.05)) * (1 - k);
    }
  }

  private puff(v: PedView, at: THREE.Vector3, vel: THREE.Vector3, life: number, alpha: number): void {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: '#d9dde3', transparent: true, depthWrite: false, opacity: 0 }));
    s.position.copy(at);
    v.body.add(s);
    this.puffs.push({ s, age: 0, life, v: vel, grow: 0.22 + Math.random() * 0.1, alpha });
  }
}
