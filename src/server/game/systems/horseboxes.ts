// Horse trailers (a pack trailer's `stalls`): ride your horse up to a trailer's back and press Hitch,
// and it walks up the ramp and rides inside, wherever the trailer goes: hitched or standing, and
// stolen along with it. It's kept in the registry while it's in there (`stored`, `boxedIn` the
// trailer's VIN). Whistle and it comes back down the ramp, wherever the trailer is now.
import { VEHICLES, vehicleIndex } from '../../../shared/packs';
import { trailerCentre } from '../../../shared/sim/physics';
import type { Player, Vehicle } from '../entities';
import { removeVehicle, unseatPed } from '../factory';
import { newVin, type Registration } from '../vehicleRegistry';
import type { World } from '../world';
import { parkingFits } from '../ai/parking';
import { laneSpawn } from './spawnPoints';

/** How near the ramp a horse must be to walk up it (m), and slower than this (m/s). */
const RAMP = 3.5, STILL = 1.5;
/** How far off the trailer a whistled horse hears you (m). */
const HEARS = 160;

/** The horse trailer a vehicle is (standing) or tows (a rig): its stalls, and the foot of its ramp
 *  (just past the tail) facing out the back. */
interface Box { v: Vehicle; stalls: number; x: number; y: number; angle: number }

function box(v: Vehicle): Box | undefined {
  const rig = v.spec.trailer?.stalls ? v.spec : undefined;
  const as = v.spec.hitchAs ? VEHICLES[vehicleIndex(v.spec.hitchAs)] : undefined;
  if (rig) {
    const c = trailerCentre(v.body, v.spec, v.trailer), back = rig.trailer!.length / 2 + 0.8;
    return { v, stalls: rig.trailer!.stalls!, x: c.x - Math.cos(v.trailer) * back, y: c.y - Math.sin(v.trailer) * back, angle: v.trailer + Math.PI };
  }
  if (as?.trailer?.stalls) {
    const back = v.spec.length / 2 + 0.8;
    return { v, stalls: as.trailer.stalls, x: v.body.x - Math.cos(v.body.angle) * back, y: v.body.y - Math.sin(v.body.angle) * back, angle: v.body.angle + Math.PI };
  }
}

/** The VIN a trailer's horses ride under: a standing trailer's own, or the one its cab tows it as
 *  (the identity it keeps when it's unhitched, systems/hitching.ts). Made if it has none yet. */
function trailerVin(w: World, b: Box): string | undefined {
  if (!w.registry.get(b.v)) w.registry.registerSpawn(b.v);
  const r = w.registry.get(b.v);
  if (!r) return;
  if (!b.v.spec.trailer) return r.vin;
  r.freight ??= { vin: newVin(), owner: r.owner, color: b.v.color, hp: VEHICLES[vehicleIndex(b.v.spec.hitch!.wagon)].hp, taken: false, reported: false, disguised: false };
  return r.freight.vin;
}

/** The Hitch key, riding: walk the horse up the ramp of the trailer it's standing behind. */
export function loadHorse(w: World, pl: Player, horse: Vehicle): void {
  const rider = w.peds.get(pl.pid);
  if (!rider) return;
  let best: Box | undefined, bd = RAMP;
  for (const o of w.vehicles.values()) {
    if (o === horse || o.wrecked) continue;
    const b = box(o);
    const d = b ? Math.hypot(b.x - horse.body.x, b.y - horse.body.y) : Infinity;
    if (b && d < bd) { bd = d; best = b; }
  }
  if (!best) { w.notify('info', 'Ride up to the back of a horse trailer to load your horse.', pl); return; }
  if (Math.hypot(horse.body.vx, horse.body.vy) > STILL) { w.notify('info', 'Stop first.', pl); return; }
  const r = w.registry.get(horse);
  if (!r || r.owner !== 'player:' + pl.ownerKey) { w.notify('info', 'Only your own horse goes in the trailer.', pl); return; }
  const vin = trailerVin(w, best);
  if (!vin) return;
  if (w.registry.boxed(vin).length >= best.stalls) { w.notify('info', 'The trailer\'s full.', pl); return; }
  unseatPed(w, rider, true);
  removeVehicle(w, horse, true);
  Object.assign(r, { stored: true, boxedIn: vin, at: { x: best.x, y: best.y } });
  const n = w.registry.boxed(vin).length;
  w.notify('info', `Your horse walks up the ramp. ${n} of ${best.stalls} stalls taken.`, pl);
}

