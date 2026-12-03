// The title screen's character passing the time (front/screens/main.ts, on the builder's Stage):
// now and then a cigarette (a few drags, the tip glowing, smoke breathed out and curling off the
// tip), a scratch of the head, a look at their watch, hands on hips, a look round. Never the same
// thing twice running, a few seconds standing easy in between. The hands are placed with the arm
// IK (render/armIk.ts), eased between keyframes in the body's own space (life size: x forward, y
// up, z to the right).
import * as THREE from 'three';
import { FORE, POLE_L, POLE_R, reach, SHOULDER_L, SHOULDER_R } from '../../render/armIk';
import { PED_S, type PedView } from '../../render/pedMesh';

type V = [number, number, number];
/** A keyframe: when (s), each hand's spot (null: hanging), the body's turn and its lean forward. */
interface Key { t: number; r?: V | null; l?: V | null; yaw?: number; lean?: number }
interface Act { name: string; weight: number; keys: Key[]; cig?: boolean; drags?: [number, number][]; exhale?: number[]; elbowsOut?: boolean }

const REST_R: V = [0.03, 0.83, 0.36], REST_L: V = [0.03, 0.83, -0.36];
const MOUTH: V = [0.2, 1.66, 0.06], HOLD: V = [0.2, 1.04, 0.3];
const HEAD: V = [0.02, 1.86, 0.2], WATCH: V = [0.34, 1.22, -0.02];
const HIP_R: V = [-0.02, 1.02, 0.33], HIP_L: V = [-0.02, 1.02, -0.33];

const ACTS: Act[] = [
  { name: 'smoke', weight: 3, cig: true, keys: [
    { t: 0 }, { t: 0.9, r: HOLD }, { t: 1.6, r: MOUTH }, { t: 2.7, r: MOUTH }, { t: 3.4, r: HOLD }, { t: 6.2, r: HOLD, yaw: 0.12 },
    { t: 6.9, r: MOUTH }, { t: 7.9, r: MOUTH }, { t: 8.6, r: HOLD }, { t: 11.2, r: HOLD, yaw: -0.08 }, { t: 12 }],
    drags: [[1.6, 2.7], [6.9, 7.9]], exhale: [3.3, 8.5] },
  { name: 'scratch', weight: 1, keys: [{ t: 0 }, { t: 0.7, r: HEAD, yaw: -0.1 }, { t: 2.1, r: HEAD, yaw: -0.1 }, { t: 2.8 }] },
  { name: 'watch', weight: 1, keys: [{ t: 0 }, { t: 0.8, l: WATCH, lean: 0.07 }, { t: 2.4, l: WATCH, lean: 0.07 }, { t: 3.2 }] },
  { name: 'hips', weight: 1, elbowsOut: true, keys: [{ t: 0 }, { t: 0.9, r: HIP_R, l: HIP_L }, { t: 4.6, r: HIP_R, l: HIP_L, yaw: 0.15 }, { t: 5.5 }] },
  { name: 'look', weight: 1, keys: [{ t: 0 }, { t: 1, yaw: 0.42 }, { t: 2.2, yaw: 0.42 }, { t: 3.1, yaw: -0.3 }, { t: 4.1, yaw: -0.3 }, { t: 4.9 }] },
];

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

  /** A new figure (the character changed): starts over, standing easy. */
  attach(v: PedView): void {
    this.clear();
    this.v = v;
    this.act = null; this.wait = 1.4;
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
    if (!this.act) {
      if ((this.wait -= dt) > 0) return;
      const pick = ACTS.filter((x) => x.name !== this.last);
      let r = Math.random() * pick.reduce((s, x) => s + x.weight, 0);
      this.act = pick.find((x) => (r -= x.weight) < 0) ?? pick[0];
      this.last = this.act.name;
      this.t = 0;
    }
    const act = this.act;
    this.t += dt;
    const keys = act.keys, end = keys[keys.length - 1].t;
    if (this.t >= end) { this.act = null; this.wait = 1.5 + Math.random() * 3; if (this.cig) this.cig.visible = false; return; }
    let i = 0;
    while (i < keys.length - 2 && this.t > keys[i + 1].t) i++;
    const k0 = keys[i], k1 = keys[i + 1], u = ease(Math.min(1, (this.t - k0.t) / (k1.t - k0.t)));
    const pose = (from: V | null | undefined, to: V | null | undefined, rest: V, shoulder: THREE.Vector3, pole: THREE.Vector3, upper: THREE.Object3D, fore: THREE.Object3D) => {
      if (!from && !to) return;
      a.fromArray(from ?? rest); b.fromArray(to ?? rest);
      out.lerpVectors(a, b, u);
      if (act.name === 'scratch' && from && to) out.y += Math.sin(this.t * 22) * 0.018;
      reach(upper, fore, shoulder, out, pole);
    };
    pose(k0.r, k1.r, REST_R, SHOULDER_R, act.elbowsOut ? ELBOW_OUT_R : POLE_R, v.armR, v.foreR);
    pose(k0.l, k1.l, REST_L, SHOULDER_L, act.elbowsOut ? ELBOW_OUT_L : POLE_L, v.armL, v.foreL);
    v.body.rotation.y += (k0.yaw ?? 0) + ((k1.yaw ?? 0) - (k0.yaw ?? 0)) * u;
    v.body.rotation.z -= (k0.lean ?? 0) + ((k1.lean ?? 0) - (k0.lean ?? 0)) * u;
    if (this.cig) this.cig.visible = !!act.cig && this.t > 0.35 && this.t < end - 0.5;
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
