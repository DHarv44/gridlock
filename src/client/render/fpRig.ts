// The gun in your hands in first person (render/fpWeapon.ts moves it): the held weapon's own model
// (render/gunBuild.ts, its fitted parts and finish included), and blocky forearms and hands in your
// sleeves and skin, posed by how the weapon's held (render/weaponPose.ts holdInfo: a pistol, a long
// gun, at the hip, on the shoulder, a blade, a bat, a throw; fists when there's nothing drawn).
// Laid out in the eye's own space: x right, y up, looking down -z, in meters.
import * as THREE from 'three';
import { WEAPONS } from '../../shared/packs';
import { gunWithParts } from './gunBuild';
import type { Dress } from './pedDress';
import { type HoldInfo, holdInfo } from './weaponPose';

export type Grip = HoldInfo['grip'] | 'fists';

/** Where the gun hand rests (the grip, the model's origin), how the model's turned (pitch up, yaw
 *  inward, roll), and where each elbow sits (off the bottom of the view). */
interface Pose { at: [number, number, number]; pitch: number; yaw: number; roll: number }
const POSES: Record<Grip, Pose> = {
  pistol: { at: [0.11, -0.12, -0.34], pitch: 0.02, yaw: 0.04, roll: 0 },
  long: { at: [0.15, -0.15, -0.42], pitch: 0.03, yaw: 0.03, roll: 0 },
  hip: { at: [0.14, -0.15, -0.32], pitch: 0.06, yaw: 0.05, roll: 0 },
  shoulder: { at: [0.15, -0.08, -0.22], pitch: 0.01, yaw: 0.02, roll: 0 },
  stab: { at: [0.15, -0.14, -0.38], pitch: 0.35, yaw: 0.25, roll: -0.25 },
  blade: { at: [0.17, -0.17, -0.38], pitch: 1.05, yaw: 0.35, roll: -0.35 },
  bat: { at: [0.2, -0.2, -0.4], pitch: 0.9, yaw: -0.3, roll: -0.4 },
  throw: { at: [0.15, -0.13, -0.36], pitch: 0.2, yaw: 0.1, roll: 0 },
  fists: { at: [0.16, -0.15, -0.4], pitch: 0.3, yaw: 0, roll: 0 },
};
/** The elbows: right and left, low and a little behind the hands. */
const ELBOW_R = new THREE.Vector3(0.2, -0.3, -0.26), ELBOW_L = new THREE.Vector3(-0.12, -0.3, -0.3);
/** The left fist's rest when there's no gun to hold (fists, a blade, a throw). */
const FIST_L = new THREE.Vector3(-0.11, -0.14, -0.42);
/** The left hand down at your side, out of the bottom of the view (a handgun held in one hand). */
const LEFT_DOWN = new THREE.Vector3(-0.12, -0.36, -0.26);
/** A sleeve's thickness, a hand's box (across, tall, along) (m): blocky, like the people. */
const SLEEVE = 0.06, HAND: [number, number, number] = [0.055, 0.07, 0.085];

const box = new THREE.BoxGeometry(1, 1, 1);
const mats = new Map<string, THREE.MeshLambertMaterial>();
const mat = (c: string) => mats.get(c) ?? mats.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c)!;
const tmp = new THREE.Vector3(), mid = new THREE.Vector3();

/** One arm: a sleeve box from the elbow to the wrist, and a hand box on its end. */
class Arm {
  readonly sleeve = new THREE.Mesh(box);
  readonly hand = new THREE.Mesh(box);
  constructor(parent: THREE.Object3D) {
    this.hand.scale.set(...HAND);
    parent.add(this.sleeve, this.hand);
  }
  dress(sleeve: string, skin: string): void { this.sleeve.material = mat(sleeve); this.hand.material = mat(skin); }
  set visible(v: boolean) { this.sleeve.visible = this.hand.visible = v; }
  /** Runs from `elbow` to `hand` (eye space). */
  reach(elbow: THREE.Vector3, hand: THREE.Vector3): void {
    tmp.subVectors(hand, elbow);
    const len = Math.max(0.01, tmp.length() - HAND[2] * 0.45);
    mid.copy(elbow).addScaledVector(tmp, (len / 2) / tmp.length());
    this.sleeve.position.copy(mid);
    this.sleeve.lookAt(mid.clone().add(tmp));
    this.sleeve.scale.set(SLEEVE, SLEEVE, len);
    this.hand.position.copy(hand);
    this.hand.quaternion.copy(this.sleeve.quaternion);
  }
}

/** The rig: `root` moves as a whole (sway, kick, dips); `gun` holds the model, turned to point down
 *  -z; the arms follow the gun's grip and support points each frame. */
