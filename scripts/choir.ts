// Headless check of the children's home's choir out caroling (docs/SPRINT.md 49; server kids/choir.ts):
// only in December (their songs' month), only their own songs (the station's tracks.json, by their
// artist), the Home's kids with one grown-up, candles only in the caroling kids' hands, the song heard
// by players near them (the snapshot's `ch`), and El Gordo next when a player walks up on foot (not
// again while it's on), the feature hook told who it was for once it's sung. Trouble, and they all go
// home, candles out; the kids can't be hurt the whole time. `npx tsx scripts/choir.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-choir-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, UNIVERSE, ZONES } = await import('../src/shared/packs');
const { PF } = await import('../src/shared/protocol');
const { damagePed, killPed } = await import('../src/server/game/combat/damage');
const { spawnPed } = await import('../src/server/game/factory');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { shiftToMonth } = await import('../src/shared/calendar');
const { footDestination } = await import('../src/server/game/ai/commute');
const { careLot } = await import('../src/server/game/kids/kidPlaces');
const { playlists } = await import('../src/server/radio');
const { RADIO } = await import('../src/shared/packs');
type Ped = import('../src/server/game/entities').Ped;
type Choir = import('../src/server/game/kids/choir').Choir;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('CHOR', RULES.citySeed);
room.stop();
const join2 = (name: string) => { const j = room.join(name, { send: () => {}, close: () => {} }); if (typeof j === 'string') throw new Error(j); room.stop(); return j; };
const pl = join2('Listener');
const w = room.world;
const me = w.peds.get(pl.pid)!;
me.player!.god = true;
const tick = (s: number) => { for (let k = 0; k < Math.round(s * 30); k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); } };
const choir = w.choir as Choir;
const spec = UNIVERSE.choir!;
const stand = (p: Ped, x: number, y: number) => { p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0; };
const month = (m: number) => { w.calendarShift += shiftToMonth(w.calendarDay, m); };
const snap = () => buildSnapshot(w, pl) as unknown as { ch?: { lead: number; file: string; st: string; dur: number }; e?: (number | string)[][] };
const flags = (id: number) => { for (let k = 0; k < 40; k++) { const r = snap().e?.find((e) => e[0] === id); if (r) return Number(r[6]); } return -1; };

// Their songs, straight from the station's tracks.json: everything by the choir, nothing else.
const all = playlists({ contentDir: UNIVERSE.contentDir, radio: RADIO.filter((s) => s.id === spec.station) })[spec.station].songs;
const theirs = all.filter((t) => t.artist === spec.artist).map((t) => t.file).sort();
month(12);
const loading = choir.prepareSongs();
check(!!loading && choir.prepareSongs() === loading, 'cold catalog requests share a background scan');
await loading;
const december = choir.songs().map((s) => s.file).sort();
check(theirs.length >= 3 && JSON.stringify(december) === JSON.stringify(theirs), `December: their own songs, all ${december.length} (${choir.songs().map((s) => s.title).join(', ')})`);
check(all.some((t) => t.artist !== spec.artist) && december.every((f) => theirs.includes(f)), 'and none of the station\'s other songs');
check(choir.songs().some((s) => s.title === spec.feature), `${spec.feature} among them`);

// A quiet residential street to stand in.
const lots = w.city.lots.filter((l) => l.use === 'building' && (l.building?.kind === 'house' || l.building?.kind === 'block') && l.front >= 0 && l.service === undefined && spec.zones.includes(ZONES[l.zone].id));
const street = lots[Math.floor(lots.length / 2)];
const spot = footDestination(w, street.id).curb;
stand(me, spot.x, spot.y);
check(spec.zones.includes(ZONES[w.map.zoneAt(spot.x, spot.y)].id), `standing in ${ZONES[w.map.zoneAt(spot.x, spot.y)].name}`);

// Not in November: no songs in season, nobody out, whatever the day.
month(11);
let out = false;
for (let d = 0; d < 7 && !out; d++) {
  w.gameDay += 1;
  month(11); // (a month's only a week: kept in November)
  for (let m = spec.hours[0]; m < spec.hours[1]; m += 30) { w.gameMinutes = m; choir.keep(spot.x, spot.y); out ||= !!choir.now; }
}
check(!out && !choir.songs().length && !choir.goOut(spot.x, spot.y), 'November: no choir (nothing of theirs in season)');

