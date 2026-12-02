// Headless check that a burnout held too long blows the rear tyres (a bang, then a tyre fire that
// eats some of the car), a short one doesn't, and a healthy car survives the fire.
// `npx tsx scripts/burnout.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-burnout-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex } = await import('../src/shared/packs');
const { BTN, FX } = await import('../src/shared/protocol');
const { TYRES_BLOW_S } = await import('../src/shared/sim/physics');
const { seatPed, spawnVehicle } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('BURN', RULES.citySeed);
room.stop();
const joined = room.join('Driver', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const node = w.city.nodes[Math.floor(w.city.nodes.length / 4)];
const car = spawnVehicle(w, vehicleIndex('sedan'), node.x, node.y, 0);
me.body.x = node.x; me.body.y = node.y;
seatPed(w, me, car, 0);
w.rebuildHashes();

let seq = 0, booms = 0;
/** `s` seconds of gas and handbrake (a burnout), of nothing, or (`drive`) of gas alone. */
function hold(s: number, burn: boolean, drive = false): void {
  for (let t = 0; t < s * 30; t++) {
    pl.wanted = 0; pl.heat = 0;
    pl.queue.push([++seq, 0, 0, burn || drive ? 1 : 0, 0, me.aim, burn ? BTN.handbrake : 0, -1]);
    room.tick();
    booms += w.fx.filter((e) => e[0] === FX.Boom).length;
  }
}

hold(TYRES_BLOW_S * 0.6, true);
check(!car.tyreFire && booms === 0, `a short burnout just smokes (${(car.burnT ?? 0).toFixed(1)} s cooked)`);
hold(3, false);
check((car.burnT ?? 0) < TYRES_BLOW_S * 0.2, `the tyres cool off between (${(car.burnT ?? 0).toFixed(1)} s)`);
const hp = car.hp;
hold(TYRES_BLOW_S + 1, true);
check(booms === 1 && (car.tyreFire ?? 0) > 0, `held past ${TYRES_BLOW_S} s the rear tyres blow and catch (${booms} bang)`);
hold(10, false);
check(!car.tyreFire && car.hp < hp && !car.wrecked && car.burning < 0, `they burn out, leaving the car hurt but whole (${Math.round(car.hp)}/${car.spec.hp})`);

// A car already knocked about, the fire taking it below where damage makes a car pull to one side:
// burnt tyres don't bend anything, so it still drives straight.
car.hp = car.spec.hp * 0.85; car.burnHp = 0;
hold(TYRES_BLOW_S + 1, true);
hold(9, false);
const a0 = car.body.angle;
hold(3, false, true);
check(car.hp / car.spec.hp < RULES.wearFrom && Math.abs(car.body.angle - a0) < 0.005,
  `after the fire it drives straight, though hurt (${Math.round((car.hp / car.spec.hp) * 100)}%; turned ${(car.body.angle - a0).toFixed(3)} rad)`);

process.exit(failures ? 1 : 0);
