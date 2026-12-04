// Headless check of the sit-down (server missions/sitDown.ts): the rival's man waits upstairs with his
// crew and a doorman in the lobby, all under a truce. In the front door with your gun away, you're
// sent up and heard out; a gun out gets a warning and, kept out, ends it; turn up on the floor
// without the doorman sending you up, and it's off. `npx tsx scripts/sit-down.ts`
import { floorOf } from '../src/shared/world/levels';
import { UNARMED, WEAPONS } from '../src/shared/packs';
import type { Player } from '../src/server/game/entities';
import type { Resident } from '../src/server/game/census';
import { Room } from '../src/server/room';
import { residentTitle, shownName } from '../src/server/game/professions';

process.env.GRIDLOCK_DATA = 'data-smoke';
const room = new Room('SITD', 4243, 'free');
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
const said = (re: RegExp) => re.test(msgs.slice(-60).join(''));
tick(30);
// A gun to draw, and fists to put it away to.
const gun = WEAPONS.findIndex((s, i) => i !== UNARMED && s.clip > 0);
me().weapons.push({ w: gun, ammo: 60, clip: WEAPONS[gun].clip });
const hold = (w0: number) => { const p = me(); p.wi = p.weapons.findIndex((h) => h.w === w0); };

function start() {
  put(1200, 1200);
  hold(UNARMED);
  const err = room.missions.devJob(pl, 'meet_sitdown');
  if (err) throw new Error(err);
  return pl.mission!;
}
/** In through the front door, where the doorman can see you. */
function frontDoor(st: NonNullable<Player['mission']>) {
  const i = st.indoors!.building, door = i.place;
  const cx = (i.room.x0 + i.room.x1) / 2, cy = (i.room.y0 + i.room.y1) / 2, n = Math.hypot(cx - door.x, cy - door.y);
  put(door.x + ((cx - door.x) / n) * 1.2, door.y + ((cy - door.y) / n) * 1.2);
  tick(45);
}
/** Up on his floor, in front of him. */
function sitDown(st: NonNullable<Player['mission']>) {
  const c = w.peds.get(st.focus)!;
  // Somewhere clear beside him, nothing between you (not through a wall or the desk).
  for (let k = 0; k < 16; k++) {
    const a = c.aim + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), x = c.body.x + Math.cos(a) * 1.4, y = c.body.y + Math.sin(a) * 1.4;
    if (w.statics.resolveCircle({ x, y }, 0.36) || w.statics.raycast(c.body.x, c.body.y, x, y, 1.2)) continue;
    put(x, y);
    return;
  }
  put(c.body.x + Math.cos(c.aim) * 1.4, c.body.y + Math.sin(c.aim) * 1.4);
}

// 1. Posted, under the truce.
let st = start();
const roles = st.watch!.list.map((s) => s.role);
console.log(`sit-down in ${st.place}, watch: ${roles.join(', ')}`);
check(st.indoors!.floor > 0 && floorOf(w.peds.get(st.focus)!.body.x) === st.indoors!.floor, 'their man is up on the job\'s floor');
check(roles.filter((r) => r === 'guard').length === 2 && roles.includes('lookout'), 'two of his crew on the floor, a doorman in the lobby');
check(st.watch!.list.every((s) => w.peds.get(s.id)!.ai!.truce), 'all under the truce');
// The city's own: their man lives or works there, his crew and the doorman hired for it.
for (const s of st.watch!.list) console.log(`   ${s.role}: ${shownName(w.peds.get(s.id)!.npcName ?? '?', w.peds.get(s.id)!.resident)}`);
// Hired for the day (often on the side of their own job: "Office worker & Doorman").
const gig = (r: Resident | undefined) => [r?.job, r?.side].find((j) => j?.post?.startsWith('gig/'));
const titled = (role: string, title: string) => st.watch!.list.filter((s) => s.role === role)
  .every((s) => gig(w.peds.get(s.id)!.resident)?.title === title && !!residentTitle(w.peds.get(s.id)!.resident)?.includes(title));
check(titled('lookout', 'Doorman') && titled('guard', 'Gang muscle'), 'the doorman and his crew hired as what they are');
check(st.name === w.peds.get(st.focus)!.resident?.identity?.name, 'their man is one of the city, the job called after him');

// 2. The front door, gun away: sent up, heard out.
frontDoor(st);
check(st.watch!.meet!.expected && said(/expecting you|Top of the stairs|Up you go/), 'the doorman sends you up');
sitDown(st);
tick(30 * 6);
check(pl.mission !== st, 'heard out: the job passed');
check(!said(/meeting's off|failed/i) || pl.mission !== st, 'nobody went for you');

// 3. A gun out on his floor: a warning; put away, and it goes on.
st = start();
frontDoor(st);
sitDown(st);
hold(gun);
tick(30);
check(st.watch!.meet!.gunAt > 0 && said(/Put that away|Lose the piece|Gun down/), 'a gun out: they tell you to put it away');
hold(UNARMED);
tick(30 * 6);
check(pl.mission !== st && !st.watch!.alarm, 'put away in time: heard out all the same');

// 4. A gun kept out: it's off.
st = start();
frontDoor(st);
sitDown(st);
hold(gun);
tick(30 * 4);
check(pl.mission !== st && !!st.watch!.alarm, 'the gun kept out: the meeting is off');
check(st.watch!.list.some((s) => w.peds.get(s.id)?.ai?.task === 'attack'), 'and his crew go for you');

// 5. Onto his floor the back way (no doorman sent you up): it's off.
st = start();
const fl = st.indoors!.building.floors[st.indoors!.floor - 1];
put(fl.lift.x, fl.lift.y);
tick(15);
// Out of the stairwell and across the floor to him.
sitDown(st);
tick(45);
check(pl.mission !== st && !!st.watch!.alarm, 'up the back way, unannounced: the meeting is off');
hold(UNARMED);

console.log(fails.length ? `${fails.length} FAILED` : 'all passed');
process.exit(fails.length ? 1 : 0);