/** The whistle, with no horse about: one of yours riding in a trailer nearby comes down its ramp
 *  (and on to you, systems/mounts.ts). Its trailer gone for good, it's back where it was loaded. */
export function unboxHorse(w: World, pl: Player): Vehicle | undefined {
  const mine = [...w.registry.owned('player:' + pl.ownerKey) ?? []].filter((r) => r.boxedIn);
  const p = w.peds.get(pl.pid);
  if (!mine.length || !p) return;
  const at = w.pedPos(p);
  for (const r of mine) {
    const b = liveBox(w, r.boxedIn!);
    if (!b) {
      if (!w.registry.trailerExists(r.boxedIn!)) release(r);
      continue;
    }
    if (Math.hypot(b.x - at.x, b.y - at.y) > HEARS) continue;
    Object.assign(r, { at: { x: b.x, y: b.y }, angle: b.angle });
    release(r);
    const v = w.registry.show(r);
    v.persistent = true;
    v.owner = pl.id;
    pl.mount = v.id;
    return v;
  }
}

/** How far off a horse brought out of storage comes around the corner (m), out of sight. */
const FETCH: [number, number] = [45, 80];

/** The whistle, with no horse about and none in a trailer within earshot: one of yours kept in
 *  storage (put away by the city's restart, server/reset.ts, or never out in this room yet,
 *  systems/carDelivery.ts ensureOwned), or riding in a trailer that's in storage itself, comes around
 *  a corner out of sight and on to you (systems/mounts.ts), free. `model`: that kind (the phone's
 *  Cars app picking one). */
export function storedHorse(w: World, pl: Player, model?: string): Vehicle | undefined {
  const p = w.peds.get(pl.pid);
  if (!p) return;
  const horses = [...w.registry.owned('player:' + pl.ownerKey) ?? []].filter((x) => x.stored && !x.taken && !x.holder && x.impoundBay === undefined && (!model || x.model === model) &&
    !!VEHICLES.find((s) => s.id === x.model)?.comesWhenCalled && !(x.boxedIn && liveBox(w, x.boxedIn)));
  const at = w.pedPos(p);
  // The last horse put away answers first, even after rejoining without a live mount id.
  const r = horses.sort((a, b) => (b.stable?.order ?? 0) - (a.stable?.order ?? 0))[0];
  const barn = r?.stable && w.stables.barns.get(r.stable.place)?.room;
  // Inside the barn, bring it out into a clear section of the aisle, never through
  // the boards or on top of someone else's mount. Outside use the normal road approach.
  let s: { x: number; y: number; angle: number } | null = null;
  if (barn && Math.abs((at.x - barn.x) * barn.out.x + (at.y - barn.y) * barn.out.y) < 6.5 &&
      Math.abs((at.x - barn.x) * barn.along.x + (at.y - barn.y) * barn.along.y) < 13) {
    const { along } = barn, spec = VEHICLES[vehicleIndex(r.model)];
    for (const offset of [0, -4, 4, -8, 8]) {
      const spot = { x: barn.x + along.x * offset, y: barn.y + along.y * offset, angle: Math.atan2(along.y, along.x) };
      if (Math.hypot(spot.x - at.x, spot.y - at.y) > 2 && parkingFits(w, spec, spot, r)) { s = spot; break; }
    }
  }
  // A single random lane search can miss every clear road in a busy block.
  if (r && !s) s = laneSpawn(w, at.x, at.y, FETCH[0], FETCH[1], at);
  for (let retry = 0; r && !s && retry < 4; retry++) s = laneSpawn(w, at.x, at.y, FETCH[0], FETCH[1], at);
  if (!r || !s) return;
  w.registry.clearParking(r);
  Object.assign(r, { at: { x: s.x, y: s.y }, angle: s.angle });
  release(r);
  const v = w.registry.show(r);
  v.persistent = true;
  v.owner = pl.id;
  pl.mount = v.id;
  return v;
}

function release(r: Registration): void {
  delete r.boxedIn;
  delete r.stored;
}

/** The trailer in the world with this VIN, standing or behind its cab. */
function liveBox(w: World, vin: string): Box | undefined {
  for (const o of w.vehicles.values()) {
    const r = w.registry.get(o);
    if (r && (r.vin === vin && o.spec.hitchAs || r.freight?.vin === vin && o.spec.trailer)) return box(o);
  }
}
