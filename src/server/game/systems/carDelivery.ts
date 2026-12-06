// Having your car brought to you (the call button on foot, or the phone's Cars app): one of your own
// road vehicles, wherever it's parked or stored, is driven up by a valet to a parking space near you
// (systems/valet.ts), and you can watch it come on the map. Where no road or space can be found it's
// just dropped off a little later. Not one someone's in, that's wrecked, burning or being towed, and
// not while you're wanted.
import { VEHICLES } from '../../../shared/packs';
import { removeVehicle, spawnVehicle } from '../factory';
import type { Player } from '../entities';
import type { Registration } from '../vehicleRegistry';
import type { World } from '../world';
import { applyMods } from './carMods';
import { freeSpace, placeCar, startValet, stepValet, type Valet, valetAt } from './valet';

/** Seconds till a car that isn't driven up is left for you; seconds before you can call again. */
const ON_ITS_WAY = 12, AGAIN = 30;
/** Already this close: it's just there, no need to bring it. */
const HERE = 40;

interface Order { pl: Player; vin: string; at: number; valet?: Valet }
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
  // What the garage's done to them (paint and parts) comes with the character.
  applyMods(w, pl);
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
  const name = VEHICLES.find((s) => s.id === r.model)!.name;
  if (!r.stored && Math.hypot(at.x - pos.x, at.y - pos.y) < HERE && w.registry.liveVehicle(r.vin)) { say(`Your ${name} is right here.`); return; }
  const list = orders.get(w) ?? [];
  const valet = startValet(w, pl, r, pos) ?? undefined;
  list.push({ pl, vin: r.vin, at: w.time + ON_ITS_WAY, valet });
  orders.set(w, list);
  pl.callT = w.time + AGAIN;
  say(valet ? `Your ${name} is on its way. Watch for it on the map.` : `Your ${name} is on its way.`);
}

/** Each tick: valets driving up, and cars dropped off whose time is up. */
export function updateDeliveries(w: World): void {
  const list = orders.get(w);
  if (!list?.length) return;
  orders.set(w, list.filter((o) => {
    const r = w.registry.find(o.vin), p = w.peds.get(o.pl.pid);
    if (o.valet) {
      if (!r || !w.players.has(o.pl.id)) return false;
      const step = stepValet(w, o.pl, r, o.valet);
      if (step === 'parked') w.notify('info', `Your ${VEHICLES.find((s) => s.id === r.model)!.name} is parked nearby.`, o.pl);
      return step === 'going';
    }
    if (w.time < o.at) return true;
    if (!r || !p || !w.players.has(o.pl.id) || !canDeliver(w, r)) return false;
    const bay = freeSpace(w, r, w.pedPos(p));
    if (!bay) { w.notify('info', "There's nowhere to leave your car near you.", o.pl); return false; }
    const car = placeCar(w, o.pl, r, bay);
    r.at = { x: car.body.x, y: car.body.y };
    r.parked = { ...r.at };
    r.angle = car.body.angle;
    w.notify('info', `Your ${VEHICLES.find((s) => s.id === r.model)!.name} is parked nearby.`, o.pl);
    return false;
  }));
}

/** Your car on its way to you, where it is (the map shows it coming). */
export function carComing(w: World, pl: Player): { x: number; y: number } | null {
  const o = (orders.get(w) ?? []).find((x) => x.pl === pl && x.valet);
  return o?.valet ? valetAt(w, o.valet) : null;
}
