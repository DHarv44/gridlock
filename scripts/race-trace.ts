// Run the existing race regression unchanged, recording why any driver retires.
// Diagnostics observe the simulation only: no RNG calls or altered controls/physics.
import { Races } from '../src/server/game/systems/races';
import type { Car } from '../src/server/game/systems/raceGrid';
import type { World } from '../src/server/game/world';
import type { RaceView } from '../src/shared/race';

const original = Races.prototype.update;
const history = new Map<number, unknown[]>();
let sampledAt = -1;
Races.prototype.update = function (dt: number): void {
  const { w, races } = this as unknown as { w: World; races: { view: RaceView; cars: Car[] }[] };
  const state = (c: Car) => {
    const v = w.vehicles.get(c.veh), p = w.peds.get(c.ped);
    return { time: w.time, driver: c.name, lap: c.t.lap, index: c.t.i, off: c.t.off, offT: c.offT,
      lane: c.lane, stuck: c.stuck, reverse: c.rev, done: c.done,
      car: v ? { id: v.id, hp: v.hp, wrecked: v.wrecked, body: { ...v.body }, parts: v.parts, controls: { ...v.ctl } } : null,
      ped: p ? { id: p.id, hp: p.hp, dead: p.dead, vehicle: p.vehicle, seat: p.seat } : null };
  };
  const active = races.flatMap((r) => r.view.phase === 'racing' ? r.cars.filter((c) => !c.done) : []);
  if (w.time >= sampledAt + 1) {
    sampledAt = w.time;
    for (const c of active) {
      const rows = history.get(c.ped) ?? [];
      // Freeze nested mutable data too, so the history records that tick rather than the final state.
      rows.push(JSON.parse(JSON.stringify(state(c))));
      if (rows.length > 12) rows.shift();
      history.set(c.ped, rows);
    }
  }
  const racing = races.filter((r) => r.view.phase === 'racing');
  original.call(this, dt);
  for (const r of racing) if (r.view.phase === 'done') for (const c of r.cars) {
    if (!c.pid && (!c.best || c.best > 90000)) console.error('RACE_STALL ' + JSON.stringify({ current: state(c), history: history.get(c.ped), field: r.cars.map(state) }));
  }
  for (const c of active) if (c.done < 0) console.error('RACE_RETIREMENT ' + JSON.stringify({ current: state(c), history: history.get(c.ped) }));
};
await import('./races');