// December: out they come, some afternoon this week.
month(12);
let tries = 0;
for (let d = 0; d < 7 && !choir.now; d++) {
  w.gameDay += 1;
  month(12);
  for (let m = spec.hours[0]; m < spec.hours[1] && !choir.now; m += 30) { w.gameMinutes = m; tries++; choir.keep(spot.x, spot.y); }
}
const o = choir.now!;
check(!!o, `December: the choir comes caroling near you (after ${tries} afternoon checks)`);
if (!o) process.exit(1);
w.gameMinutes = spec.hours[0];
const lead = w.peds.get(o.lead)!;
const kids = o.kids.map((id) => w.peds.get(id)!);
const home = careLot(w);
check(kids.length >= spec.kids[0] - 1 && kids.every((p) => p.spec.child && p.spec.kidWear === 'care'), `${kids.length} of the Home's kids, in their own clothes`);
check(kids.every((p) => room.census.households.some((h) => h.lot === home && p.npcName && room.census.residents.some((r) => r.household === h.id && r.identity?.name === p.npcName))),
  `each a kid who lives at the Home (${kids.map((p) => p.npcName).join(', ')})`);
check(!lead.spec.child && PEDS[lead.arch]?.id === spec.leader && !!lead.npcName, `with a grown-up from the Home (${lead.npcName})`);
check(o.doors.length >= spec.doors[0] && o.doors.every((l) => spec.zones.includes(ZONES[w.city.lots[l].zone].id)), `${o.doors.length} doors on their round, all in quiet neighborhoods`);

// They get to the first door and sing; you hear it from them.
let t = 0;
while (!o.song && t < 120) { tick(1); t++; }
const song = o.song;
check(!!song && theirs.includes(song.file), `singing "${song?.title}" at the first door (after ${t} s)`);
check(kids.every((p) => (flags(p.id) & PF.candle) !== 0), 'every caroling kid holding a lit candle');
stand(me, lead.body.x + 30, lead.body.y);
const otherKids = [...w.peds.values()].filter((p) => p.spec.child && !o.kids.includes(p.id));
const loose = spawnPed(w, PEDS.findIndex((p) => p.child), kids[0].body.x + 0.8, kids[0].body.y, 0); // a kid right there among them
loose.ai = null;
tick(0.2);
const looseFlags = flags(loose.id);
check([...otherKids, loose].every((p) => !p.candle) && looseFlags >= 0 && (looseFlags & PF.candle) === 0,
  `no other kid has one (${otherKids.length + 1} looked at${looseFlags < 0 ? ', not seen' : ''}${[...otherKids, loose].filter((p) => p.candle).map((p) => `, ${p.id} lit`).join('')})`);
const heard = snap().ch;
check(heard?.lead === o.lead && heard.file === song?.file && heard.st === spec.station, `heard from them at 30 m ("${heard?.file}")`);
stand(me, lead.body.x + 200, lead.body.y);
check(!snap().ch, 'and not from 200 m');

// Walk up to them on foot: El Gordo is next (unless it's on now: then that's the one for you).
const fed: number[][] = [];
choir.onFeature = (players) => fed.push(players);
if (o.song?.title === spec.feature) { (o.song as { ends: number }).ends = w.time; tick(1); }
check(o.song?.title !== spec.feature, `a song that isn't ${spec.feature} on ("${o.song?.title}")`);
stand(me, lead.body.x + 3, lead.body.y);
tick(1);
check(o.next?.title === spec.feature, `you walk up on foot: ${spec.feature} is next`);
(o.song as { ends: number }).ends = w.time;
tick(1);
check(o.song?.title === spec.feature && o.door === 0, `${spec.feature} next, there at the same door`);
// Someone else walking up while it's on: it isn't put on again.
const pl2 = join2('Second');
const you2 = w.peds.get(pl2.pid)!;
you2.player!.god = true;
stand(you2, lead.body.x - 3, lead.body.y);
tick(1);
check(!o.next && o.listeners.has(pl2.pid) && o.listeners.has(pl.pid), `already singing ${spec.feature}: not again, and it's for them too`);
(o.song as { ends: number }).ends = w.time;
tick(1);
check(fed.length === 1 && fed[0].includes(pl.pid) && fed[0].includes(pl2.pid), 'once sung, the hook is told who it was for (the El Gordo mission asks them, later)');
check(o.song?.title !== spec.feature || o.door > 0 || o.phase === 'walk', 'and it isn\'t sung at them again');

// The fixed rule holds while they carol, and trouble sends them home, candles out.
const k0 = kids[0], hp0 = k0.hp;
damagePed(w, k0, 80, me.id);
check(!k0.dead && k0.hp === hp0, 'a caroling kid shot at: not a scratch');
const victim = spawnPed(w, PEDS.findIndex((p) => p.behaviour === 'civilian' && !p.child), lead.body.x + 6, lead.body.y, 0);
killPed(w, victim, me);
tick(2);
check(o.phase === 'home' && !o.song, 'a killing nearby: the singing stops and the grown-up takes them home');
check(kids.every((p) => !w.peds.has(p.id) || (flags(p.id) & PF.candle) === 0), 'candles out');
check(kids.every((p) => !p.dead && p.hp === p.spec.hp), 'and not one of them hurt');

console.log(failures ? `${failures} choir check(s) failed` : 'all choir checks passed');
process.exit(failures ? 1 : 0);
