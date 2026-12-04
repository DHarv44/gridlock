// Where each of a gun's part slots is on its model (packs/partTypes.ts GunSlot), in the model's own
// space (x toward the muzzle, y up, z to the right): the pack's `at` where it gives one, else read
// off the model's shape. The muzzle and barrel at the tip, the stock at the back, the grip the
// lowest point of the rear half, the magazine at its foot (a handgun's) or just ahead of it, an
// optic on top over the action, the underbarrel and laser out under the front. The gunsmith screen's
// markers sit here (`mark`) and fitted parts hang here (`at`; render/gunBuild.ts).
import * as THREE from 'three';
import { PART_SLOTS, type PartSlot, type WeaponSpec } from '../../shared/packs';
import { weaponModel } from './weaponMesh';

export type Pt = [number, number, number];
export interface SlotSpot { at: Pt; mark: Pt }

const cache = new Map<string, Partial<Record<PartSlot, SlotSpot>>>();

/** Every triangle of the model as its extent: [x0, x1, y0, y1, z1] in turn (a long box's side has
 *  no corners in the middle of it, so it's the triangles, not the points, that say what's where). */
function triangles(w: WeaponSpec): number[] {
  const out: number[] = [], v = new THREE.Vector3();
  weaponModel(w.id, w.model ?? [], true).traverse((o) => {
    const geo = (o as THREE.Mesh).geometry, pos = geo?.getAttribute('position');
    if (!pos) return;
    const idx = geo.getIndex(), n = idx ? idx.count : pos.count;
    for (let k = 0; k + 2 < n; k += 3) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(pos, idx ? idx.getX(k + j) : k + j);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z1 = Math.max(z1, v.z);
      }
      out.push(x0, x1, y0, y1, z1);
    }
  });
  return out;
}

/** The slots of gun `w`, where they are on its model. */
export function slotSpots(w: WeaponSpec): Partial<Record<PartSlot, SlotSpot>> {
  const hit = cache.get(w.id);
  if (hit) return hit;
  const ts = triangles(w), out: Partial<Record<PartSlot, SlotSpot>> = {};
  cache.set(w.id, out);
  if (!ts.length || !w.parts) return out;
  let x0 = Infinity, x1 = -Infinity;
  for (let k = 0; k < ts.length; k += 5) { x0 = Math.min(x0, ts[k]); x1 = Math.max(x1, ts[k + 1]); }
  const len = x1 - x0;
  /** The model between x = a and b: its lowest and highest points, its right side, and the middle. */
  const band = (a: number, b: number) => {
    let lo = Infinity, hi = -Infinity, right = 0;
    for (let k = 0; k < ts.length; k += 5) {
      if (ts[k + 1] < a || ts[k] > b) continue;
      lo = Math.min(lo, ts[k + 2]); hi = Math.max(hi, ts[k + 3]); right = Math.max(right, ts[k + 4]);
    }
    return lo > hi ? { lo: 0, hi: 0, right: 0, mid: 0 } : { lo, hi, right, mid: (lo + hi) / 2 };
  };
  const slice = Math.max(0.012, len * 0.03);
  const tip = band(x1 - slice, x1), rear = band(x0, x0 + slice);
  // The grip: the lowest point of the rear half (where a triangle reaching lowest there is).
  let gx = x0, gy = Infinity;
  for (let k = 0; k < ts.length; k += 5) {
    const mx = (ts[k] + ts[k + 1]) / 2;
    if (mx < x0 + len * 0.5 && ts[k + 2] < gy) { gy = ts[k + 2]; gx = mx; }
  }
  const handgun = w.slot === 1 || len < 0.3;
  const opticX = gx + len * (handgun ? 0.15 : 0.14), magX = handgun ? gx : gx + len * 0.13;
  const top = band(opticX - 0.02, opticX + 0.02), under = band(x0 + len * 0.74, x0 + len * 0.8), mag = band(magX - 0.015, magX + 0.015);
  const laserX = x0 + len * (handgun ? 0.75 : 0.7), laser = band(laserX - 0.02, laserX + 0.02);
  const spots: Record<PartSlot, SlotSpot> = {
    optic: { at: [opticX, top.hi, 0], mark: [opticX, top.hi + 0.02, 0] },
    muzzle: { at: [x1, tip.mid, 0], mark: [x1 + 0.02, tip.mid, 0] },
    barrel: { at: [x1, tip.mid, 0], mark: [x1 - len * 0.14, band(x1 - len * 0.16, x1 - len * 0.12).mid, 0] },
    underbarrel: { at: [x0 + len * 0.77, under.lo, 0], mark: [x0 + len * 0.77, under.lo - 0.02, 0] },
    magazine: { at: [magX, mag.lo, 0], mark: [magX, mag.lo - 0.02, 0] },
    stock: { at: [x0, rear.mid, 0], mark: [x0 - 0.02, rear.mid, 0] },
    grip: { at: [gx, gy + 0.085, 0], mark: [gx, gy + 0.03, 0] },
    laser: { at: [laserX, laser.mid, laser.right], mark: [laserX, laser.mid, laser.right] },
    skin: { at: [x0 + len / 2, 0, 0], mark: [x0 + len * 0.45, band(x0 + len * 0.43, x0 + len * 0.47).mid, 0] },
  };
  for (const s of PART_SLOTS) {
    const slot = w.parts[s];
    if (!slot) continue;
    out[s] = slot.at ? { at: [slot.at[0], slot.at[1], 0], mark: [slot.at[0], slot.at[1], 0] } : spots[s];
  }
  return out;
}
