// Headless check of the city's bums (ped pack `bum`, behaviour 'vagrant'): by day they turn up in
// the streets of the rough parts of town, each a census resident of no fixed address out from his
// camp under the L (game/campLife.ts; scripts/camps.ts checks the camps), and now and then one walks up
// to a wall, faces it and pees (ai/relief.ts; the snapshot's PF.pee while he's at it), then goes
// back to loitering. Trouble breaks it off. `npx tsx scripts/bums.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-bums-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, ZONES, pedIndex } = await import('../src/shared/packs');
const { PEE_OFF, PF } = await import('../src/shared/protocol');
const { spawnPed } = await import('../src/server/game/factory');
const { setTask } = await import('../src/server/game/ai/tasks');
const { DIR_VEC } = await import('../src/shared/world/cityTypes');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { PEE_S } = await import('../src/server/game/ai/relief');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('BUMS', RULES.citySeed);
room.stop();
const joined = room.join('Watcher', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); } };
const BUM = pedIndex('bum');
/** His flags in the snapshot (a row only comes when it's changed or every so often in full). */
const flagsOf = (id: number) => {
  for (let k = 0; k < 40; k++) {
    const snap = buildSnapshot(w, pl) as unknown as { e?: (number | string)[][] };
    const row = snap.e?.find((r) => r[0] === id);
    if (row) return Number(row[6]);
  }
  return -1;
};

// 1. By day they turn up in the projects, loitering or drifting: each someone from a camp.
const projects = ZONES.findIndex((z) => z.id === 'projects');
const block = w.city.blocks.find((b) => w.map.zoneAt((b.rect.x0 + b.rect.x1) / 2, (b.rect.y0 + b.rect.y1) / 2) === projects
  && b.lots.some((id) => { const l = w.city.lots[id]; return !!l.building && l.front >= 0; }))!; // part 2 needs a front wall
me.body.x = (block.rect.x0 + block.rect.x1) / 2; me.body.y = block.rect.y0 - 4;
w.gameMinutes = 13 * 60;
tick(40);
const bums = [...w.peds.values()].filter((p) => p.arch === BUM);
const { homeless } = await import('../src/server/game/campCensus');
const camp = (lot: number) => w.city.lots[lot]?.use === 'camp';
check(bums.length > 0, `bums turn up in the projects (${bums.length} among ${w.peds.size} people)`);
check(bums.every((b) => !!b.resident && homeless(b.resident) && camp(room.census.households[b.resident.household - 1].lot)),
  'each a census resident of no fixed address, living in a camp');
check(bums.every((b) => b.npcGender === 'male' && !!b.npcName), `all men, all named (${bums.map((b) => b.npcName).slice(0, 3).join(', ')})`);

// 1b. Where a zone has bums but no camp is within reach, they're people of nowhere (systems/drifters.ts).
const life = (room as unknown as { pop: { camps?: { reaches(x: number, y: number): boolean } } }).pop.camps;
const mid = (b: { rect: { x0: number; y0: number; x1: number; y1: number } }) => ({ x: (b.rect.x0 + b.rect.x1) / 2, y: (b.rect.y0 + b.rect.y1) / 2 });
const far = w.city.blocks.find((b) => { const m = mid(b), z = w.map.zoneAt(m.x, m.y); return z >= 0 && !!ZONES[z].drifters?.length && !life?.reaches(m.x, m.y); });
if (far) {
  for (const p of [...w.peds.values()]) if (!p.player) w.peds.delete(p.id);
  me.body.x = mid(far).x; me.body.y = far.rect.y0 - 4;
  tick(40);
  const strays = [...w.peds.values()].filter((p) => p.arch === BUM && Math.hypot(p.body.x - me.body.x, p.body.y - me.body.y) < 200);
  check(strays.length > 0 && strays.every((b) => !b.resident), `out of every camp's reach (${ZONES[w.map.zoneAt(mid(far).x, mid(far).y)].id}) bums still turn up, of nowhere (${strays.length})`);
  me.body.x = mid(block).x; me.body.y = block.rect.y0 - 4;
  tick(2);
} else console.log('      (every bums zone has a camp within reach)');

