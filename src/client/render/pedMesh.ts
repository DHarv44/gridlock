// Box-built pedestrians with walk / aim / down / dead poses, coloured from the archetype look.
// Body (torso, belt, head, hair/hat), each limb (with hand/shoe) are merged vertex-coloured meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { visibleHair, WOMENS_HAIR } from '../../shared/packs/hairstyles';
import { hash32 } from '../../shared/math';
import { CHARACTER_LOOKS, type CharLook, HAIR, PEDS, SHOES, WEAPONS } from '../../shared/packs';
import { WORLD } from '../../shared/world/worldSpec';
import { FORE, handOf, POLE_L, POLE_R, reach, relax, SHOULDER_L, SHOULDER_R, UPPER } from './armIk';
import { weaponGlb } from './models';
import { dancing, lapDancing, poleDancing, sitting } from './pedPoses';
import { weaponModel } from './weaponMesh';
import { type HoldInfo, holdInfo, makePose, type Pose, weaponPose } from './weaponPose';

/** How large people are drawn against life (WorldSpec.pedScale; larger than life so they read from
 *  the air). The world is installed before any render code loads. */
const S = WORLD.pedScale ?? 1.55;
/** A ped model's own scale, for anything sizing a ped relative to life (riders, seats). */
export const PED_S = S;
/** Hip to knee, in the model's own (life-size) metres. */
const KNEE = 0.42;

function cbox(w: number, h: number, d: number, x: number, y: number, z: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w * S, h * S, d * S).translate(x * S, y * S, z * S).toNonIndexed();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// Active models share parts. Keep a small set of recently released parts for people re-entering view.
interface Part { key: string; geometry: THREE.BufferGeometry; users: number }
const geoCache = new Map<string, Part>();
const idleParts = new Set<Part>();
const MAX_IDLE_PARTS = 64;
function cached(key: string, make: () => THREE.BufferGeometry[]): Part {
  let part = geoCache.get(key);
  if (!part) {
    part = { key, geometry: mergeGeometries(make())!, users: 0 };
    geoCache.set(key, part);
  }
  part.users++;
  idleParts.delete(part);
  return part;
}

function release(part: Part): void {
  if (--part.users > 0) return;
  idleParts.add(part);
  if (idleParts.size > MAX_IDLE_PARTS) {
    const oldest = idleParts.values().next().value!;
    idleParts.delete(oldest);
    geoCache.delete(oldest.key);
    oldest.geometry.dispose();
  }
}

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

export interface PedView {
  dispose(): void;
  root: THREE.Group;
  body: THREE.Group;
  /** Thighs, hung from the hips; each shin (with its foot) hangs from its knee, bending back (z < 0). */
  legL: THREE.Mesh; legR: THREE.Mesh;
  shinL: THREE.Mesh; shinR: THREE.Mesh;
  /** Upper arms, hung from the shoulders; each forearm (with its hand) hangs from its elbow. */
  armL: THREE.Mesh; armR: THREE.Mesh;
  foreL: THREE.Mesh; foreR: THREE.Mesh;
  /** Holds the weapon model in the hand (empty when unarmed). */
  gun: THREE.Group;
  /** How the held weapon is held (weaponPose.ts), and the pose it's in now (eased toward each
   *  frame's), when one is drawn. */
  hold?: HoldInfo | null;
  pose?: Pose;
  /** On the back: a weapon's pack (the flamethrower's fuel tanks), when it has one. */
  pack: THREE.Group;
  weapon: number;
  phase: number;
  deadT: number;
  hop: number;              // seconds left in a jump arc
  lookKey?: string;         // what the look was built from (players rebuild when it changes)
  /** The held weapon's muzzle in the gun's own space (setPedWeapon), where shots leave it. */
  muzzle?: THREE.Vector3 | null;
  /** Throwing a melee blow: seconds left of it, and which arm (fists alternate). */
  swingT?: number;
  swingSide?: number;
  /** Taking a blow: seconds left of the flinch, and the way it knocks them (in their own frame:
   *  forward x, sideways z). */
  flinchT?: number;
  flinchX?: number; flinchZ?: number;
  /** Stamping on someone down: seconds left of the stomp. */
  stompT?: number;
  /** Seconds into a dance, the move it's blending out of and which way round it turns into the
   *  next (pedPoses.ts). */
  danceT?: number;
  danceBlend?: number; danceWrap?: number;
  /** What's worn on the back and chest, and the worn code it was made for (pedGear.ts). */
  gear?: THREE.Group;
  gearCode?: number;
}

