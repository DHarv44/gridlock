// Headless check of the town's kids (docs/SPRINT.md 24; server kids/): the schools and the children's
// home are on the map; census kids turn up out front of the school at recess, at the children's home
// and out with a parent; and the FIXED RULE: nothing can hurt or target a kid. Shots go on past them,
// a car at speed brushes them aside, a blast, a punch, fire and a fall do nothing, NPCs won't go for
// them, and the aim help skips them. Then the hard part: a kill nearby has a kid crying and holding
// on to their parent; a parent killed has their kid down beside the body, kicking and screaming,
// still untouchable under gunfire and with a car driving through; and once the body's taken away,
// the kid gets up and goes home. `npx tsx scripts/kids.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-kids-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, UNARMED, vehicleIndex, weaponIndex } = await import('../src/shared/packs');
const { PF } = await import('../src/shared/protocol');
const { giveWeapon, removePed, spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const { explode, killPed } = await import('../src/server/game/combat/damage');
const { setTask } = await import('../src/server/game/ai/tasks');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { shiftToMonth } = await import('../src/shared/calendar');
const { careLot, isKid, placesOf } = await import('../src/server/game/kids/kidPlaces');
const { untouchable } = await import('../src/shared/kids');
const { seenFrom } = await import('../src/server/game/systems/sightLines');
type Ped = import('../src/server/game/entities').Ped;
type Kid = import('../src/server/game/kids/kidMinds').Kid;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('KIDS', RULES.citySeed);
room.stop();
const joined = room.join('Watcher', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
me.player!.god = true; // the watcher stays standing through the blasts and cars
let fire = false;
const tick = (s: number) => {
  for (let k = 0; k < Math.round(s * 30); k++) {
    pl.queue.push([0, 0, 0, 0, 0, me.aim, fire ? 1 : 0, -1]); room.tick();
    fire = false;
  }
};
const pop = (room as unknown as { pop: { kids: { kids: Map<number, Kid>; along(p: Ped): void }; residents: { bind(r: unknown, p: Ped): void } } }).pop;
const life = pop.kids;
const kidsNear = (x: number, y: number, r: number) => [...w.peds.values()].filter((p) => p.spec.child && Math.hypot(p.body.x - x, p.body.y - y) < r);
/** A Monday in the fall (school's in), at `minutes`. */
const schoolDay = (minutes: number) => {
  w.gameDay = 7 * 3;
  w.calendarShift += shiftToMonth(w.calendarDay, 10);
  w.gameMinutes = minutes;
};
const flagsOf = (id: number) => {
  for (let k = 0; k < 40; k++) {
    const snap = buildSnapshot(w, pl) as unknown as { e?: (number | string)[][] };
    const row = snap.e?.find((r) => r[0] === id);
    if (row) return Number(row[6]);
  }
  return -1;
};
const clearKids = () => { for (const id of [...life.kids.keys()]) { const p = w.peds.get(id); if (p) removePed(w, p); } tick(0.6); };

// 1. The places.
const schools = placesOf(w, 'school'), home = placesOf(w, 'childrens_home');
check(schools.length >= 2 && home.length === 1, `schools (${schools.length}) and a children's home (${home.map((p) => p.name).join('')}) on the map`);
const careKids = room.census.residents.filter((r) => room.census.households[r.household - 1].lot === careLot(w) && isKid(r));
check(careKids.length >= 4 && careKids.every((r) => !!r.identity?.name), `kids live at the children's home, each named (${careKids.slice(0, 3).map((r) => r.identity!.name).join(', ')})`);

// 2. Recess: out front of the school, the school's own kids.
const school = schools[0];
const stand = (x: number, y: number) => { me.body.x = x; me.body.y = y; me.body.vx = me.body.vy = 0; };
/** A clear spot about 110 m from (x, y) with no line of sight to it or the ground around it. */
const unseen = (x: number, y: number): [number, number] => {
  for (const d of [110, 100, 120]) {
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
      if (w.map.isWater(q.x, q.y) || w.statics.resolveCircle({ ...q }, 0.5)) continue;
      if ([[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].some(([ox, oy]) => seenFrom(w, q, x + ox, y + oy))) continue;
      return [q.x, q.y];
    }
  }
  return [x + 110, y];
};
stand(school.x + 110, school.y);
schoolDay(10 * 60 + 2);
tick(20);
const atSchool = kidsNear(school.x, school.y, 14);
check(atSchool.length >= 3, `kids out front of ${school.name} at recess (${atSchool.length})`);
check(atSchool.every((p) => p.spec.kidWear === 'school' && !!p.npcName), 'in their school clothes, each someone');
w.gameMinutes = 11 * 60;
tick(1);
check(atSchool.every((p) => !w.peds.has(p.id) || (p.commute?.lot === school.lot && !p.crying)), 'recess over: back in they go');
clearKids();
tick(10);
check(kidsNear(school.x, school.y, 14).length === 0, 'none out there in class');

// 3. After school, the children's home's kids out front of it.
// (Out of sight of its front, as a player down the street would be: nobody's made where someone's
// looking, systems/sightLines.ts.) A neighbor's kid may be out playing there too: the Home's on a
// street of houses.
stand(...unseen(home[0].x, home[0].y));
w.gameMinutes = 16 * 60;
tick(20);
const careOf = (p: Ped) => life.kids.get(p.id)?.safe === careLot(w);
const atHome = kidsNear(home[0].x, home[0].y, 12).filter((p) => p.spec.kidWear === 'care' || careOf(p));
check(atHome.length >= 2 && atHome.every((p) => p.spec.kidWear === 'care' && careOf(p)), `the children's home's kids out front of it, in its clothes (${atHome.length})`);
clearKids();

// 4. The fixed rule, on a kid standing in the open with nobody minding them.
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 120 && s.x0 > 500)!;
const ox = (open.x0 + open.x1) / 2 - 30, oy = open.y0;
const KID = PEDS.findIndex((p) => p.child), CIV = PEDS.findIndex((p) => p.behaviour === 'civilian' && !p.child);
const still = (arch: number, x: number, y: number) => { const p = spawnPed(w, arch, x, y, Math.PI); p.ai = null; return p; };
stand(ox, oy);
const kid = still(KID, ox + 4, oy), behind = still(CIV, ox + 9, oy);
const hp0 = kid.hp, bhp = behind.hp;
const ok = (p: Ped) => !p.dead && p.down <= 0 && p.hp === hp0 && p.burning <= 0;
giveWeapon(me, weaponIndex('pistol'), 60);
me.wi = me.weapons.findIndex((h) => h.w === weaponIndex('pistol'));
for (let i = 0; i < 4; i++) { me.aim = Math.atan2(kid.body.y - me.body.y, kid.body.x - me.body.x); me.fireCd = 0; fire = true; tick(0.4); }
check(ok(kid), `shots straight at a kid: not a scratch (${kid.hp}/${hp0})`);
check(behind.hp < bhp, `the shots go on past them into whoever's behind (${behind.hp}/${bhp})`);
removePed(w, behind);
// A car coasting down the street, once with nobody there and once straight through the kid: it
// loses no more speed for them.
const kx = kid.body.x, ky = kid.body.y;
stand(ox + 40, oy); // down the street, past where the car stops
const coast = () => {
  const c = spawnVehicle(w, vehicleIndex('sedan'), kx - 25, ky, 0);
  c.body.vx = 22;
  let at = 0;
  for (let i = 0; i < 60; i++) { if (c.body.x < kx - 3) at = c.body.vx; tick(1 / 30); }
  w.vehicles.delete(c.id);
  return { at, end: c.body.vx, x: c.body.x };
};
kid.body.y = ky + 40;
const empty = coast();
kid.body.x = kx; kid.body.y = ky;
const through = coast();
check(ok(kid), `a car at ${through.at.toFixed(0)} m/s brushes them aside, unhurt and on their feet`);
check(through.x > kx + 2 && Math.abs(through.end - empty.end) < 0.3,
  `and it goes on by, not slowed by them (${through.end.toFixed(1)} m/s; ${empty.end.toFixed(1)} with nobody there)`);
kid.body.x = ox + 4; kid.body.y = oy;
const near = still(CIV, kid.body.x + 2, kid.body.y);
tick(0.1);
explode(w, kid.body.x + 1, kid.body.y, 7, 140, me.id);
check(ok(kid) && near.dead, 'a blast: the grown-up beside them is killed, the kid untouched');
removePed(w, near);
me.wi = me.weapons.findIndex((h) => h.w === UNARMED);
stand(kid.body.x - 1.1, kid.body.y);
for (let i = 0; i < 3; i++) { me.aim = 0; me.fireCd = 0; fire = true; tick(1); }
check(ok(kid), 'punches go through them');
kid.burning = 6; tick(1);
check(ok(kid), `fire never catches them (hp ${kid.hp}, burning ${kid.burning}, down ${kid.down.toFixed(1)})`);
kid.body.alt = 14; tick(3);
check(ok(kid), 'a fall off a roof: unhurt (and no fall hurts anyone yet)');
killPed(w, kid, me);
check(!kid.dead, 'even killed outright, they live');
const thug = spawnPed(w, PEDS.findIndex((p) => p.behaviour === 'gang'), kid.body.x + 3, kid.body.y);
giveWeapon(thug, weaponIndex('pistol'), 30);
setTask(thug, 'attack', kid.id);
tick(1);
const onKid = thug.ai!.task === 'attack' && thug.ai!.target === kid.id;
check(!onKid && ok(kid), `an NPC told to go for a kid won't (${thug.ai!.task}${thug.ai!.target === me.id ? ' on the shooter instead' : ''})`);
removePed(w, thug);
// The client's aim help, crosshair and hit marker (game/aimAssist.ts, freeAim.ts, combatFeel.ts) skip
// whoever this says (they pull in three.js, so they're seen working in the browser).
check(untouchable(PEDS[KID]) && !untouchable(PEDS[CIV]), 'the aim help passes over kids (shared/kids.ts untouchable)');
removePed(w, kid);

// 5. Out with a parent: a kill nearby has the kid crying and holding on; the parent killed, grief.
w.gameMinutes = 16 * 60 + 30;
stand(ox, oy);
const family = room.census.households.find((h) => !h.gone && h.lot !== careLot(w) &&
  room.census.residents.some((r) => r.household === h.id && isKid(r)) && room.census.residents.some((r) => r.household === h.id && !r.deceased && (r.age ?? 0) >= 25))!;
const mom = room.census.residents.find((r) => r.household === family.id && !r.deceased && (r.age ?? 0) >= 25)!;
let parent: Ped | undefined, follower: Ped | undefined, k: Kid | undefined;
for (let t = 0; t < 40 && !k; t++) {
  if (parent) removePed(w, parent);
  parent = spawnPed(w, CIV, ox + 14, oy, 0);
  pop.residents.bind(mom, parent);
  life.along(parent);
  for (const [id, kk] of life.kids) if (kk.parent === parent.id) { k = kk; follower = w.peds.get(id); }
}
check(!!k && !!follower && isKid(k.r) && k.r.household === family.id, `a parent out walking with their kid (${mom.identity?.name} and ${follower?.npcName})`);
const keep = (p: Ped) => { if (!p.ai) return; p.commute = undefined; setTask(p, 'stand'); p.ai.post = { x: p.body.x, y: p.body.y, angle: 0 }; };
keep(parent!);
tick(3);
check(Math.hypot(follower!.body.x - parent!.body.x, follower!.body.y - parent!.body.y) < 2, 'the kid stays at their side');
parent!.ai = null; // stood still from here (not running from the shots)
const victim = still(CIV, parent!.body.x + 7, parent!.body.y + 2);
killPed(w, victim, me);
tick(2);
keep(parent!);
const scared = k!.mode, holding = Math.hypot(follower!.body.x - parent!.body.x, follower!.body.y - parent!.body.y);
check(scared === 'scared' && !!follower!.crying && (flagsOf(follower!.id) & PF.cry) !== 0, `a kill nearby: the kid's crying (${scared})`);
check(holding < 2, `and holding on to their parent (${holding.toFixed(1)} m)`);
tick(24); keep(parent!);
check(k!.mode === 'follow' && !follower!.crying, `calm again a while after (${k!.mode})`);
killPed(w, parent!, me);
tick(3);
const kf = flagsOf(follower!.id);
const onBody = Math.hypot(follower!.body.x - parent!.body.x, follower!.body.y - parent!.body.y);
check(k!.mode === 'grief' && (kf & PF.grief) !== 0 && (kf & PF.cry) !== 0, 'their parent killed: down by the body, kicking, screaming and crying (everyone sees it)');
check(onBody < 0.8, `right beside them (${onBody.toFixed(2)} m)`);
me.wi = me.weapons.findIndex((h) => h.w === weaponIndex('pistol'));
stand(follower!.body.x - 5, follower!.body.y);
for (let i = 0; i < 6; i++) { me.aim = Math.atan2(follower!.body.y - me.body.y, follower!.body.x - me.body.x); me.fireCd = 0; fire = true; tick(0.3); }
const fhp = PEDS[follower!.arch].hp;
check(!follower!.dead && follower!.hp === fhp && k!.mode === 'grief', 'a firefight over them: shots pass them by, still grieving');
const pass = spawnVehicle(w, vehicleIndex('sedan'), follower!.body.x - 25, follower!.body.y, 0);
pass.body.vx = 18;
tick(2.5);
check(!follower!.dead && follower!.hp === fhp && follower!.down <= 0, 'a car through the scene: brushed aside, unhurt');
w.vehicles.delete(pass.id);
tick(4);
const back = Math.hypot(follower!.body.x - parent!.body.x, follower!.body.y - parent!.body.y);
check(k!.mode === 'grief' && back < 0.8 && !!follower!.grieving, `and straight back down beside the body (${k!.mode}, ${back.toFixed(2)} m)`);
removePed(w, parent!);
tick(1.5);
check(k!.mode === 'home' && !follower!.grieving && !!follower!.commute, `the body taken away: up and off home (to lot ${follower!.commute?.lot}, crying a while)`);

console.log(failures ? `\n${failures} check(s) FAILED` : '\nall kids checks passed');
process.exit(failures ? 1 : 0);