// 2. One with somewhere to pee goes and does it.
for (const p of [...w.peds.values()]) if (!p.player) w.peds.delete(p.id);
// On the sidewalk a few meters out from a building's front wall.
const lot = block.lots.map((id) => w.city.lots[id]).find((l) => l.building && l.front >= 0)!;
const [fx, fy] = DIR_VEC[lot.front as 0 | 1 | 2 | 3], br = lot.building!.rect;
const wx = fx > 0 ? br.x1 : fx < 0 ? br.x0 : (br.x0 + br.x1) / 2, wy = fy > 0 ? br.y1 : fy < 0 ? br.y0 : (br.y0 + br.y1) / 2;
const bum = spawnPed(w, BUM, wx + fx * 3 + fy * 2.5, wy + fy * 3 + fx * 2.5, 0);
bum.ai!.block = block.id;
setTask(bum, 'wander');
bum.spec = { ...PEDS[BUM], pees: 0.6 }; // every look around, for the test
w.rebuildHashes?.();
let at = -1;
for (let k = 0; k < 30 * 20 && at < 0; k++) { tick(1 / 30); if (bum.ai!.task === 'pee' && bum.ai!.workT > 0) at = k; }
check(at >= 0, `he walks to a wall and starts (${(at / 30).toFixed(1)} s)`);
bum.spec = PEDS[BUM];
const hit = w.statics.raycast(bum.body.x, bum.body.y, bum.body.x + Math.cos(bum.aim) * 2, bum.body.y + Math.sin(bum.aim) * 2, 0.8);
check(!!hit && Math.abs(hit.t * 2 - PEE_OFF) < 0.25, `facing something solid ${hit ? (hit.t * 2).toFixed(2) : '—'} m ahead`);
check((flagsOf(bum.id) & PF.pee) !== 0, 'the snapshot says he\'s peeing (PF.pee)');
const there = { x: bum.body.x, y: bum.body.y };
tick(PEE_S - 1);
check(bum.ai!.task === 'pee' && Math.hypot(bum.body.x - there.x, bum.body.y - there.y) < 0.1, 'he stays put while he goes');
// Observe the first exit. A new perception roll can start another visit
// during the remaining second of the tolerance window.
for (let k = 0; k < 60 && bum.ai!.task === 'pee'; k++) tick(1 / 30);
check(bum.ai!.task === 'wander' || bum.ai!.task === 'stand', `then back to ${bum.ai!.task}`);
check((flagsOf(bum.id) & PF.pee) === 0, 'and the flag is off');

// 3. Gunfire nearby breaks it off. How anyone takes a shot is a roll (behaviours.ts fleeNoise): now
// and then one goes unheeded, and some freeze a moment before they run, so it's a burst of fire, and
// a cower has to turn into running.
bum.spec = { ...PEDS[BUM], pees: 0.6 };
for (let k = 0; k < 30 * 20 && !(bum.ai!.task === 'pee' && bum.ai!.workT > 0); k++) tick(1 / 30);
bum.spec = PEDS[BUM];
const { BEHAVIOURS } = await import('../src/server/game/ai/behaviours');
let shots = 0;
while (bum.ai!.task === 'pee' && shots < 6) { BEHAVIOURS.vagrant.noise(w, bum, bum.body.x + 5, bum.body.y, null, true); shots++; }
const first = bum.ai!.task;
check(first === 'flee' || first === 'cower', `gunfire breaks it off (${first} after ${shots} shot${shots > 1 ? 's' : ''})`);
if (first === 'cower') tick(3.5);
check(bum.ai!.task === 'flee', `and sends him running (${bum.ai!.task})`);

console.log(failures ? `${failures} check(s) failed` : 'all bum checks passed');
process.exit(failures ? 1 : 0);