/** How long a melee blow's arm movement takes, a flinch from one, and a stomp (s). */
export const SWING_TIME = 0.24, FLINCH_TIME = 0.32, STOMP_TIME = 0.42;

interface Colours { skin: string; top: string; bottom: string; hat: string | null; hair: string; shoes: string; style: number }

/** Archetype peds pick from their look by id; saved characters use their chosen look. */
function colours(id: number, arch: number, playerColor: string | null, chosen?: CharLook): Colours {
  const look = PEDS[arch].look;
  const h = hash32(id);
  const pick = (arr: string[], salt: number) => arr[(hash32(h + salt) >>> 0) % arr.length];
  const shoes = pick(SHOES, 7);
  if (chosen) {
    const L = CHARACTER_LOOKS;
    return { skin: L.skin[chosen.skin], top: L.top[chosen.top], bottom: L.bottom[chosen.bottom], hat: L.hat[chosen.hat] || null, hair: L.hair[chosen.hair], shoes, style: chosen.hairStyle };
  }
  const skin = pick(look.skin, 1);
  // A bare outfit's bikini stands out against the skin (gold on tan, white on pale reads as nothing on).
  const cloth = (arr: string[], salt: number) => look.outfit === 'bare' ? apart(arr, hash32(h + salt) >>> 0, skin) : pick(arr, salt);
  return {
    skin, top: playerColor ?? cloth(look.top, 2), bottom: cloth(look.bottom, 3),
    hat: look.hat && (hash32(h + 4) % 100) / 100 < (look.hatChance ?? 0) ? pick(look.hat, 5) : null,
    // Only ever a woman (a stripper, ped pack `gender`): one of the women's styles.
    hair: pick(HAIR, 6), shoes,
    style: PEDS[arch].gender === 'female' ? WOMENS_HAIR[(hash32(h + 8) >>> 0) % WOMENS_HAIR.length] : hash32(h + 8) % 3 === 0 ? 1 : 0,
  };
}

/** The first colour of `arr` from `start` far enough from `skin` to tell apart (RGB distance). */
function apart(arr: string[], start: number, skin: string): string {
  const s = new THREE.Color(skin), c = new THREE.Color();
  for (let i = 0; i < arr.length; i++) {
    const hex = arr[(start + i) % arr.length];
    c.set(hex);
    if (Math.hypot(c.r - s.r, c.g - s.g, c.b - s.b) > 0.35) return hex;
  }
  return arr[start % arr.length];
}

