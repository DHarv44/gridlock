// Headless check of the story (docs/MISSIONS.md): every mission's content is sound (lint), and 1.1
// "Four Minutes" plays through on a real room: the marker at the depot, walking in starts it, the
// panels and the scene wait for you, Benny rides along, four drops (one at a business's counter) carried by hand,
// back to the depot, passed and paid; then 1.2 (the clock, the bathroom meter, signatures, docked
// pay) and the repeat shifts. `npx tsx scripts/story.ts`
import { rmSync } from 'node:fs';
// A fresh start every run: a room saved by the last one would have the missions done already.
rmSync('data-smoke/story', { recursive: true, force: true });
process.env.GRIDLOCK_DATA = 'data-smoke/story';
const { Room } = await import('../src/server/room');
const { DISTRICTS, PEDS, RULES, STORY, VEHICLES } = await import('../src/shared/packs');
const { seatPed, unseatPed, spawnVehicle, removeVehicle } = await import('../src/server/game/factory');
const { vehicleIndex, itemIndex, weaponIndex, ZONES } = await import('../src/shared/packs');
const { VERBS } = await import('../src/server/game/story/verbs');
const { placeAt } = await import('../src/server/game/story/run');
const { fleetOf } = await import('../src/server/game/systems/depotYard');
const { MarkKind } = await import('../src/shared/marks');
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) < 0.1;
const { PANEL_ART } = await import('../src/client/story/panelArt');
type S2C = import('../src/shared/protocol').S2C;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// ── Lint: every mission's verbs, cast, vehicles, spots, panels and needs are real. ──
const ids = new Set(STORY.map((m) => m.id));
for (const m of STORY) {
  const bad: string[] = [];
  const houses = new Set(m.steps.flatMap((s) => (s.do === 'street' ? s.houses : [])));
  const spot = (ref: string) => {
    const [kind, id] = ref.split(':');
    if (kind === 'you') return;
    if (kind === 'actor' && !m.cast[id]) bad.push(`no cast "${id}"`);
    else if (['house', 'lawn', 'yard', 'kerb', 'inside'].includes(kind)) { if (!houses.has(id)) bad.push(`no house "${id}" on its street`); }
    else if (kind === 'district') { if (!DISTRICTS.some((d) => d.name.toLowerCase() === id)) bad.push(`no district "${id}"`); }
    else if (!['place', 'bay', 'actor', 'vehicle'].includes(kind)) bad.push(`bad spot "${ref}"`);
  };
  const cast = (id: string | undefined) => { if (id && !m.cast[id]) bad.push(`unknown cast "${id}"`); };
  const said = (lines: [string, string][] = []) => { for (const [who] of lines) if (who !== 'you' && !m.cast[who]) bad.push(`"${who}" speaks but isn't in the cast`); };
  for (const [id, c] of Object.entries(m.cast)) if (!PEDS.some((p) => p.id === c.arch)) bad.push(`${id}: no ped "${c.arch}"`);
  for (const n of m.needs) if (!ids.has(n)) bad.push(`needs unknown "${n}"`);
  spot(m.start.at);
  for (const s of m.steps) {
    if (!(s.do in VERBS)) { bad.push(`no verb "${s.do}"`); continue; }
    if (s.do === 'panels') for (const p of s.panels) if (p.art && !PANEL_ART.includes(p.art)) bad.push(`no panel art "${p.art}"`);
    if (s.do === 'scene') { said(s.lines); if (s.focus) spot(s.focus); }
    if (s.do === 'say') { said(s.lines); for (const l of s.any ?? []) said(l); if (!s.lines?.length && !s.any?.length) bad.push('a say with nothing to say'); }
    if (s.do === 'spawn') { if (!m.cast[s.actor]) bad.push(`spawns unknown "${s.actor}"`); spot(s.at); }
    if (s.do === 'vehicle') { if (!VEHICLES.some((v) => v.id === s.model)) bad.push(`no vehicle "${s.model}"`); spot(s.at); }
    if (s.do === 'board') for (const r of s.riders ?? []) if (!m.cast[r]) bad.push(`rider unknown "${r}"`);
    if (s.do === 'go') spot(s.to);
    if (s.do === 'deliver') {
      spot(s.from);
      for (const l of [...(s.say ?? []), ...(s.arrive ?? []), ...(s.sign?.lines ?? [])]) said(l);
      for (const c of s.sign?.who ?? []) if (!m.cast[c]) bad.push(`signs as unknown "${c}"`);
    }
    if (s.do === 'meter') { said(s.warn); said(s.full); }
    if (s.do === 'street') spot(s.near);
    if (s.do === 'door') { spot(s.at); cast(s.who); said(s.lines); }
    if (s.do === 'pickup') { spot(s.at); said(s.lines); }
    if (s.do === 'dog' && !s.stop) { for (const r of [s.at, s.guard]) if (r) spot(r); said(s.barks); if (!VEHICLES.some((v) => v.id === (s.model ?? 'dog') && v.movement === 'legs')) bad.push(`no animal "${s.model}"`); }
    if (s.do === 'watch') { cast(s.actor); for (const r of [s.at, s.area]) if (r) spot(r); said(s.seen); }
    if (s.do === 'loop' && !s.stop) {
      cast(s.driver); said(s.notice?.lines);
      if (!VEHICLES.some((v) => v.id === (s.model ?? 'swiftbox_truck'))) bad.push(`no vehicle "${s.model}"`);
      if (s.zone && !ZONES.some((z) => z.id === s.zone)) bad.push(`no zone "${s.zone}"`);
    }
    if (s.do === 'doors') said(s.tyres);
    if (s.do === 'arm') { said(s.lines); if (weaponIndex(s.weapon) < 0) bad.push(`no weapon "${s.weapon}"`); }
    if (s.do === 'handin') { spot(s.at); said(s.lines); if (itemIndex(s.item) < 0) bad.push(`no item "${s.item}"`); }
    // A vehicle a step follows, shoots or picks up after is one the mission put out.
    if ((s.do === 'tail' || s.do === 'doors' || s.do === 'collect') && !m.steps.some((o) => (o.do === 'loop' || o.do === 'vehicle') && o.id === s.vehicle)) bad.push(`no vehicle "${s.vehicle}" put out`);
    if (s.do === 'collect') {
      const put = m.steps.find((o) => (o.do === 'loop' || o.do === 'vehicle') && o.id === s.vehicle) as { model?: string } | undefined;
      if (!VEHICLES.find((v) => v.id === (put?.model ?? 'swiftbox_truck'))?.cargoDoors) bad.push(`"${s.vehicle}" has no doors to spill from`);
    }
  }
  check(!bad.length, `${m.id} "${m.title}" lints clean${bad.length ? `: ${bad.join('; ')}` : ''}`);
}

