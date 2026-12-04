// A gun with its fitted parts (docs/PLAN.md section O): the gun's model, each part's model hung at
// its slot (render/gunAnchors.ts), a muzzle part pushed out past a longer barrel, and a finish's
// colour over the gun's metal and polymer. `shop` for the lit look (the gunsmith screen, the gun
// shop), else the street's cheap one.
import * as THREE from 'three';
import { ITEMS, type WeaponSpec } from '../../shared/packs';
import { slotSpots } from './gunAnchors';
import { weaponModel } from './weaponMesh';

/** Looks a finish doesn't cover: glass, the red of a laser or a mag's base, wood, cloth, brass. */
const KEEP = new Set(['glass', 'red', 'wood', 'cloth', 'brass']);
const tinted = new Map<string, THREE.Material>();

/** `m` in finish colour `tint` (made once per material and colour). */
function tintOf(m: THREE.Material, tint: string): THREE.Material {
  const key = `${m.uuid}:${tint}`;
  let out = tinted.get(key);
  if (!out) {
    out = m.clone();
    (out as THREE.MeshStandardMaterial).color?.set(tint);
    tinted.set(key, out);
  }
  return out;
}

/** Gun `w` with `parts` (item indices) fitted. */
export function gunWithParts(w: WeaponSpec, parts: readonly number[] = [], shop = false): THREE.Group {
  const g = weaponModel(w.id, w.model ?? [], shop);
  if (!parts.length) return g;
  const spots = slotSpots(w);
  const tint = parts.map((i) => ITEMS[i]?.part?.tint).find(Boolean);
  // A barrel part makes the gun longer: the muzzle's part goes on its end.
  const barrel = parts.find((i) => ITEMS[i]?.part?.slot === 'barrel');
  const reach = barrel !== undefined ? Math.max(0, ...(ITEMS[barrel].part!.model ?? []).map((p) => p.x[1])) : 0;
  for (const i of parts) {
    const it = ITEMS[i], part = it?.part, spot = part && spots[part.slot];
    if (!part?.model || !spot || part.tint) continue;
    const m = weaponModel(`part:${it.id}`, part.model, shop);
    m.position.set(spot.at[0] + (part.slot === 'muzzle' ? reach : 0), spot.at[1], spot.at[2]);
    g.add(m);
  }
  if (tint) g.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh && !KEEP.has(mesh.name)) mesh.material = tintOf(mesh.material as THREE.Material, tint); });
  return g;
}