export function makePed(id: number, arch: number, playerColor: string | null, chosen?: CharLook): PedView {
  const look = PEDS[arch].look;
  const h = hash32(id);
  const { skin, top, bottom, hat, hair, shoes, style } = colours(id, arch, playerColor, chosen);
  // A bare outfit (PedSpec.look.outfit): skin where the sleeves, shirt and trousers would be.
  const bare = !chosen && look.outfit === 'bare';
  const shirt = bare ? skin : top, legs = bare ? skin : bottom, feet = bare ? top : shoes;
  const bodyGeo = cached(`b:${skin}:${top}:${bottom}:${hat}:${hair}:${style}:${bare}`, () => {
    const parts = [
      cbox(0.3, 0.26, 0.54, 0, 1.38, 0, shirt),        // chest / shoulders
      cbox(0.27, 0.38, 0.44, 0, 1.06, 0, shirt),       // waist
      // A bikini stands proud of the chest and waist all round, so it shows from above.
      ...(bare ? [cbox(0.34, 0.13, 0.58, 0, 1.36, 0, top), cbox(0.31, 0.15, 0.5, 0, 0.85, 0, bottom)] // top, briefs
        : [cbox(0.29, 0.07, 0.46, 0, 0.86, 0, '#2a2622'), cbox(0.28, 0.12, 0.44, 0, 0.84, 0, bottom)]), // belt, hips
      cbox(0.11, 0.08, 0.13, 0, 1.55, 0, skin),        // neck
      cbox(0.25, 0.27, 0.23, 0.01, 1.72, 0, skin),     // head
      cbox(0.011, 0.027, 0.032, 0.138, 1.745, -0.056, '#29221f'),
      cbox(0.011, 0.027, 0.032, 0.138, 1.745, 0.056, '#29221f'),
      cbox(0.038, 0.043, 0.033, 0.149, 1.705, 0, skin),
      cbox(0.011, 0.012, 0.052, 0.138, 1.66, 0, new THREE.Color(skin).multiplyScalar(0.48).getStyle()),
    ];
    if (hat) parts.push(cbox(0.3, 0.09, 0.27, 0, 1.88, 0, hat), cbox(0.12, 0.03, 0.25, 0.17, 1.84, 0, hat));
    for (const piece of visibleHair(style, !!hat)) parts.push(cbox(...piece, hair));
    return parts;
  });
  // Each leg a thigh, and the shin and foot hung from its knee (KNEE down).
  const legGeo = cached(`l:${legs}`, () => [cbox(0.17, KNEE + 0.02, 0.17, 0, -KNEE / 2, 0, legs)]);
  const shinGeo = cached(`s:${legs}:${feet}`, () => [cbox(0.16, 0.78 - KNEE, 0.16, 0, -(0.78 - KNEE) / 2, 0, legs), cbox(0.25, 0.09, 0.16, 0.04, 0.04 - (0.86 - KNEE), 0, feet)]);
  const armGeo = cached(`u:${shirt}`, () => [cbox(0.13, UPPER + 0.02, 0.13, 0, -UPPER / 2, 0, shirt)]);
  const foreGeo = cached(`f:${shirt}:${skin}`, () => [cbox(0.12, FORE - 0.06, 0.12, 0, -(FORE - 0.06) / 2, 0, shirt), cbox(0.11, 0.13, 0.11, 0, -FORE, 0, skin)]);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mesh = (part: Part) => {
    const m = new THREE.Mesh(part.geometry, mat);
    m.castShadow = true;
    body.add(m);
    return m;
  };
  mesh(bodyGeo);
  const legL = mesh(legGeo), legR = mesh(legGeo);
  legL.position.set(0, 0.86 * S, -0.11 * S); legR.position.set(0, 0.86 * S, 0.11 * S);
  const shin = (leg: THREE.Mesh) => {
    const m = new THREE.Mesh(shinGeo.geometry, mat);
    m.castShadow = true;
    m.position.set(0, -KNEE * S, 0);
    leg.add(m);
    return m;
  };
  const shinL = shin(legL), shinR = shin(legR);
  const armL = mesh(armGeo), armR = mesh(armGeo);
  armL.position.copy(SHOULDER_L).multiplyScalar(S); armR.position.copy(SHOULDER_R).multiplyScalar(S);
  const forearm = (arm: THREE.Mesh) => {
    const m = new THREE.Mesh(foreGeo.geometry, mat);
    m.castShadow = true;
    m.position.set(0, -UPPER * S, 0);
    arm.add(m);
    return m;
  };
  const foreL = forearm(armL), foreR = forearm(armR);
  const gun = new THREE.Group();
  gun.visible = false;
  body.add(gun);
  // The pack's frame sits against the back of the chest, its tanks from the belt to the shoulders.
  const pack = new THREE.Group();
  pack.position.set(-0.28 * S, 0.86 * S, 0);
  pack.scale.setScalar(S);
  body.add(pack);
  const build = look.build ?? 1;
  body.scale.set(build, 1, build);
  const parts = [bodyGeo, legGeo, shinGeo, armGeo, foreGeo];
  return { root, body, legL, legR, shinL, shinR, armL, armR, foreL, foreR, gun, pack, weapon: -1, phase: (h % 100) / 16, deadT: 0, hop: 0,
    dispose() { root.removeFromParent(); for (const part of parts.splice(0)) release(part); } };
}

