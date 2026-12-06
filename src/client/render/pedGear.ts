// What a ped wears that shows: a backpack on the back, a rig on the chest (packs ItemSpec.container),
// each drawn with the item's own model (ItemSpec.model, its inventory picture) hung flush against the
// body, its top at the shoulders. Players' come in their ped rows (protocol WORN_PACK); people in
// the street carry the bag their look gives some of them (PedSpec.look.pack), picked by id.
import * as THREE from 'three';
import { hash32 } from '../../shared/math';
import { ITEMS, PEDS } from '../../shared/packs';
import { WORN_PACK } from '../../shared/protocol';
import type { PedView } from './pedMesh';
import { modelBounds, weaponModel } from './weaponMesh';

/** The body's back and chest (ped units: x forward) and where the shoulders are. */
const BACK = -0.15, CHEST = 0.15, SHOULDERS = 1.49;

const byId = new Map<string, number>();
const itemIndex = (id: string): number => {
  if (!byId.size) ITEMS.forEach((it, i) => byId.set(it.id, i));
  return byId.get(id) ?? -1;
};

/** The worn code for someone in the street: their look's bag, if they carry one (0: nothing). */
export function npcWorn(id: number, arch: number): number {
  const look = PEDS[arch]?.look;
  if (!look?.pack?.length) return 0;
  const h = hash32(id + 911);
  if ((h >>> 0) % 1000 >= (look.packChance ?? 0) * 1000) return 0;
  const i = itemIndex(look.pack[(hash32(h + 3) >>> 0) % look.pack.length]);
  return i < 0 ? 0 : (i + 1) * WORN_PACK;
}

/** Hangs what's worn on the ped (a worn code: rig + 1, plus backpack + 1 times WORN_PACK). The
 *  backpack gives way to a weapon's own pack (the flamethrower's tanks). */
export function setPedGear(v: PedView, code: number, s: number): void {
  if (v.gearCode !== code) {
    v.gearCode = code;
    if (!v.gear) { v.gear = new THREE.Group(); v.body.add(v.gear); }
    v.gear.clear();
    const rig = (code % WORN_PACK) - 1, pack = Math.floor(code / WORN_PACK) - 1;
    if (rig >= 0) hang(v.gear, rig, true, s, v.bag ?? 1);
    if (pack >= 0) hang(v.gear, pack, false, s, v.bag ?? 1);
  }
  const back = v.gear?.getObjectByName('back');
  if (back) back.visible = !v.pack.children.length;
}

/** `k`: the bag against the body (PedView.bag: a child's schoolbag is big on them). */
function hang(into: THREE.Group, i: number, front: boolean, s: number, k: number): void {
  const spec = ITEMS[i];
  if (!spec?.model) return;
  const key = `item:${spec.id}`;
  const b = modelBounds(key, spec.model);
  const m = weaponModel(key, spec.model);
  m.name = front ? 'front' : 'back';
  m.scale.setScalar(s * k);
  // The model faces you (+z): turned to face away from the body, its back face against it.
  m.rotation.y = front ? Math.PI / 2 : -Math.PI / 2;
  const across = (b.min.x + b.max.x) / 2, sk = s * k;
  m.position.set(front ? CHEST * s - b.min.z * sk : BACK * s + b.min.z * sk, SHOULDERS * s - b.max.y * sk, (front ? across : -across) * sk);
  into.add(m);
}
