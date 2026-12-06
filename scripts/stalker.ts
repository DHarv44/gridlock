// Headless check of the big cat loose in the city (VehicleSpec.stalks: Bayhaven's black panther and
// its prey, the bums; server systems/stalker.ts). Forced: it's made out of sight, runs at a bum in
// sight of the player, pounces, mauls him, runs off and is gone. Shot, it breaks off and runs; shot
// dead, it lies there. Left alone with the odds turned right up, it comes on its own.
// `npx tsx scripts/stalker.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-stalker-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, SERVICES, STREET_PROPS, VEHICLES, ZONES, pedIndex } = await import('../src/shared/packs');
const { removeVehicle, spawnPed } = await import('../src/server/game/factory');
const { setTask } = await import('../src/server/game/ai/tasks');
const { pedSpawn } = await import('../src/server/game/systems/spawnPoints');
const { inSight } = await import('../src/server/game/systems/sightLines');
const { currentHunt, forceStalk, updateStalkers } = await import('../src/server/game/systems/stalker');
const { damageVehicle } = await import('../src/server/game/combat/damage');
const { deterministic } = await import('../src/server/game/determinism');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const CAT = VEHICLES.findIndex((v) => v.stalks);
check(CAT >= 0 && VEHICLES[CAT].id === 'panther', `a big cat stalks the city (${VEHICLES[CAT]?.id})`);
check(VEHICLES[CAT].stalks!.every >= 900, `rare: about once in ${VEHICLES[CAT].stalks!.every} s near its prey`);
check(!SERVICES.some((s) => s.exhibits?.some((e) => e.animal === 'panther')), 'not on show at the zoo');

// No traffic: a car that hits it at a gallop kills it, which isn't what this checks. Passers-by as
// usual: one in its way turns it aside (systems/stalker.ts away), which decides whether the cat,
// running off, crosses the bum, so they're to move the same way every run (game/determinism.ts),
// however busy the machine.
RULES.carCap = 0;
deterministic();
const room = new Room('STALK', RULES.citySeed);
room.stop();
const joined = room.join('Watcher', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (s: number, until?: () => boolean) => {
  for (let k = 0; k < s * 30; k++) {
    pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]);
    room.tick();
    if (until?.()) return k / 30;
  }
  return -1;
};
const BUM = pedIndex('bum');
const projects = ZONES.findIndex((z) => z.id === 'projects');
const blocks = w.city.blocks.filter((b) => w.map.zoneAt((b.rect.x0 + b.rect.x1) / 2, (b.rect.y0 + b.rect.y1) / 2) === projects);
const catOf = () => { const h = currentHunt(w); return h ? w.vehicles.get(h.vid) : undefined; };
/** Whether the cat's straight run at him is clear of street furniture: a lamp post it gallops into
 *  hurts it and it runs off (systems/breakables.ts), which isn't what this checks. */
const clearRun = (bum: { body: { x: number; y: number } }) => {
  const cat = catOf()!, x0 = cat.body.x, y0 = cat.body.y, dx = bum.body.x - x0, dy = bum.body.y - y0;
  const l2 = dx * dx + dy * dy || 1, props = room.furniture.props;
  let clear = true;
  props.near((x0 + bum.body.x) / 2, (y0 + bum.body.y) / 2, Math.sqrt(l2) / 2 + 2, (i) => {
    const p = props.list[i], t = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / l2));
    if (Math.hypot(x0 + dx * t - p.x, y0 + dy * t - p.y) < cat.spec.width / 2 + STREET_PROPS[p.kind].radius + 0.3) clear = false;
  });
  return clear;
};

/** A bum loitering 12-40 m from the player (on a street in the projects, the `n`th block on), in
 *  plain sight, and the cat set on him; the first where it has somewhere to come from, with a clear
 *  run at him. */