export function setPedWeapon(v: PedView, wi: number): void {
  if (v.weapon === wi) return;
  v.weapon = wi;
  const spec = wi >= 0 ? WEAPONS[wi] : null;
  v.gun.clear();
  v.pack.clear();
  if (spec && weaponGlb(`${spec.id}_pack`)) v.pack.add(weaponModel(`${spec.id}_pack`, []));
  v.gun.visible = !!spec?.model && spec.size > 0;
  v.hold = null;
  v.pose = undefined; // a new weapon starts straight in its own pose
  if (!spec?.model || !v.gun.visible) return;
  // The ped is drawn larger than life (S), so its weapon is too.
  const model = weaponModel(spec.id, spec.model);
  v.gun.add(model);
  v.gun.scale.setScalar(S);
  // The muzzle: the model's front tip (it points along +x), where shots leave it.
  const box = new THREE.Box3();
  model.traverse((o) => { if ((o as THREE.Mesh).geometry) { const g = (o as THREE.Mesh).geometry; g.computeBoundingBox(); box.union(g.boundingBox!); } });
  v.muzzle = box.isEmpty() ? null : new THREE.Vector3(box.max.x, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
  v.hold = holdInfo(spec, box);
}

/** Where a ped's held weapon's muzzle is in the world right now (the scene's x, height, y), or
 *  null when they hold nothing drawn. */
export function muzzleOf(v: PedView): THREE.Vector3 | null {
  if (!v.muzzle || !v.gun.visible || !v.root.visible) return null;
  v.root.updateMatrixWorld(true);
  return v.gun.localToWorld(v.muzzle.clone());
}

/** Hip height in the ped's own space (legs hang from here). */
export const HIP_H = 0.86 * S;

/** Seated astride a bike: leaning forward by `lean`, knees up to the pegs, hands on the bars (or the
 *  right arm out when shooting). The caller places the root so the hips land on the saddle. */
export function ridePed(v: PedView, lean: number, aiming: boolean): void {
  const b = v.body;
  v.deadT = 0;
  b.position.y = 0;
  b.rotation.set(0, 0, -lean);
  v.legL.rotation.z = v.legR.rotation.z = 1.3 + lean * 0.6;
  v.legL.rotation.x = -0.12; v.legR.rotation.x = 0.12;
  v.shinL.rotation.set(0, 0, -1.25); v.shinR.rotation.set(0, 0, -1.25); // shins down to the pegs
  relax(v.armL, v.foreL); relax(v.armR, v.foreR);
  v.armL.rotation.set(0.25, 0, 1.0 + lean * 0.8);
  v.armR.rotation.set(-0.25, 0, 1.0 + lean * 0.8);
  const gun = v.hold && v.gun.visible && v.hold.grip !== 'bat' && v.hold.grip !== 'blade' && v.hold.grip !== 'stab' && v.hold.grip !== 'throw';
  if (aiming && gun) {
    // One hand off the bars, pointing it ahead (the other keeps the bike going).
    TARGET.g.set(0.55, 1.42, 0.28); TARGET.q.identity(); TARGET.left = false;
    place(v, TARGET);
  } else gunInHand(v, 0);
}

/** This frame's pose for the weapon, before easing. */
const TARGET = makePose();
const inv = new THREE.Quaternion(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), other = new THREE.Vector3();

/** Puts the weapon at a pose (aim frame: the root's, whatever the body is doing) and bends the
 *  arms onto it: the gun hand on the grip, the other on its support when both hold it. */
function place(v: PedView, p: Pose): void {
  inv.copy(v.body.quaternion).invert();
  at.copy(p.g).applyQuaternion(inv);
  turn.copy(inv).multiply(p.q);
  v.gun.position.copy(at).multiplyScalar(S);
  v.gun.quaternion.copy(turn);
  reach(v.armR, v.foreR, SHOULDER_R, at, POLE_R);
  if (p.left && v.hold?.support) reach(v.armL, v.foreL, SHOULDER_L, other.copy(v.hold.support).applyQuaternion(turn).add(at), POLE_L);
}

/** Eases the held pose toward this frame's (`quick`: raising to fire or mid-blow), turns the body
 *  into it and places the weapon and arms. */
function holdWeapon(v: PedView, dt: number, target: Pose, quick: boolean): void {
  const p = v.pose ??= { g: target.g.clone(), q: target.q.clone(), yaw: target.yaw, left: target.left };
  const k = 1 - Math.exp(-dt * (quick ? 30 : 10));
  p.g.lerp(target.g, k);
  p.q.slerp(target.q, k);
  p.yaw += (target.yaw - p.yaw) * k;
  p.left = target.left;
  v.body.rotation.y = p.yaw;
  place(v, p);
}

/** The weapon in the gun hand wherever the arm is (down, dead, hands up, on the bars): pointing the
 *  body's way, tipped up by `pitch`. */
function gunInHand(v: PedView, pitch: number): void {
  if (!v.gun.visible) return;
  handOf(v.armR, v.foreR, v.gun.position, S);
  v.gun.rotation.set(0, 0, pitch);
}

/** Bare fists: both up in a guard, the striking one (swingSide) punching out and back. */
function punch(v: PedView, u: number): void {
  const out = Math.sin(Math.PI * u), side = (v.swingSide ?? 1) < 0 ? -1 : 1;
  for (const s of [1, -1]) {
    const t = s === side ? out : 0;
    other.set(0.22 + 0.42 * t, 1.3 + 0.15 * t, s * (0.22 - 0.12 * t));
    if (s > 0) reach(v.armR, v.foreR, SHOULDER_R, other, POLE_R);
    else reach(v.armL, v.foreL, SHOULDER_L, other, POLE_L);
  }
  // The punching shoulder drives forward.
  v.body.rotation.y = side * 0.3 * out;
}

/** Poses the ped for this frame. speed in m/s. */
export function animatePed(v: PedView, dt: number, speed: number, aiming: boolean, down: boolean, dead: boolean, busy: boolean, hands = false,
  pose: 'dance' | 'pole' | 'sit' | 'lap' | null = null): void {
  const b = v.body;
  relax(v.armL, v.foreL); relax(v.armR, v.foreR);
  if (dead || down) {
    v.deadT = Math.min(1, v.deadT + dt * 5);
    b.rotation.set(0, 0, -Math.PI / 2 * v.deadT);
    b.position.y = 0.3 * v.deadT;
    v.legL.rotation.z = v.legR.rotation.z = 0;
    v.shinL.rotation.set(0, 0, 0); v.shinR.rotation.set(0, 0, 0);
    v.armL.rotation.z = 0.5; v.armR.rotation.z = -0.3;
    gunInHand(v, 0);
    return;
  }
  v.deadT = 0;
  b.rotation.set(0, 0, 0); // (holding a weapon or throwing a blow turns it)
  b.position.set(0, busy ? -0.55 : 0, 0); // (a pole dance moves it round the pole)
  v.legL.rotation.x = v.legR.rotation.x = 0;
  v.phase += dt * Math.min(speed, 8) * 2.1;
  const swing = Math.min(1, speed / 2) * 0.7;
  const s = Math.sin(v.phase) * swing;
  v.legL.rotation.z = s; v.legR.rotation.z = -s;
  // Each knee bends as its leg swings through from behind.
  const knee = swing / 0.7;
  v.shinL.rotation.set(0, 0, -knee * (0.1 + 0.9 * Math.max(0, -Math.sin(v.phase - 0.7))));
  v.shinR.rotation.set(0, 0, -knee * (0.1 + 0.9 * Math.max(0, Math.sin(v.phase - 0.7))));
  // Kneeling at work (a medic over someone): one knee down, the other foot planted.
  if (busy) { v.legL.rotation.z = 1.2; v.shinL.rotation.z = -1.5; v.legR.rotation.z = -0.2; v.shinR.rotation.z = -1.35; }
  // Arms swing with the stride, each elbow bending more as it comes forward.
  v.armL.rotation.z = -s; v.armR.rotation.z = s;
  v.foreL.rotation.z = 0.12 + Math.max(0, -s) * 0.6; v.foreR.rotation.z = 0.12 + Math.max(0, s) * 0.6;
  if (pose) {
    gunInHand(v, 0);
    if (pose === 'dance') dancing(v, dt); else if (pose === 'pole') poleDancing(v, dt, S); else if (pose === 'lap') lapDancing(v, dt); else sitting(v);
    return;
  }
  if (hands) {
    // Held up: both hands raised, a little forward and apart.
    v.armL.rotation.set(-0.25, 0, 2.75); v.armR.rotation.set(0.25, 0, 2.75);
    v.foreL.rotation.z = v.foreR.rotation.z = 0;
    gunInHand(v, Math.PI / 2);
    return;
  }
  const blowing = !!v.swingT && v.swingT > 0;
  if (blowing) v.swingT = Math.max(0, v.swingT! - dt);
  const u = blowing ? 1 - v.swingT! / SWING_TIME : null;
  if (v.hold && v.gun.visible) holdWeapon(v, dt, weaponPose(v.hold, aiming, s, u, TARGET), aiming || u !== null);
  else if (u !== null) punch(v, u);
  if (v.stompT && v.stompT > 0) { v.stompT = Math.max(0, v.stompT - dt); stomping(v, 1 - v.stompT / STOMP_TIME); }
  if (v.flinchT && v.flinchT > 0) { v.flinchT = Math.max(0, v.flinchT - dt); flinching(v, 1 - v.flinchT / FLINCH_TIME); }
}

/** A boot raised and brought down hard: the right leg comes up in front, slams down, the body
 *  dropping onto it (`u` 0..1 through it). */
function stomping(v: PedView, u: number): void {
  const up = u < 0.5 ? Math.sin((u / 0.5) * Math.PI / 2) : u < 0.62 ? 1 - (u - 0.5) / 0.12 : 0;
  v.legR.rotation.z = 1.15 * up; v.legL.rotation.z = -0.15 * up;
  const drop = u >= 0.55 && u < 0.85 ? Math.sin(((u - 0.55) / 0.3) * Math.PI) : 0;
  v.body.rotation.z = -0.12 * up - 0.18 * drop;
  v.body.position.y -= 0.07 * drop;
  // Arms out a little for balance.
  v.armL.rotation.x = -0.35 * up; v.armR.rotation.x = 0.35 * up;
}

/** Rocked by a blow: snapped away the way it came, then back upright. */
function flinching(v: PedView, u: number): void {
  const k = (u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82) * 0.42;
  v.body.rotation.z -= (v.flinchX ?? 0) * k;
  v.body.rotation.x += (v.flinchZ ?? 0) * k;
}
