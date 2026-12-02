// The items' verbs (packs ItemUse): eat or patch yourself up, fix a car, get into a parked car's
// trunk with its key, a set of picks, or a crowbar (forcing it is a crime if anyone sees).
import { ITEMS } from '../../../shared/packs';
import { hasTrunk } from '../../../shared/sim/kinds';
import { allFresh } from '../../../shared/sim/parts';
import type { Ped, Player, Vehicle } from '../entities';
import { crime } from '../systems/wanted';
import type { World } from '../world';
import { carried, find, holdsKey, isGun, itemsWhere, stowItem, takeOff } from './gear';
import { drop, roll } from './loot';

/** Uses one of the item `u`: what happened (shown to the player). */
export function useItem(w: World, pl: Player, p: Ped, u: number): string {
  const f = find(pl.gear, u);
  const s = f && !isGun(f.t) ? f.t : null;
  const spec = s && ITEMS[s.i];
  const use = spec?.use;
  if (!s || !spec) return 'Nothing there.';
  if (!use) return spec.key ? 'Walk up to its car: the key opens the trunk, and it\'s yours to drive.' : spec.container ? `${spec.name}: wear it to carry more.` : `${spec.name}: worth something to a fence.`;
  if ('heal' in use) {
    if (p.hp >= p.spec.hp) return "You're not hurt.";
    p.hp = Math.min(p.spec.hp, p.hp + use.heal);
    takeOff(pl.gear, u, 1);
    return `${spec.name}: +${use.heal} health`;
  }
  if ('repair' in use) {
    const v = repairable(w, p);
    if (!v) return 'Stand by a vehicle (or sit in it) to fix it.';
    if (!patchUp(v, use.repair, use.upTo)) return v.hp >= v.spec.hp && allFresh(v.parts) ? 'It doesn\'t need fixing.' : `That's as far as ${spec.name.toLowerCase()} goes: it needs a mechanic.`;
    takeOff(pl.gear, u, 1);
    return `Patched up the ${v.spec.name}.`;
  }
  return 'Use it on a parked car\'s trunk.';
}

/** The vehicle you're in, or the nearest you're standing by. */
function repairable(w: World, p: Ped): Vehicle | undefined {
  if (p.vehicle) return w.vehicles.get(p.vehicle);
  let best: Vehicle | undefined, bd = 3.5;
  w.vehiclesNear(p.body.x, p.body.y, bd, (v) => {
    const d = Math.hypot(v.body.x - p.body.x, v.body.y - p.body.y) - v.spec.width / 2;
    if (!v.wrecked && d < bd) { bd = d; best = v; }
  });
  return best;
}

/** Puts `share` back on the engine and each mechanical part still under `upTo` (none past it);
 *  whether there was anything it could do. */
function patchUp(v: Vehicle, share: number, upTo: number): boolean {
  const lift = (n: number) => (n < upTo ? Math.min(upTo, n + share) : n);
  const health = v.hp / v.spec.hp, p = v.parts;
  if (health >= upTo && p.radiator >= upTo && p.brakes >= upTo && p.steering >= upTo) return false;
  v.hp = lift(health) * v.spec.hp;
  p.radiator = lift(p.radiator); p.brakes = lift(p.brakes); p.steering = lift(p.steering);
  return true;
}

/** Trunks already gone through (VINs): each car's is worth opening once. */
const emptied = new WeakMap<World, Set<string>>();
const emptiedIn = (w: World) => { let s = emptied.get(w); if (!s) { s = new Set(); emptied.set(w, s); } return s; };

/** A parked car whose trunk `p` is standing at and could open (with a key or a tool they carry). */
export function trunkAt(w: World, pl: Player, p: Ped): Vehicle | null {
  if (p.vehicle || p.dead) return null;
  const done = emptiedIn(w);
  let found: Vehicle | null = null;
  w.vehiclesNear(p.body.x, p.body.y, 6, (v) => {
    if (found || v.wrecked || v.publicService || v.stationLot !== undefined || !hasTrunk(v.spec) || v.seats.some(Boolean)) return;
    if (v.owner === pl.id || w.registry.get(v)?.owner === 'player:' + pl.ownerKey || done.has(v.vin)) return;
    const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle), back = v.spec.length / 2 + 0.5;
    if (Math.hypot(v.body.x - c * back - p.body.x, v.body.y - s * back - p.body.y) > 1.4) return;
    if (holdsKey(pl.gear, v.vin) || openers(pl).length) found = v;
  });
  return found;
}

/** Your trunk tools, picks first. */
function openers(pl: Player) {
  const tools = itemsWhere(pl.gear, (t) => { const u = ITEMS[t.i].use; return !!u && 'open' in u; });
  return tools.sort((a, b) => Number((ITEMS[a.i].use as { open: string }).open !== 'pick') - Number((ITEMS[b.i].use as { open: string }).open !== 'pick'));
}

/** Opens the trunk: what happened. The finds go in your grids (what doesn't fit, on the ground). */
export function openTrunk(w: World, pl: Player, p: Ped, v: Vehicle): string {
  let how = 'with the key';
  if (!holdsKey(pl.gear, v.vin)) {
    const t = openers(pl)[0];
    if (!t) return 'You need its key, picks or a crowbar.';
    const tool = ITEMS[t.i], use = tool.use as { open: 'pick' | 'force'; breaks?: number };
    how = use.open === 'pick' ? 'picked the lock' : 'forced it';
    if (use.breaks && w.rng.next() < use.breaks) { takeOff(pl.gear, t.u, 1); how += ` (used up the ${tool.name.toLowerCase()})`; }
    if (use.open === 'force') crime(w, p, 'vehicleTheft', v.body.x, v.body.y);
  }
  emptiedIn(w).add(v.vin);
  const finds = roll(w.rng, 'trunk');
  if (!finds.length) return `Trunk of the ${v.spec.name}: ${how}. Nothing worth having.`;
  const names: string[] = [], spill = [];
  for (const f of finds) {
    const got = stowItem(carried(pl.gear), f.i, f.n, { gear: pl.gear });
    if (got) names.push(`${ITEMS[f.i].name}${got > 1 ? ' ×' + got : ''}`);
    if (got < f.n) spill.push({ i: f.i, n: f.n - got });
  }
  if (spill.length) drop(w, p.body.x, p.body.y, spill);
  return `Trunk of the ${v.spec.name}: ${how}. ${names.length ? names.join(', ') : 'No room on you'}${spill.length ? '; the rest is on the ground.' : '.'}`;
}