function startOn(n: number) {
  for (let k = 0; k < blocks.length * 6; k++) {
    for (const p of [...w.peds.values()]) if (!p.player) w.peds.delete(p.id);
    for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
    const b = blocks[(n + Math.floor(k / 6)) % blocks.length];
    me.body.x = (b.rect.x0 + b.rect.x1) / 2; me.body.y = b.rect.y0 - 4;
    const s = pedSpawn(w, me.body.x, me.body.y, 12, 40);
    w.rebuildHashes();
    if (!s || !inSight(w, s.spot.x, s.spot.y)) continue;
    const bum = spawnPed(w, BUM, s.spot.x, s.spot.y, 0);
    bum.ai!.block = s.block.id;
    bum.ai!.post = { x: bum.body.x, y: bum.body.y, angle: 0 };
    setTask(bum, 'stand');
    w.rebuildHashes();
    if (!forceStalk(w, me.body)) continue;
    if (clearRun(bum)) return bum;
    removeVehicle(w, catOf()!);
    updateStalkers(w, 0); // its hunt ends with it
  }
  throw new Error('no bum in sight it could come at anywhere in the projects');
}

// 1. Forced: out of nowhere, at him, on him, mauled, gone.
let bum = startOn(0);
let cat = catOf()!;
const from = Math.hypot(cat.body.x - me.body.x, cat.body.y - me.body.y);
check(!inSight(w, cat.body.x, cat.body.y) && from > 20, `the panther is made out of sight, ${from.toFixed(0)} m off`);
const hit = tick(16, () => currentHunt(w)?.phase === 'maul');
check(hit >= 0, `it runs him down and pounces (${hit.toFixed(1)} s)`);
check(bum.hp < bum.spec.hp && bum.down > 0, `he's down and hurt (${Math.round(bum.hp)} hp)`);
tick(0.3);
const near = Math.hypot(cat.body.x - bum.body.x, cat.body.y - bum.body.y);
check(near < cat.spec.length / 2 + 0.6, `it's on him (${near.toFixed(2)} m center to him)`);
tick(7, () => currentHunt(w)?.phase === 'flee');
check(bum.dead, 'mauled to death');
check(currentHunt(w)?.phase === 'flee', 'then it runs off');
const gone = tick(50, () => !currentHunt(w));
check(gone >= 0 && !w.vehicles.has(cat.id), `and is gone once nobody can see it (${gone.toFixed(1)} s)`);
check(!me.dead && me.hp === me.spec.hp, 'the player watching is never touched');

// 2. Shot while it runs at him: it breaks off and runs; he lives.
bum = startOn(3);
cat = catOf()!;
tick(0.5);
damageVehicle(w, cat, 20, me.id, me.body, true);
tick(0.2);
// Running off, or already gone if nobody could see it yet.
const after = currentHunt(w);
check(after ? after.phase === 'flee' : !w.vehicles.has(cat.id), `shot, it breaks off (${after ? after.phase : 'gone'})`);
tick(50, () => !currentHunt(w));
check(!bum.dead && bum.hp === bum.spec.hp, 'the bum is left be');

// 3. Shot dead: it lies there, and the hunt's over.
bum = startOn(6);
cat = catOf()!;
tick(0.3);
damageVehicle(w, cat, cat.hp * 4, me.id, me.body, true);
tick(0.2);
check(cat.wrecked && !currentHunt(w) && w.vehicles.has(cat.id), 'shot dead, it lies where it fell');

// 4. Left alone with the odds turned right up (and after its rest), it comes on its own.
const spec = VEHICLES[CAT].stalks!;
const every = spec.every;
spec.every = 4;
bum = startOn(9);
w.vehicles.delete(catOf()!.id); // drop the forced one (its hunt ends on the next tick)
tick(0.1);
w.time += 3600;
const own = tick(30, () => !!currentHunt(w));
check(own >= 0, `with the odds up it comes on its own (${own.toFixed(1)} s)`);
spec.every = every;

console.log(failures ? `${failures} check(s) failed` : 'all stalker checks passed');
process.exit(failures ? 1 : 0);
