// Headless check of the stash job (server missions/stash.ts): a package up in a rival's apartment with
// one of theirs sitting on it, a lookout in the lobby and neighbors at their doors. In the front
// door, the sitter runs with it: drop him and pick it up where he fell, then deliver it. Unseen,
// drop him where he sits and it's still where it was. `npx tsx scripts/stash.ts`
import { floorOf } from '../src/shared/world/levels';
import { damagePed } from '../src/server/game/combat/damage';
import type { Player } from '../src/server/game/entities';
import { Room } from '../src/server/room';
import { shownName } from '../src/server/game/professions';

process.env.GRIDLOCK_DATA = 'data-smoke';
const room = new Room('STSH', 4244, 'free');
room.stop();
const msgs: string[] = [];
const joined = room.join('tester', { send: (d) => msgs.push(d), close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl: Player = joined;
room.stop();
const w = room.world;
const me = () => w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let k = 0; k < n; k++) { me().hp = 999; room.tick(); } };
const put = (x: number, y: number) => { const p = me(); p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0; p.body.alt = 0; };
const fails: string[] = [];
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
// Everything said since `from` (the objective is sent when it changes, not every tick).
let from = 0;
const objective = () => msgs.slice(from).join('');
tick(30);

function start() {
  put(1200, 1200);
  const err = room.missions.devJob(pl, 'courier_stash');
  if (err) throw new Error(err);
  return pl.mission!;
}
/** Pick up where the package is, then deliver it. */
function pickUpAndDeliver(st: NonNullable<Player['mission']>) {
  put(st.point!.x, st.point!.y);
  tick(10);
  check(st.stage === 1, 'picked up the package');
  put(st.dest!.x, st.dest!.y);
  tick(10);
  check(pl.mission !== st, 'delivered: the job passed');
}

// 1. Posted.
let st = start();
const ind = st.indoors!, sitter = w.peds.get(st.focus)!;
console.log(`stash in ${st.place}, watch: ${st.watch!.list.map((s) => s.role).join(', ')}`);
check(ind.floor > 0 && floorOf(sitter.body.x) === ind.floor, 'the sitter is up on the floor');
check(st.watch!.list.some((s) => s.role === 'lookout'), 'a lookout in the lobby');
let neighbours = 0, tenants = 0;
const census = w.services!.census, lot = ind.building.place.lot;
const livesHere = (r: { household: number } | undefined) => !!r && census.households[r.household - 1].lot === lot;
for (const p of w.peds.values()) if (p.ai?.post?.doing === 'At their door' && floorOf(p.body.x) === ind.floor) {
  neighbours++;
  if (livesHere(p.resident)) tenants++;
  console.log(`   neighbor: ${shownName(p.npcName ?? '?', p.resident)}`);
}
check(neighbours > 0, `neighbors out at their doors (${neighbours})`);
check(tenants === neighbours, 'the neighbors live in the building');
console.log(`   sitter: ${shownName(sitter.npcName ?? '?', sitter.resident)}`);
check(st.name === sitter.resident?.identity?.name, 'the sitter is one of the city, the job called after him');
const lookoutPed = w.peds.get(st.watch!.list.find((s) => s.role === 'lookout')?.id ?? 0);
console.log(`   lookout: ${shownName(lookoutPed?.npcName ?? '?', lookoutPed?.resident)}`);
const lr = lookoutPed?.resident;
check([lr?.job, lr?.side].some((j) => j?.post?.startsWith('gig/')), 'the lookout was hired for the job');

// 2. The front door: he runs with it; drop him, pick it up where he fell.
const i = ind.building, door = i.place;
const cx = (i.room.x0 + i.room.x1) / 2, cy = (i.room.y0 + i.room.y1) / 2, n = Math.hypot(cx - door.x, cy - door.y);
put(door.x + ((cx - door.x) / n) * 1.2, door.y + ((cy - door.y) / n) * 1.2);
from = msgs.length;
tick(30 * 5);
check(st.watch!.stash === 'held' && /running with the package/.test(objective()), 'seen coming: the sitter runs with it');
put(1200, 1200);
tick(30 * 6);
const ran = Math.hypot(st.point!.x - ind.spot.x, st.point!.y - ind.spot.y) > 2 || floorOf(st.point!.x) !== ind.floor;
check(ran, 'the package goes where he goes');
from = msgs.length;
damagePed(w, sitter, 9999, pl.pid);
tick(5);
check(st.watch!.stash === 'dropped' && /he dropped/.test(objective()), 'dropped where he fell');
pickUpAndDeliver(st);

// 3. Unseen: drop him where he sits, and it's still where it was.
st = start();
const s2 = w.peds.get(st.focus)!, at = { ...st.point! };
put(s2.body.x - Math.cos(s2.aim) * 6, s2.body.y - Math.sin(s2.aim) * 6);
tick(2);
damagePed(w, s2, 9999, pl.pid);
tick(5);
check(st.watch!.stash === 'there' && st.point!.x === at.x && st.point!.y === at.y, 'the package is still where it was');
check(!st.watch!.radioAt, 'the lookout never saw you');
pickUpAndDeliver(st);

console.log(fails.length ? `${fails.length} FAILED` : 'all passed');
process.exit(fails.length ? 1 : 0);