// ── 1.1 played through. ──
const got: S2C[] = [];
const room = new Room('STRY', RULES.citySeed);
room.stop();
const pl = room.join('Driver', { send: (s: string) => got.push(JSON.parse(s)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
const last = <T extends S2C['t']>(t: T) => [...got].reverse().find((m) => m.t === t) as Extract<S2C, { t: T }> | undefined;
/** How the last mission ended (passed / failed). */
const result = () => (([...got].reverse().find((m) => m.t === 'mission' && m.result)) as Extract<S2C, { t: 'mission' }> | undefined)?.result;
const put = (x: number, y: number) => { me.body.x = x; me.body.y = y; me.body.vx = me.body.vy = 0; };
/** The depot's van lot's bay a vehicle stands in (backed in, facing the aisle), if any. */
const bayOf = (v: { body: { x: number; y: number; angle: number } }) => {
  const lot = fleetOf(w, w.city.services.find((s) => s.verb === 'depot')!.lot);
  return lot?.all.find((b) => Math.hypot(b.x - v.body.x, b.y - v.body.y) < 0.5 && Math.abs(Math.sin((b.angle - v.body.angle) / 2)) < 0.05);
};
/** To the van's cargo doors, where the marker hints a box is to be had. */
const toVan = () => { const h = run()?.point?.hint ?? run()?.point; if (h) put(h.x, h.y); };
/** Into the bay the arrow's on, and stopped. */
const parkIn = (v: { body: { x: number; y: number; vx: number; vy: number } }) => {
  for (let k = 0; k < 90 && run()?.mission.steps[run()!.step].do !== 'go'; k++) tick();
  const p = run()!.point!;
  Object.assign(v.body, { x: p.x, y: p.y, vx: 0, vy: 0 });
};

tick(20);
const marks = last('story')?.markers ?? [];
const m11 = marks.find((m) => m[0] === '1.1');
check(!!m11, `1.1's marker is sent (${marks.length} marker${marks.length === 1 ? '' : 's'})`);
const depot = w.city.services.find((s) => s.verb === 'depot');
check(!!m11 && !!depot && Math.hypot(m11[4] - depot.x, m11[5] - depot.y) < 1, 'it stands at the Swiftbox depot');
check(got.some((m) => m.t === 'text' && m.from === 'Swifty'), 'Swifty texts you to report in');

put(m11![4], m11![5]);
tick(2);
const run = () => pl.storyRun;
check(!!run(), 'walking into the marker starts it');
const panels = last('storyPlay');
check(!!panels?.panels?.length, `the panels play (${panels?.panels?.length ?? 0})`);
tick(30);
check(run()?.step === 0, 'they wait for you to have read them');
room.onMessage(pl, { t: 'storyAck', id: panels!.id });
tick(2);
const scene = last('storyPlay');
check(!!scene?.scene && scene.id !== panels!.id, `then the scene (${scene?.scene?.lines.length ?? 0} lines)`);
const benny = run()?.actors.get('benny');
check(!!benny && w.peds.get(benny)?.npcName === 'Kenny Butz', 'Benny is there, as Kenny Butz');
check(typeof scene?.scene?.focus === 'number' && scene.scene.focus === benny, 'the camera is on him');
room.onMessage(pl, { t: 'storyAck', id: scene!.id });
tick(2);
const van = w.vehicles.get(run()!.vehicles.get('van')!);
check(!!van && van.spec.id === 'swiftbox_van', 'a Swiftbox van is parked for you');
{
  const b = w.peds.get(benny!)!, far = (p: { x: number; y: number }) => Math.round(Math.hypot(p.x - depot!.x, p.y - depot!.y));
  check(far(b.body) <= 8, `Benny is by the depot door (${far(b.body)} m)`);
  check(!!van && !!bayOf(van), `the van's backed into a bay in the depot's van lot (${bayOf(van!)?.label}, ${far(van!.body)} m from the door)`);
}
check(last('mission')?.m?.objective === 'Get in the Swiftbox van', `the objective: "${last('mission')?.m?.objective}"`);
seatPed(w, me, van!, 0);
tick(2);
check(van!.seats.includes(benny!), 'Benny gets in beside you');

// The drops: pull up, get out, take the box from the back, carry it to the door.
let drops = 0, shops = 0;
{
  const route = (run()!.s as { drops: { street: { x: number; y: number } }[] }).drops.map((d) => d.street);
  const legs = route.map((p, i) => Math.round(Math.hypot(p.x - (i ? route[i - 1] : depot!).x, p.y - (i ? route[i - 1] : depot!).y)));
  // Out from the depot (which can be well away from the houses), then a street or two between drops.
  check(legs.length > 0 && legs[0] < 2000 && legs.slice(1).every((d) => d >= 80 && d < 600), `the route: out to the houses, then a street or two between drops (${legs.join(', ')} m)`);
}
for (let k = 0; k < 6 && run()?.mission.steps[run()!.step].do === 'deliver'; k++) {
  const s = run()!.s as { drops: { door: { x: number; y: number }; street: { x: number; y: number }; entry?: { x: number; y: number }; what: string; name: string }[]; i: number; phase: string };
  const drop = s.drops[s.i];
  check(run()!.objective.endsWith(drop.name), `drop ${s.i + 1}: "${run()!.objective}"`);
  const doorstep = drop.what === 'house' ? drop.door : drop.entry!, mk = run()!.point!;
  check(mk.kind === MarkKind.Drop && near(mk, doorstep), `drop ${s.i + 1}: the marker's a drop on its door, not the curb`);
  if (me.vehicle !== van!.id) seatPed(w, me, van!, 0);
  van!.body.x = drop.street.x; van!.body.y = drop.street.y; van!.body.vx = van!.body.vy = 0;
  tick(2);
  unseatPed(w, me, true);
  tick(2);
  check(s.phase === 'take', `drop ${s.i + 1}: pulled up at the curb, "${run()!.objective}"`);
  const hint = run()!.point!.hint;
  check(!!hint && near(run()!.point!, doorstep), `drop ${s.i + 1}: the marker stays on the door, the van's doors only hinted`);
  put(hint?.x ?? 0, hint?.y ?? 0);
  tick(2);
  check(!!me.carrying && s.phase === 'carry', `drop ${s.i + 1}: carrying the box ("${run()!.objective}")`);
  const at = s.i;
  if (drop.what === 'business') {
    // Outside: the marker's on its door, still there in the doorway; inside, on the counter.
    check(/inside/.test(run()!.objective) && near(run()!.point!, drop.entry!), `drop ${at + 1}: a business, "${run()!.objective}"`);
    put(drop.entry!.x, drop.entry!.y); tick(2);
    check(near(run()!.point!, drop.entry!), `drop ${at + 1}: in its doorway the marker doesn't hop on`);
    put(drop.door.x, drop.door.y); tick(2);
  } else {
    check(run()!.objective === 'Carry the box to the front door', `drop ${at + 1}: a house, "${run()!.objective}"`);
    put(drop.door.x, drop.door.y);
    tick(2);
  }
  check(!me.carrying && (s.i === at + 1 || run()?.s !== s), `drop ${at + 1}: delivered (${drop.what})`);
  drops++; if (drop.what === 'business') shops++;
}
check(drops === 4 && shops === 1, `four drops, one at a business's counter (${drops}, ${shops})`);
check(got.some((m) => m.t === 'storyLines' && m.lines.some(([n, t]) => n === 'Swifty' && t.startsWith('Delivered!'))), 'Swifty marks them delivered');

// Back to the depot: into a free bay in its van lot.
seatPed(w, me, van!, 0);
for (let k = 0; k < 90 && run()?.mission.steps[run()!.step].do !== 'go'; k++) tick();
{
  const target = fleetOf(w, depot!.lot)?.all.find((b) => Math.hypot(b.x - run()!.point!.x, b.y - run()!.point!.y) < 0.1);
  check(!!target && run()?.objective === `Park the van back at the depot: bay ${target.label}`, `then: "${run()?.objective}", the arrow on that bay`);
  // Someone else parks in it first: the arrow moves to another free one.
  const other = spawnVehicle(w, vehicleIndex('swiftbox_van'), target!.x, target!.y, target!.angle, -1);
  tick(30);
  const moved = run()!.point!;
  check(Math.hypot(moved.x - target!.x, moved.y - target!.y) > 2 && run()!.objective !== `Park the van back at the depot: bay ${target!.label}`, `taken by another van: the arrow moves on (${run()!.objective})`);
  removeVehicle(w, other, true);
  // Pulled up near it, but not in it: not done.
  Object.assign(van!.body, { x: moved.x + 4, y: moved.y + 4, vx: 0, vy: 0 });
  tick(30);
  check(!!run() && run()!.mission.steps[run()!.step].do === 'go', 'pulled up beside the bay: not parked yet');
}
parkIn(van!);
const cash = pl.cash;
tick(2);
check(got.some((m) => m.t === 'storyLines' && m.lines.some(([, t]) => t.includes('4.2 stars'))), 'Swifty gives you your 4.2 stars');
tick(30 * 7);
check(!run(), 'the mission is over');
// (The next mission's "Go to ..." can follow it straight away.)
check(result() === 'passed', 'MISSION PASSED');
check(pl.met.has('story:1.1') && pl.cash === cash + 120, `kept with the character, and paid $${pl.cash - cash}`);
tick(20);
check(!(last('story')?.markers ?? []).some((m) => m[0] === '1.1'), "1.1's marker is gone");

// Every office's and apartment's door in the city is somewhere to stand (a drop can be any of them).
{
  const all = w.city.interiors.flatMap((i) => i.floors.flatMap((f) => f.doors));
  const blocked = all.filter((d) => w.statics.resolveCircle({ x: d.x, y: d.y }, 0.4));
  check(all.length > 100 && !blocked.length, `all ${all.length} office and apartment doors are clear (${blocked.length} blocked)`);
}

// ── A game day to drive around first: 1.2 waits (`gap`), the depot has shifts meanwhile. ──
{
  const marks = () => last('story')?.markers ?? [];
  tick(20);
  check(!marks().some((m) => m[0] === '1.2') && marks().some((m) => m[0] === 'shift'), '1.2 waits; the depot offers shifts meanwhile');
  w.gameMinutes += 23 * 60; if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
  tick(20);
  check(!marks().some((m) => m[0] === '1.2'), '23 game hours on: still waiting');
  w.gameMinutes += 61; if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
  tick(20);
  check(marks().some((m) => m[0] === '1.2'), 'a game day on: 1.2 opens');
}

// ── 1.2 "Time Off Task": eight drops against the clock, a bathroom meter, two signatures. ──
{
  const m12 = (last('story')?.markers ?? []).find((m) => m[0] === '1.2');
  const ms = (last('story')?.markers ?? []).find((m) => m[0] === 'shift');
  const apart = m12 && ms ? Math.hypot(m12[4] - ms[4], m12[5] - ms[5]) : 0;
  check(!!m12 && !!ms && apart > 5 && apart < 9, `1.2's marker is at the depot, the shift's still there beside it (${apart.toFixed(1)} m)`);
  check(got.some((m) => m.t === 'text' && m.body.includes('Priority Route')), 'Swifty texts you about a Priority Route');
  if (me.vehicle) unseatPed(w, me, true);
  put(m12![4] + 40, m12![5]); tick(2); put(m12![4], m12![5]); tick(2);
  check(run()?.mission.id === '1.2', '1.2 starts');
  const p12 = last('storyPlay')!;
  room.onMessage(pl, { t: 'storyAck', id: p12.id }); tick(2);
  const s12 = last('storyPlay')!;
  check(!!s12.scene && w.peds.get(run()!.actors.get('benny')!)?.npcName === 'Benny Lutes', `the break room panels (${p12.panels?.length}), then Benny, as Benny Lutes`);
  room.onMessage(pl, { t: 'storyAck', id: s12.id }); tick(2);
  const v12 = w.vehicles.get(run()!.vehicles.get('van')!)!;
  seatPed(w, me, v12, 0); tick(3);
  const info = last('mission')?.m;
  check(!!info?.ends && info.meter?.[0] === 'Bathroom', `the job panel has the route clock (${Math.round((info!.ends - w.time * 1000) / 1000)} s) and the bathroom meter`);
  // Driving fills it; nearly full, Benny mentions the bottle.
  const r = run()!;
  r.meters[0].v = 0.799;
  for (let k = 0; k < 10; k++) { v12.body.vx = 6; v12.body.vy = 0; tick(); }
  check(r.meters[0].v > 0.8 && got.some((m) => m.t === 'storyLines' && m.lines.some(([, t]) => t.includes('Bottle'))), `driving fills it (${r.meters[0].v.toFixed(3)}); Benny mentions the bottle`);
  // A diner empties it, and the time in there is noted.
  const diner = w.city.interiors.find((i) => i.property && i.place.verb !== 'home' && placeAt(w, (i.room.x0 + i.room.x1) / 2, (i.room.y0 + i.room.y1) / 2) === 'diner');
  unseatPed(w, me, true);
  put((diner!.room.x0 + diner!.room.x1) / 2, (diner!.room.y0 + diner!.room.y1) / 2);
  tick(30 * 4);
  check(r.meters[0].v < 0.4 && r.vars.offtask > 3 && r.docked > 0, `four seconds in a diner: meter ${r.meters[0].v.toFixed(2)}, ${r.vars.offtask.toFixed(1)} s off task, $${r.docked.toFixed(2)} docked`);
  let n = 0, signed = 0, shops = 0;
  for (let k = 0; k < 12 && run()?.mission.steps[run()!.step].do === 'deliver'; k++) {
    const st = run()!.s as { drops: { door: { x: number; y: number }; street: { x: number; y: number }; what: string; wait?: number }[]; i: number; phase: string };
    const drop = st.drops[st.i];
    // The last one runs late.
    if (st.i === st.drops.length - 1) r.clock!.ends = w.time - 130;
    if (me.vehicle !== v12.id) seatPed(w, me, v12, 0);
    v12.body.x = drop.street.x; v12.body.y = drop.street.y; v12.body.vx = v12.body.vy = 0;
    tick(2); unseatPed(w, me, true); tick(2);
    toVan(); tick(2);
    put(drop.door.x, drop.door.y); tick(2);
    if (drop.wait) {
      check(st.phase === 'sign' && run()!.objective.startsWith('Wait for the customer'), `drop ${st.i + 1}: signature required, waiting ${drop.wait} s`);
      tick(30 * (drop.wait + 1));
      const who = ['halvorsen', 'abernathy'][signed];
      check(!!run()!.actors.get(who) && got.some((m) => m.t === 'storyLines' && m.lines[0]?.[2] === run()!.actors.get(who)), `drop ${st.i + 1}: ${who} comes down and signs`);
      signed++;
    }
    n++; if (drop.what === 'business') shops++;
  }
  check(n === 8 && signed === 2 && shops >= 1 && shops <= 2, `eight drops (${n}), two signed for (${signed}), ${shops} at a business's counter`);
  check(r.vars.late > 120, `the last drop ran ${Math.round(r.vars.late)} s over the clock`);
  seatPed(w, me, v12, 0);
  tick(2);
  parkIn(v12);
  const before = pl.cash;
  tick(2);
  const said = (s: string) => got.some((m) => m.t === 'storyLines' && m.lines.some(([, t]) => t.includes(s)));
  check(said('behind your Swifty Standard') && said('of time off task'), 'Swifty notes the late route, and the time off task');
  check(!said('Your bladder has been named') && !said('You beat your Swifty Standard'), "and doesn't say the lines for an on-time, no-break route");
  tick(30 * 15);
  const docked = Math.round(r.docked);
  check(!run() && result() === 'passed' && pl.met.has('story:1.2'), '1.2 passed');
  check(docked > 30 && pl.cash === before + 180 - docked, `paid $${pl.cash - before} ($${docked} docked off $180)`);
}

// ── Swiftbox shifts: open after 1.1, again and again, a different route each time, until fired. ──
const routes: string[] = [], counts: number[] = [];
for (let n = 0; n < 3; n++) {
  tick(20);
  const sm = (last('story')?.markers ?? []).find((m) => m[0] === 'shift');
  check(!!sm, `shift ${n + 1}: its marker is at the depot`);
  if (!sm) break;
  if (me.vehicle) unseatPed(w, me, true);
  check(!run(), `shift ${n + 1}: finishing at the depot doesn't start it under you`);
  // Straight from the van in its bay to the marker (no wandering off first).
  put(sm[4], sm[5]);
  tick(2);
  check(run()?.mission.id === 'shift', `shift ${n + 1}: walking straight in starts it`);
  const sv = w.vehicles.get(run()!.vehicles.get('van')!)!;
  check(!!bayOf(sv), `shift ${n + 1}: its van's in a bay (${bayOf(sv)?.label})`);
  seatPed(w, me, sv, 0);
  tick(2);
  const s = run()!.s as { drops: { door: { x: number; y: number }; street: { x: number; y: number } }[] };
  routes.push(s.drops.map((d) => `${Math.round(d.street.x)},${Math.round(d.street.y)}`).join(' '));
  counts.push(s.drops.length);
  for (let k = 0; k < 10 && run()?.mission.steps[run()!.step].do === 'deliver'; k++) {
    const st = run()!.s as typeof s & { i: number };
    const drop = st.drops[st.i];
    if (me.vehicle !== sv.id) seatPed(w, me, sv, 0);
    sv.body.x = drop.street.x; sv.body.y = drop.street.y; sv.body.vx = sv.body.vy = 0;
    tick(2); unseatPed(w, me, true); tick(2);
    toVan(); tick(2);
    put(drop.door.x, drop.door.y); tick(2);
  }
  seatPed(w, me, sv, 0);
  tick(2);
  parkIn(sv);
  const before = pl.cash;
  tick(4);
  check(!run() && result() === 'passed' && pl.cash === before + 60, `shift ${n + 1}: ${counts[n]} drops, passed, paid $${pl.cash - before}`);
}
check(new Set(routes).size === routes.length, `every shift's route is different (${counts.join(', ')} drops)`);
check(!pl.met.has('story:shift'), 'a shift is a job, not story credit');
pl.met.add('story:1.6');
tick(20);
check(!(last('story')?.markers ?? []).some((m) => m[0] === 'shift'), 'fired (1.6 passed): no more shifts');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
