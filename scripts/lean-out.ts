// Headless check of leaning out of a car to shoot (shared/sim/leanOut.ts, server combat/fire.ts,
// systems/snapshot.ts): a passenger's shot leaves from out of the window they aim from, outside the
// car, beside their own seat; aimed back, from behind their seat; the driver's from the gun in the arm
// they put out of their own window. A passenger leaning out of a closed car (or the driver with an arm
// out) is sent to players (facing their aim), and a moment after stopping isn't. `npx tsx scripts/lean-out.ts` (any universe: `npx tsx scripts/universe.ts redrock lean-out`)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-lean-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, VEHICLES, WEAPONS } = await import('../src/shared/packs');
const { giveWeapon, seatPed, spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const { tryFire } = await import('../src/server/game/combat/fire');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { ARM_HOLD, armAcross, armsOut, leanMuzzle, leansOut, seatHips } = await import('../src/shared/sim/leanOut');
const { canFireFrom } = await import('../src/shared/sim/firingArc');
const { astride, flies } = await import('../src/shared/sim/kinds');
const { EK, FX, PF } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('LEAN', RULES.citySeed);
room.stop();
const w = room.world;
const pl = room.join('Sam', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
const me = w.peds.get(pl.pid)!;

// A closed car with four seats, and a hand gun fired from cars.
const type = VEHICLES.findIndex((s) => s.seats >= 4 && !s.saddles && !s.openTop && !astride(s) && !flies(s) && s.movement === 'wheels' && !s.weapons?.length && !s.trailer);
const gun = WEAPONS.findIndex((s) => s.kind === 'hitscan' && s.driveBy);
const arch = PEDS.findIndex((p) => !p.rover);
// A universe without both (the western's wagons are open) has nothing here to check.
if (type < 0 || gun < 0) { console.log('no closed car or no drive-by gun here: nothing to check'); process.exit(0); }
console.log(`a closed car (${VEHICLES[type].id}) and a drive-by gun (${WEAPONS[gun].id})`);
const spec = VEHICLES[type];
// Window placement is tested in a verified clear lane. The old join-point offset put the car
// halfway through a generated building wall, which correctly clips the new physical muzzle.
const radius = Math.max(spec.length, spec.width) / 2 + 2;
const spot = w.city.segs.map(s => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 })).find(({ x, y }) => {
  let blocked = false;
  w.statics.near(x - radius, y - radius, x + radius, y + radius,
    b => { if (b.x0 <= x + radius && b.x1 >= x - radius && b.y0 <= y + radius && b.y1 >= y - radius) blocked = true; },
    c => { if (Math.hypot(c.x - x, c.y - y) < radius + c.r) blocked = true; });
  return !blocked && [...w.vehicles.values()].every(o => Math.hypot(o.body.x - x, o.body.y - y) > radius + 8);
});
if (!spot) throw new Error('No clear vehicle lean-out fixture location.');
me.body.x = spot.x - 6; me.body.y = spot.y; me.body.alt = 0;
const v = spawnVehicle(w, type, me.body.x + 6, me.body.y, 0);
const driver = spawnPed(w, arch, v.body.x, v.body.y, 0, false);
const back = spawnPed(w, arch, v.body.x, v.body.y, 0, false);
seatPed(w, driver, v, 0);
const front = spawnPed(w, arch, v.body.x, v.body.y, 0, false);
seatPed(w, back, v, 3);
seatPed(w, front, v, 1);
for (const p of [driver, back, front]) { p.weapons = []; p.wi = giveWeapon(p, gun, 0); }
w.rebuildHashes();

/** Where a shot by `p` aimed `aim` leaves from, in the car's frame (x forward, y to its right). */
const shotFrom = (p: typeof back, aim: number) => {
  w.fx.length = 0;
  const h = p.weapons[p.wi]; h.clip = 30;
  p.fireCd = 0; p.aim = aim; p.trigger = true; p.triggerPrev = false;
  tryFire(w, p);
  p.trigger = false;
  const e = w.fx.find((f) => f[0] === FX.Shot);
  if (!e) return null;
  const dx = e[1] - v.body.x, dy = e[2] - v.body.y, c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
};

check(!leansOut(spec, 0) && leansOut(spec, 3), 'a passenger leans out; the driver doesn\'t (an arm out instead)');
const seat = seatHips(spec, 3), half = spec.width / 2;
const right = shotFrom(back, Math.PI / 2), left = shotFrom(back, -Math.PI / 2), ahead = shotFrom(back, 0.3), rear = shotFrom(back, Math.PI);
check(!!right && right.y > half, `aimed right, from out of the right window (${right?.y.toFixed(2)} m out, the side at ${half.toFixed(2)})`);
check(!!left && left.y < -half, `aimed left, from out of the left window (${left?.y.toFixed(2)} m)`);
check(!!ahead && ahead.y > half && Math.abs(ahead.x - seat.x) < 1, `aimed ahead and right, beside their own seat (${ahead?.x.toFixed(2)} m along, the seat ${seat.x.toFixed(2)})`);
check(!!rear && rear.x < seat.x - 0.3 && Math.abs(rear.y - seat.y) < 0.4, `aimed back, out of the back window behind their seat (${rear?.x.toFixed(2)}, ${rear?.y.toFixed(2)})`);
// Beside the driver, aiming across them: up on their own window's frame, over the roof.
const across = shotFrom(front, -Math.PI / 2), over = leanMuzzle(spec, 1, 0, 0, 0, 0, -Math.PI / 2, WEAPONS[gun]);
check(!!across && seatHips(spec, 1).y > 0 && across.y > -half && over.z > spec.height,
  `the front passenger aiming across the driver fires over the roof (${across?.y.toFixed(2)} m across, ${over.z.toFixed(2)} m up, the roof ${spec.height} m)`);