export class FpRig {
  readonly root = new THREE.Group();
  /** The pose's own frame, under `root`: the gun hand at its origin. */
  readonly hand = new THREE.Group();
  readonly gun = new THREE.Group();
  /** A quick flash at the muzzle on a shot. */
  readonly flash = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  grip: Grip = 'fists';
  pose: Pose = POSES.fists;
  /** The muzzle and the other hand's hold, in the gun's own space (null: none). */
  muzzle: THREE.Vector3 | null = null;
  support: THREE.Vector3 | null = null;
  /** How long the model is (m): what a reload tips down, a swing swings. */
  length = 0;
  private right: Arm;
  private left: Arm;
  private key = '';
  private dressKey = '';

  constructor() {
    this.root.add(this.hand);
    this.hand.add(this.gun);
    this.right = new Arm(this.root);
    this.left = new Arm(this.root);
    this.flash.visible = false;
    this.gun.add(this.flash);
  }

  /** Your sleeves and skin, from your look (render/pedDress.ts). */
  dress(d: Dress): void {
    if (d.key === this.dressKey) return;
    this.dressKey = d.key;
    const tint = (v: string) => (v === 'skin' ? d.skin : d.colours[v] ?? (v.startsWith('#') ? v : d.colours.top));
    const sleeve = tint(d.top.fore);
    this.right.dress(sleeve, d.skin);
    this.left.dress(sleeve, d.skin);
  }

  /** Weapon `wi` in hand (-1: none) with `parts` fitted (item indices). */
  hold(wi: number, parts: readonly number[]): void {
    const key = `${wi}:${parts.join(',')}`;
    if (key === this.key) return;
    this.key = key;
    for (const c of [...this.gun.children]) if (c !== this.flash) this.gun.remove(c);
    const spec = wi >= 0 ? WEAPONS[wi] : undefined;
    this.muzzle = this.support = null;
    this.length = 0;
    if (!spec?.model || !(spec.size > 0)) { this.grip = 'fists'; this.pose = POSES.fists; return; }
    const model = gunWithParts(spec, parts);
    const meshes = new THREE.Box3(), all = new THREE.Box3().setFromObject(model);
    for (const o of model.children) if ((o as THREE.Mesh).isMesh) { const g = (o as THREE.Mesh).geometry; g.computeBoundingBox(); meshes.union(g.boundingBox!); }
    const info = holdInfo(spec, meshes);
    this.grip = info.grip;
    this.pose = POSES[info.grip];
    this.length = all.isEmpty() ? spec.size : all.max.x;
    if (!all.isEmpty()) this.muzzle = new THREE.Vector3(all.max.x, (meshes.min.y + meshes.max.y) / 2, (meshes.min.z + meshes.max.z) / 2);
    this.support = info.support;
    this.gun.add(model);
    this.flash.scale.setScalar(Math.min(0.16, 0.05 + this.length * 0.08));
    if (this.muzzle) this.flash.position.copy(this.muzzle).add(tmp.set(this.flash.scale.x * 0.4, 0, 0));
  }

  /** The model's x (along it) points down -z (into the view), its z to the right. */
  orient(pitch: number, yaw: number, roll: number): void {
    this.gun.rotation.set(0, Math.PI / 2, 0);
    this.hand.rotation.set(pitch, yaw, roll, 'YXZ');
  }

  /** The arms onto the hands: the right hand at the grip, the left at the support or its own fist
   *  (`leftAt`: where the left fist is, for fists and throws; `drop`: the left hand this far down off
   *  the gun, fetching a magazine; `cup`: how far the left hand has come up onto the gun, 0..1, from
   *  down out of view: a handgun takes both hands only aimed). */
  reach(leftAt: THREE.Vector3 | null, drop = 0, cup = 1): void {
    this.root.updateMatrixWorld(true);
    const inRoot = (p: THREE.Vector3, from: THREE.Object3D) => this.root.worldToLocal(from.localToWorld(p.clone()));
    this.right.visible = true;
    this.right.reach(ELBOW_R, inRoot(new THREE.Vector3(), this.hand));
    const twoHanded = this.support && cup > 0.01 && this.grip !== 'blade' && this.grip !== 'stab' && this.grip !== 'throw';
    this.left.visible = !!(twoHanded || leftAt);
    if (twoHanded) {
      const on = inRoot(this.support!, this.gun).add(tmp.set(-0.4 * drop, -drop, 0.3 * drop));
      this.left.reach(ELBOW_L, cup < 0.99 ? on.lerp(LEFT_DOWN, 1 - cup) : on);
    } else if (leftAt) this.left.reach(ELBOW_L, leftAt);
  }

  /** Hands on a ledge, a wall's top or a car's hood (a climb, vault or slide: fpWeapon.ts) where
   *  given, in eye space; what's held is out of sight meanwhile. */
  grab(left: THREE.Vector3 | null, right: THREE.Vector3 | null): void {
    this.gun.visible = false;
    this.left.visible = !!left;
    this.right.visible = !!right;
    if (left) this.left.reach(ELBOW_L, left);
    if (right) this.right.reach(ELBOW_R, right);
  }

  /** The left fist's rest, for a free left hand. */
  static readonly FIST_L = FIST_L;
}
