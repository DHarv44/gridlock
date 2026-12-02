// Having your car brought to you (the call button on foot, or the phone's Cars app): one of your own
// road vehicles, wherever it's parked or stored, is dropped off in a parking space near you a little
// later. Not one someone's in, that's wrecked, burning or being towed, and not while you're wanted.
import { VEHICLES } from '../../../shared/packs';
import { emptyControls, newBody } from '../../../shared/sim/physics';
import { parkingFits } from '../ai/parking';
import { removeVehicle, spawnVehicle } from '../factory';
import type { Player } from '../entities';
import type { Registration } from '../vehicleRegistry';
import type { World } from '../world';

/** Seconds from the call till it's there; seconds before you can call again. */
const ON_ITS_WAY = 12, AGAIN = 30;
/** It's dropped off in a space this far from you (m), the nearest free one. */
const NEAR = 10, FAR = 90;
/** Already this close: it's just there, no need to bring it. */
const HERE = 40;

interface Order { pl: Player; vin: string; at: number }
const orders = new WeakMap<World, Order[]>();

/** Free to be moved: not taken, held, towed, wrecked, burning or with anyone in it. */
export function canDeliver(w: World, r: Registration): boolean {
  const car = w.registry.liveVehicle(r.vin);
  return !r.taken && !r.holder && r.towReservation === undefined && !car?.towedBy &&
    !car?.wrecked && !(car && (car.burning >= 0 || car.seats.some(Boolean)));
}

/** On joining: every car your character owns (its garage) has a registration in this room, kept in
 *  storage, so a new room or one whose save was lost still has them to bring you. */
export function ensureOwned(w: World, pl: Player): void {
  const owner = 'player:' + pl.ownerKey;
  const have = new Map<string, number>();
  // A wreck still lying in the street isn't yours any more (an insurer's replacement needs its own).
  for (const r of w.registry.owned(owner) ?? []) if (!w.registry.liveVehicle(r.vin)?.wrecked) have.set(r.model, (have.get(r.model) ?? 0) + 1);
  for (const vi of pl.garage) {
    const spec = VEHICLES[vi];
    if (!spec) continue;
    const n = have.get(spec.id) ?? 0;
    if (n > 0) { have.set(spec.id, n - 1); continue; }
    // Registered, then put straight into storage: no car appears anywhere until it's called for.
    const car = spawnVehicle(w, vi, 1, 1, 0, -1, { owner });
    const record = w.registry.get(car);
    if (!record) { removeVehicle(w, car); continue; }
    w.registry.clearParking(record);
    record.stored = true;
    removeVehicle(w, car, true);
  }
}

/** Calls a car: `model` a vehicle type you own (the phone), or your latest one (the button). */
export function callCar(w: World, pl: Player, model?: number): void {
  const say = (text: string) => w.notify('info', text, pl);
  if (w.time < (pl.callT ?? 0)) return;
  const p = w.peds.get(pl.pid);
  if (!p || p.dead || p.vehicle) return;
  if ((orders.get(w) ?? []).some((o) => o.pl === pl)) { say('Your car is on its way.'); return; }
  pl.callT = w.time + 1.5;
  const owner = 'player:' + pl.ownerKey;
  const mine = [...w.registry.owned(owner) ?? []].filter((r) => {
    const spec = VEHICLES.find((s) => s.id === r.model);
    return spec?.movement === 'wheels' && !spec.trailer && r.impoundBay === undefined && (model === undefined || VEHICLES[model]?.id === r.model);
  });
  if (!mine.length) { say(model === undefined ? "You don't own a car to have brought." : "You don't own one of those."); return; }
  if (pl.wanted > 0) { say('Lose the cops first.'); return; }
  // The one you've had delivered last, or any that can be moved.
  const last = w.vehicles.get(pl.garageCar)?.vin;
  const free = mine.filter((r) => canDeliver(w, r));
  const r = free.find((x) => x.vin === last) ?? free[0];
  if (!r) { say('Your car is in use, wrecked or being towed.'); return; }
  const at = w.registry.location(r), pos = w.pedPos(p);
  if (!r.stored && Math.hypot(at.x - pos.x, at.y - pos.y) < HERE && w.registry.liveVehicle(r.vin)) { say(`Your ${VEHICLES.find((s) => s.id === r.model)!.name} is right here.`); return; }
  const list = orders.get(w) ?? [];
  list.push({ pl, vin: r.vin, at: w.time + ON_ITS_WAY });
  orders.set(w, list);
  pl.callT = w.time + AGAIN;
  say(`Your ${VEHICLES.find((s) => s.id === r.model)!.name} is on its way.`);
}

/** Each tick: drops off the cars whose time is up, in a space near whoever called them. */
export function updateDeliveries(w: World): void {
  const list = orders.get(w);
  if (!list?.length) return;
  orders.set(w, list.filter((o) => {
    if (w.time < o.at) return true;
    const r = w.registry.find(o.vin), p = w.peds.get(o.pl.pid);
    if (!r || !p || !w.players.has(o.pl.id) || !canDeliver(w, r)) return false;
    if (!dropOff(w, o.pl, r, w.pedPos(p))) w.notify('info', "There's nowhere to leave your car near you.", o.pl);
    return false;
  }));
}

function dropOff(w: World, pl: Player, r: Registration, pos: { x: number; y: number }): boolean {
  const spec = VEHICLES.find((s) => s.id === r.model)!;
  const spaces = w.city.parking
    .map((s) => ({ s, d: Math.hypot(s.x - pos.x, s.y - pos.y) }))
    .filter((c) => c.d > NEAR && c.d < FAR)
    .sort((a, b) => a.d - b.d);
  for (const { s } of spaces) {
    const pose = newBody(s.x, s.y, s.angle);
    if (w.statics.resolveObb(pose, spec.length / 2, spec.width / 2) || !parkingFits(w, spec, pose, r, undefined, true)) continue;
    w.registry.clearParking(r);
    const car = w.registry.show(r);
    Object.assign(car.body, pose);
    car.trailer = car.turret = pose.angle;
    car.ctl = emptyControls();
    car.spot = -1;
    car.owner = pl.id;
    car.persistent = true;
    r.at = { x: pose.x, y: pose.y };
    r.parked = { ...r.at };
    r.angle = pose.angle;
    pl.garageCar = car.id;
    w.notify('info', `Your ${spec.name} is parked nearby.`, pl);
    return true;
  }
  return false;
}