// The driver: an arm out of their own window (the left), the gun in it; aimed over to the right, the
// arm across the passenger's seat instead, the shot from that side.
const dSeat = seatHips(spec, 0);
check(armsOut(spec, 0) && !armsOut(spec, 1) && dSeat.y < 0, 'the driver puts an arm out of the window; a passenger doesn\'t');
for (const [way, aim] of [['left', -Math.PI / 2], ['ahead', 0]] as const) {
  const sh = shotFrom(driver, aim);
  check(!!sh && sh.y < -half + 0.25 && Math.abs(sh.x - dSeat.x) < 1, `the driver aimed ${way}: from their gun out of the left window (${sh?.x.toFixed(2)}, ${sh?.y.toFixed(2)})`);
}
const swung = shotFrom(driver, Math.PI / 2);
check(!!swung && swung.y > 0 && swung.y < half && Math.abs(swung.x - dSeat.x) < 1, `aimed right, from the gun reached across the passenger's seat (${swung?.x.toFixed(2)}, ${swung?.y.toFixed(2)})`);
// Swapping hands has some slack around dead ahead, so it doesn't flip to and fro.
check(!armAcross(spec, 0.05, false) && armAcross(spec, 0.2, false), 'just right of ahead the arm stays at its own window; further over it goes across');
check(armAcross(spec, -0.05, true) && !armAcross(spec, -0.2, true), 'and once across it stays a little left of ahead, coming back further over');

// Sent to players while leaning out (a closed car's people aren't otherwise), facing their aim.
const rowOf = () => {
  pl.sent.clear();
  const s = buildSnapshot(w, pl);
  return s.t === 's' ? s.e.find((r) => r[0] === back.id && r[1] === EK.Ped) : undefined;
};
back.trigger = false; back.aimHeld = false; back.leanUntil = undefined;
check(!rowOf(), 'a passenger sitting in a closed car isn\'t sent');
back.aimHeld = true; back.aim = 1.2;
const out = rowOf();
check(!!out && out[8] === v.id && out[9] === 3 && Math.abs(out[5] - 1.2) < 0.02, 'leaning out, they\'re sent in their seat, facing their aim');
back.aimHeld = false;
check(!!rowOf(), 'just stopped, still sent (sliding back in)');
w.time += 3;
check(!rowOf(), 'a moment later, back in the seat, not sent');
// The driver's arm is out only while they shoot, and goes back in a random 0.75-1.5 s after the
// last shot: they're sent with it out (the aim flag), and a moment more as it comes in.
const driverRow = () => { pl.sent.clear(); const s = buildSnapshot(w, pl); return s.t === 's' ? s.e.find((r) => r[0] === driver.id && r[1] === EK.Ped) : undefined; };
driver.trigger = false; driver.aimHeld = false; driver.leanUntil = undefined; driver.armUntil = undefined;
check(!driverRow(), 'the driver, just driving, isn\'t sent');
driver.aimHeld = true;
check(!driverRow(), 'aiming without shooting, their arm stays in');
driver.aimHeld = false;
shotFrom(driver, -0.5);
const hold = (driver.armUntil ?? 0) - w.time, shot = driverRow();
check(hold >= ARM_HOLD[0] && hold <= ARM_HOLD[1] && !!shot && (shot[6] & PF.aim) !== 0, `a shot puts the arm out, for ${hold.toFixed(2)} s after it`);
const holds = Array.from({ length: 40 }, () => { shotFrom(driver, -0.5); return (driver.armUntil ?? 0) - w.time; });
check(Math.min(...holds) >= ARM_HOLD[0] && Math.max(...holds) <= ARM_HOLD[1] && Math.max(...holds) - Math.min(...holds) > 0.3,
  `how long it stays out is picked at random each shot (${Math.min(...holds).toFixed(2)}-${Math.max(...holds).toFixed(2)} s)`);
w.time = (driver.armUntil ?? 0) + 0.1;
const coming = driverRow();
check(!!coming && (coming[6] & PF.aim) === 0, 'that long after the last shot, it\'s coming back in');
w.time += 2;
check(!driverRow(), 'and then it\'s in, the driver not sent');
// Closed car: the driver fires from ahead around to just past square (about 95°), not behind.
check(canFireFrom(spec, 0, 1.6) && !canFireFrom(spec, 0, 1.75) && !canFireFrom(spec, 0, -1.75), 'the driver fires from ahead to about 95° either way, not behind that');

console.log(failures ? `${failures} check(s) failed` : 'all lean-out checks passed');
process.exit(failures ? 1 : 0);
