// Headless check of the sidewalk robots (packs ServiceSpec `rovers`, ped `swifty`, behaviour 'rover';
// server systems/rovers.ts, roverTalk.ts): they turn up around a player without being anyone's
// resident, each with a name or unit number; run orders on the sidewalks (on the road only crossing
// it), collecting at a shop or loaded off the van and dropping at a door, carrying the order between;
// stop and talk when you press E, then carry on; give up their order when the lid's broken
// (reporting you, with a text from the firm), complain once righted after a knock, and go on your
// kill count when wrecked (no murder); don't count against the street's people; and a wrecked one
// is no medic's business.
// `npx tsx scripts/rovers.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-rovers-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, ZONES, SERVICES, pedIndex } = await import('../src/shared/packs');
const { needsMedic } = await import('../src/server/game/ai/medicalScene');
const { faceTalk } = await import('../src/server/game/systems/faceTalk');
const { roverCargo, roverOpen } = await import('../src/server/game/systems/rovers');
const { damagePed } = await import('../src/server/game/combat/damage');
const { PEDS, ITEMS } = await import('../src/shared/packs');
const { PK } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ROVERS', RULES.citySeed);
room.stop();
/** What the player's been sent: the robots' lines among it. */
const sent: string[] = [];
const joined = room.join('Watcher', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const SWIFTY = pedIndex('swifty');
const fleet = SERVICES.find((s) => s.rovers)!.rovers!;
const robots = () => [...w.peds.values()].filter((p) => p.arch === SWIFTY && !p.dead);

// Stand on a sidewalk in a busy part of town.
const busy = ZONES.findIndex((z) => z.id === 'commercial');
const block = w.city.blocks.find((b) => b.zone === busy)!;
me.body.x = (block.rect.x0 + block.rect.x1) / 2; me.body.y = block.rect.y0 + 1;

/** What each robot did, sampled every half second. */
const seen = new Map<number, { from: { x: number; y: number }; far: number; doors: number; standing: boolean; pickups: number; wasPicking: boolean }>();
let offPavement = 0, samples = 0, unladen = 0;
const tick = (s: number) => {
  for (let k = 0; k < s * 30; k++) {
    pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]);
    room.tick();
    if (k % 15) continue;
    for (const r of robots()) {
      let s0 = seen.get(r.id);
      if (!s0) { s0 = { from: { x: r.body.x, y: r.body.y }, far: 0, doors: 0, standing: false, pickups: 0, wasPicking: false }; seen.set(r.id, s0); }
      s0.far = Math.max(s0.far, Math.hypot(r.body.x - s0.from.x, r.body.y - s0.from.y));
      const standing = r.ai?.task === 'stand' && r.ai.post?.doing === 'Making a delivery';
      if (standing && !s0.standing) s0.doors++;
      s0.standing = standing;
      const picking = r.ai?.task === 'stand' && r.ai.post?.doing === 'Picking up an order';
      if (picking && !s0.wasPicking) s0.pickups++;
      s0.wasPicking = picking;
      // Just loaded, it has something in its lid.
      if (picking && !roverCargo(r)) unladen++;
      samples++;
      // On the road only crossing it (or down a back alley, which has no sidewalk of its own).
      const road = w.map.onRoad(r.body.x, r.body.y), seg = road ? w.map.nearestSegment(r.body.x, r.body.y).seg : null;
      if (road && r.ai?.crossing !== 'walking' && !seg?.alley && r.ai?.task !== 'flee') offPavement++;
    }
  }
};

tick(150);
// An order's two legs can take a while: a little longer for a first drop if need be.
const drops = () => [...seen.values()].reduce((n, s) => n + s.doors, 0);
for (let i = 0; i < 4 && !drops(); i++) tick(30);
const out = robots();
if (process.argv.includes('--why')) for (const r of out) {
  const g = r.commute?.entrance;
  console.log(r.npcName, r.ai?.task, g ? `to door ${Math.hypot(g.x - r.body.x, g.y - r.body.y).toFixed(0)} m` : 'no door', `speed ${Math.hypot(r.body.vx, r.body.vy).toFixed(2)}`, `went ${seen.get(r.id)?.far.toFixed(0)} m`);
}
check(out.length > 0 && out.length <= fleet.near + 2, `robots out around the player (${out.length}, the fleet keeps ${fleet.near})`);
const persona = PEDS[SWIFTY].rover!.persona;
const unitName = PEDS[SWIFTY].rover!.awake?.unit.name;
check(out.every((r) => !r.resident && (/^Swifty \d{4}$/.test(r.npcName ?? '') || persona.names.includes(r.npcName ?? '') || r.npcName === unitName)),
  `nobody's resident, each a name or unit number (${out.map((r) => r.npcName).join(', ')})`);
const doors = [...seen.values()].reduce((n, s) => n + s.doors, 0);
check(doors > 0, `they wait at doors (${doors} deliveries by ${seen.size} robots)`);
const pickups = [...seen.values()].reduce((n, s) => n + s.pickups, 0);
check(pickups > 0 && unladen === 0, `they collect orders at shops (${pickups} pickups), loaded every time`);
check(out.filter((r) => roverCargo(r)).length > 0, `some are carrying an order (${out.map((r) => roverCargo(r) ?? '-').join(', ')})`);

