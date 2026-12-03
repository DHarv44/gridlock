// A truck's back doors (VehicleSpec.cargoDoors): enough bullets in them and they swing open, and
// what it's carrying tumbles out onto the road behind it as it goes, one at a time, to be picked up
// like anything dropped. Stopped, nothing more falls, but you can reach in at the back. Any truck
// of that kind, anywhere.
import { itemIndex } from '../../../shared/packs';
import { PK } from '../../../shared/protocol';
import type { Vehicle } from '../entities';
import type { World } from '../world';

/** Seconds between things falling out; slower than this (m/s) and they stay put, unless someone's
 *  this close (m) to the back reaching in; how long one lies there. */
const EVERY = 0.7, MOVING = 2, REACH = 2.2, LIFE = 240;

/** A bullet in the back of `v`: its doors give once they've taken enough. */
export function shotInDoors(v: Vehicle): void {
  const doors = v.spec.cargoDoors;
  if (!doors || v.doorsOpen || v.wrecked) return;
  v.doorHits = (v.doorHits ?? 0) + 1;
  if (v.doorHits < doors.hits) return;
  v.doorsOpen = true;
  v.cargoLeft = doors.n;
  v.spilled = [];
}

const nextFall = new WeakMap<Vehicle, number>();

export function updateCargoDoors(w: World): void {
  for (const v of w.vehicles.values()) {
    if (!v.doorsOpen || !v.cargoLeft || v.wrecked) continue;
    const doors = v.spec.cargoDoors!;
    if (w.time < (nextFall.get(v) ?? 0)) continue;
    const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle), side = w.rng.range(-0.8, 0.8);
    const back = { x: v.body.x - c * (v.spec.length / 2 + 0.8), y: v.body.y - s * (v.spec.length / 2 + 0.8) };
    // Stopped, nothing falls, but someone on foot at the back can reach in for one.
    if (Math.hypot(v.body.vx, v.body.vy) < MOVING) {
      let reaching = false;
      w.pedsNear(back.x, back.y, REACH, (p) => { if (!p.vehicle && !p.dead && p.player) reaching = true; });
      if (!reaching) continue;
    }
    nextFall.set(v, w.time + EVERY * w.rng.range(0.7, 1.3));
    const x = back.x - c * 0.4 - s * side, y = back.y - s * 0.4 + c * side;
    v.cargoLeft--;
    if (w.map.isWater(x, y)) continue;
    const id = w.id();
    w.pickups.set(id, { id, kind: 'pickup', type: PK.item, x, y, value: 1, weapon: itemIndex(doors.item), life: LIFE });
    v.spilled!.push(id);
  }
}
