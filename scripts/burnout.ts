// Headless check that a burnout held too long blows the rear tires (a bang, then a tire fire that
// eats some of the car), a short one doesn't, a healthy car survives the fire, and with the tires
// gone it runs on its rims (a crawl, all over the road) until a mechanic puts new ones on.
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
const { fixPart } = await import('../src/server/game/systems/mechanic');
const { onRims: rimmed } = await import('../src/shared/sim/parts');
const { deterministic } = await import('../src/server/game/determinism');
const { LANE_W } = await import('../src/shared/world/cityTypes');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// The town as it is, traffic and passers-by: one in the car's way bends its heading or stops it, so
// they're to move the same way every run (game/determinism.ts), however busy the machine.
deterministic();
const room = new Room('BURN', RULES.citySeed);
room.stop();
const joined = room.join('Driver', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
// The car faces east, so it waits in the eastbound lane a little way along a long street east: in the
// middle of a junction it would stop the traffic both ways, which then stands in its path.
const { nodes, segs } = w.city;
const street = nodes.slice(Math.floor(nodes.length / 4)).flatMap((n) => n.segs.map((id) => segs[id]))
  .find((s) => s.axis === 'h' && !s.alley && !s.trail && s.x1 - s.x0 > 100)!;
const node = { x: nodes[street.a].x + 12, y: nodes[street.a].y + LANE_W / 2 };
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
    // A bang: both rear tires blowing at once (FX.Blowout, cooked).
    const blown = w.fx.filter((e) => e[0] === FX.Blowout && e[4] === 1).length;
    if (blown) { booms++; if (blown !== 2) check(false, `both rear tires blow together (${blown})`); }
  }
}

hold(TYRES_BLOW_S * 0.6, true);
check(!car.tyreFire && booms === 0, `a short burnout just smokes (${(car.burnT ?? 0).toFixed(1)} s cooked)`);
hold(3, false);
check((car.burnT ?? 0) < TYRES_BLOW_S * 0.2, `the tires cool off between (${(car.burnT ?? 0).toFixed(1)} s)`);
const hp = car.hp;
hold(TYRES_BLOW_S + 1, true);
check(booms === 1 && (car.tyreFire ?? 0) > 0, `held past ${TYRES_BLOW_S} s the rear tires blow and catch (${booms} bang)`);
hold(10, false);
check(!car.tyreFire && car.hp < hp && !car.wrecked && car.burning < 0, `they burn out, leaving the car hurt but whole (${Math.round(car.hp)}/${car.spec.hp})`);

check(rimmed(car.parts), 'with the tires gone it runs on its rims');
hold(TYRES_BLOW_S + 1, true);
check(booms === 1, `bare rims don't cook again (${booms} bang)`);

const park = () => { car.body.vx = car.body.vy = car.body.av = 0; car.body.angle = 0; car.body.x = node.x; car.body.y = node.y; };
/** Top speed after `s` seconds of gas from a standstill, and the most its heading wandered. */
function run(s: number): { speed: number; turned: number } {
  park();
  let turned = 0;
  for (let t = 0; t < s * 10; t++) { hold(0.1, false, true); turned = Math.max(turned, Math.abs(car.body.angle)); }
  return { speed: Math.hypot(car.body.vx, car.body.vy), turned };
}
const onRims = run(4);
fixPart(car, 'tyres'); car.hp = car.spec.hp;
const fresh = run(4);
check(onRims.speed < fresh.speed * 0.6, `on its rims it crawls (${onRims.speed.toFixed(1)} m/s vs ${fresh.speed.toFixed(1)} on new tires)`);
check(onRims.turned > 0.1,`and it won't hold a line (wandered ${onRims.turned.toFixed(3)} rad; new tires ${fresh.turned.toFixed(3)})`);
check(!rimmed(car.parts), 'a mechanic puts new tires on');

// A car already knocked about, the fire taking its engine below where it drives worse: burnt tires
// don't bend the steering, so (new tires on) it still drives straight.
car.hp = car.spec.hp * 0.85;
park();
hold(TYRES_BLOW_S + 1, true);
hold(9, false);
fixPart(car, 'tyres');
const a0 = car.body.angle;
hold(3, false, true);
check(car.hp / car.spec.hp < RULES.wearFrom && Math.abs(car.body.angle - a0) < 0.005,
  `after the fire it drives straight, though hurt (${Math.round((car.hp / car.spec.hp) * 100)}%; turned ${(car.body.angle - a0).toFixed(3)} rad)`);

process.exit(failures ? 1 : 0);