// Walk up to one and press E: it stops and says something, then goes on with its order.
const farOff = (r: (typeof out)[number]) => { const g = r.commute?.entrance; return !!g && Math.hypot(g.x - r.body.x, g.y - r.body.y) > 30; };
const talker = out.find((r) => r.ai?.task === 'wander' && farOff(r));
if (talker) {
  me.body.x = talker.body.x + 1.5; me.body.y = talker.body.y;
  sent.length = 0;
  faceTalk(w, room.missions, pl, talker.id);
  check(talker.ai?.task === 'chat', `it stops to talk (${talker.ai?.task})`);
  const said = sent.find((m) => m.includes('storyLines') && m.includes(talker.npcName ?? '?'));
  check(!!said, `it says something (${said?.slice(0, 90) ?? 'nothing'})`);
  const wasAt = { x: talker.body.x, y: talker.body.y };
  me.body.x += 30;
  tick(15);
  check(talker.ai?.task !== 'chat' && Math.hypot(talker.body.x - wasAt.x, talker.body.y - wasAt.y) > 3, `then it carries on (${talker.ai?.task})`);
} else check(false, 'a robot on the move to talk to');
const moved = [...seen.values()].filter((s) => s.far > 15).length;
check(moved >= Math.ceil(seen.size / 2), `they get about (${moved} of ${seen.size} went 15 m or more)`);
check(offPavement / Math.max(1, samples) < 0.03, `on the sidewalks (on the road outside a crossing ${offPavement} of ${samples} samples)`);

// The depot's people are census residents: a dispatcher, robot technicians and loaders among them.
const depot = SERVICES.findIndex((s) => s.rovers);
const crew = room.census.residents.filter((c) => c.job && w.city.lots[c.job.lot]?.service === depot);
const has = (id: string) => crew.filter((c) => c.profession === id).length;
check(has('bot_tech') > 0 && has('bot_loader') > 0 && has('dispatcher') > 0,
  `the depot's crew from the census (${has('dispatcher')} dispatchers, ${has('bot_tech')} technicians, ${has('bot_loader')} loaders of ${crew.length})`);

// They aren't counted as the street's people.
const people = [...w.peds.values()].filter((p) => !p.player && !p.dead && !p.vehicle && p.arch !== SWIFTY).length;
check(people > 0, `people still about with them (${people})`);

// Trouble. Two blows break a laden one's lid: its order falls out, it shouts, you're reported and
// texted, and it's on your record.
for (let i = 0; i < 18 && !robots().some((r) => roverCargo(r)); i++) tick(10);
const laden = robots().find((r) => roverCargo(r));
if (laden) {
  const cargo = roverCargo(laden)!;
  me.body.x = laden.body.x + 1; me.body.y = laden.body.y;
  sent.length = 0;
  const heat = pl.heat;
  damagePed(w, laden, 5, me.id, { melee: true });
  check(roverCargo(laden) === cargo && !roverOpen(laden), 'one blow and the lid holds');
  damagePed(w, laden, 5, me.id, { melee: true });
  const fell = [...w.pickups.values()].find((k) => k.type === PK.item && ITEMS[k.weapon]?.id === cargo && Math.hypot(k.x - laden.body.x, k.y - laden.body.y) < 2);
  check(!!fell && roverOpen(laden) && !roverCargo(laden), `the second breaks it open and the ${cargo} falls out`);
  check(pl.heat >= heat + PEDS[SWIFTY].rover!.report, `it reports you (heat ${heat} to ${pl.heat})`);
  check(sent.some((m) => m.includes('"t":"text"') && m.includes(persona.sender)), `${persona.sender} texts you`);
  check(sent.some((m) => m.includes('storyLines')), 'it shouts');
  check(pl.robots?.robbed === 1, `on your record (robbed ${pl.robots?.robbed})`);
} else check(false, 'a robot carrying an order to rob');

// Knocked over, it rights itself and complains.
const tip = robots().find((r) => r !== laden && r.down <= 0);
if (tip) {
  sent.length = 0;
  me.body.x = tip.body.x + 2; me.body.y = tip.body.y;
  tip.down = 1.2; tip.lastHitBy = me.id; tip.lastHitT = w.time;
  tick(3);
  check(tip.down <= 0 && sent.some((m) => m.includes('storyLines') && m.includes(tip.npcName ?? '?')), 'knocked over, it gets up and complains');
  check(pl.robots?.tipped === 1, `on your record (tipped ${pl.robots?.tipped})`);
}

// Wrecked: on your kill count, and no murder.
const wreck = robots().find((r) => r !== laden && r !== tip);
if (wreck) {
  const murders = pl.crimes.murder ?? 0;
  damagePed(w, wreck, 999, me.id);
  check(wreck.dead && pl.robots?.wrecked === 1 && (pl.crimes.murder ?? 0) === murders, `wrecked, it's on your kill count, not a murder (wrecked ${pl.robots?.wrecked})`);
}

// Wrecked, no ambulance comes for it.
const r = out[0];
if (r) { r.dead = true; r.hp = 0; check(!needsMedic(r), 'a wrecked robot needs no medic'); }

console.log(failures ? `${failures} check(s) failed` : 'all rover checks passed');
process.exit(failures ? 1 : 0);
