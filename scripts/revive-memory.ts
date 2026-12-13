// Headless checks of getting someone other than a player up, and their memory of it both ways
// (server systems/revive.ts reviveNpc, game/feelings.ts): a resident a player kills lies revivable;
// another player holding the action button over them gets them up (the reviver kneels at it), and
// they say thank you; they owe that player their life (card, inspection, how they greet them, coming
// over when they see them) and never forgive the one who killed them (card, inspection, fear or a
// fight and a line when they see them); their family warms to the one who saved them; all of it
// survives a restart with the census; a medic's revive gets them up but credits no player.
// `npx tsx scripts/revive-memory.ts` (any universe: `npx tsx scripts/universe.ts redrock revive-memory`)
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-revmem-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { CALLS, CHATTER, PEDS, RULES } = await import('../src/shared/packs');
const { BTN, PF, TICK_HZ } = await import('../src/shared/protocol');
const { killPed } = await import('../src/server/game/combat/damage');
const { removePed, spawnPed } = await import('../src/server/game/factory');
const { pedFlags, reviveWork } = await import('../src/server/game/systems/snapshot');
const { reviveNpc } = await import('../src/server/game/systems/revive');
const { cardOf, moodOf } = await import('../src/server/game/systems/meet');
const { faceTalk } = await import('../src/server/game/systems/faceTalk');
const { inspectEntity } = await import('../src/server/game/inspection');
const { relatives } = await import('../src/server/game/kinship');
import type { S2C } from '../src/shared/protocol';
import type { Resident } from '../src/server/game/census';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('RMEM', RULES.citySeed);
room.stop();
const w = room.world;
type Meet = Extract<S2C, { t: 'meet' }>;
const join2 = (name: string) => {
  const heard: S2C[] = [];
  const pl = room.join(name, { send: () => {}, close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  pl.send = (m) => { heard.push(m as S2C); };
  return { pl, heard, meets: () => heard.filter((m): m is Meet => m.t === 'meet'), notes: () => heard.filter((m) => m.t === 'msg').map((m) => (m as { text?: string }).text ?? '') };
};
const sam = join2('Sam'), kai = join2('Kai');
const S = sam.pl, K = kai.pl;
const ped = (pl: typeof S) => w.peds.get(pl.pid)!;
const medicsOff = () => { for (const s of [...w.squads.values()]) if (s.key === 'medic') for (const id of s.members) { const m = w.peds.get(id); if (m) removePed(w, m); } };
let seq = 1;
const run = (secs: number, holding: (typeof S)[] = []) => {
  for (let i = 0; i < secs * TICK_HZ; i++) {
    for (const h of holding) h.queue.push([seq++, 0, 0, 0, 0, 0, BTN.act, -1]);
    medicsOff();
    room.tick();
  }
};
const place = (pl: typeof S, x: number, y: number) => { const b = ped(pl).body; b.x = x; b.y = y; b.vx = b.vy = 0; };
const lineOf = (lines: string[], says: string | undefined, r: Resident, who: string) =>
  lines.some((l) => says === l.replaceAll('{first}', r.identity!.name.split(' ')[0]).replaceAll('{you}', who));

// A resident with family, out in the street beside Sam (anyone without lines of their own).
// (As scripts/meet.ts picks them: Redrock's townsfolk all have lines of their own, so there anyone else.)
const arch = (pick: (p: (typeof PEDS)[number]) => boolean) => PEDS.findIndex((p) => pick(p) && !(p.talker && CALLS[p.talker]) && !p.rover && !p.rain && !p.serves);
const anyone = Math.max(arch((p) => p.behaviour === 'civilian'), arch((p) => p.behaviour !== 'player' && p.behaviour !== 'gang' && p.behaviour !== 'vagrant'));
const r = room.census.residents.find((x) => !x.deceased && x.identity && relatives(room.census, x).some((k) => !k.r.deceased))!;
const kin = relatives(room.census, r).find((k) => !k.r.deceased)!.r;
const at = { x: ped(S).body.x + 1, y: ped(S).body.y };
// (Out as the resident pool puts them, so while their body lies there they're not yet mourned.)
const active = (room as unknown as { pop: { residents: { active: Map<number, number> } } }).pop.residents.active;
const folk = spawnPed(w, anyone, at.x, at.y);
folk.resident = r; folk.npcName = r.identity!.name;
active.set(r.id, folk.id);
place(K, at.x + 40, at.y);

// 1. Kai kills them: they lie revivable, and they (and their family) hold it against Kai.
killPed(w, folk, ped(K));
check(folk.dead && !!r.deceased && !!(pedFlags(folk) & PF.revivable), 'killed, a resident lies there, still revivable');
check(!!r.killedBy?.includes(K.ownerKey) && r.feelings?.[K.ownerKey] === -100, `they hold it against their killer (${r.feelings?.[K.ownerKey]})`);
check((kin.feelings?.[K.ownerKey] ?? 0) === -100, `so does their family (${kin.identity?.name})`);

// 2. Sam holds the action button over them: kneeling at it, then they're up and say thank you.
run(1, [S]);
const working = reviveWork(ped(S));
check(!!S.reviving && S.reviving.pid === folk.id && !!(pedFlags(ped(S)) & PF.busy) && working > 1, `Sam kneels at them, getting them up (${working - 1}%)`);
check(folk.dead, 'not up yet');
sam.heard.length = 0;
run(RULES.revive.hold, [S]);
check(!folk.dead && !r.deceased && folk.hp > 0 && !(pedFlags(folk) & PF.revivable), `held long enough, they're up (${folk.hp} hp, ${folk.ai?.task})`);
const thanks = sam.meets().find((m) => m.ped === folk.id);
check(!!thanks && (!CHATTER.thanks.length || lineOf(CHATTER.thanks, thanks.says, r, 'Sam')), `they thank Sam: "${thanks?.says}"`);
check(sam.notes().some((n) => n.includes(r.identity!.name)), 'Sam is told who they got up');
check(!!r.savedBy?.includes(S.ownerKey) && r.feelings?.[S.ownerKey] === 100, 'they owe Sam their life');
check((kin.feelings?.[S.ownerKey] ?? 0) > 0 && !!kin.history?.some((h) => h.includes('saved by Sam')), `their family warms to Sam (${kin.feelings?.[S.ownerKey]})`);

// 3. The card and inspection say it, each to its player; so does how they greet you.
const samCard = cardOf(w, folk, S.ownerKey)[2], kaiCard = cardOf(w, folk, K.ownerKey)[2];
check(samCard.includes('You saved their life') && !samCard.includes('killed'), `Sam's card: "${samCard}"`);
check(kaiCard.includes('You killed them once') && kaiCard.includes('Hates you'), `Kai's card: "${kaiCard}"`);
const about = (key: string) => inspectEntity(w, room.census, folk.id, key)?.rows.find(([k]) => k === 'About you')?.[1];
check(!!about(S.ownerKey)?.includes('saved their life') && !!about(K.ownerKey)?.includes('killed them'), `inspected: "${about(S.ownerKey)}" / "${about(K.ownerKey)}"`);
check(moodOf(folk, S.ownerKey) === 'saved' && moodOf(folk, K.ownerKey) === 'killer', 'they greet Sam as their rescuer, Kai as their killer');
S.talkT = 0; sam.heard.length = 0;
faceTalk(w, (room as unknown as { missions: Parameters<typeof faceTalk>[1] }).missions, S, folk.id);
const hello = sam.meets()[0];
check(!!hello && lineOf(CHATTER.greet.saved, hello.says, r, 'Sam'), `said hello to, they answer Sam: "${hello?.says}"`);

// 4. Seeing them again: they come over to Sam and say so; from Kai they run or fight, and say so.
folk.ai!.task = 'wander';
place(S, at.x + 6, at.y);
(room as unknown as { feelings: { greeted: Map<string, number> } }).feelings.greeted.clear();
sam.heard.length = 0;
run(1.5);
const seen = sam.meets().find((m) => m.ped === folk.id);
check(!!seen && lineOf(CHATTER.greet.saved, seen.says, r, 'Sam') && ['chat', 'wander'].includes(folk.ai!.task), `seeing Sam again, they come over: "${seen?.says}"`);
place(S, at.x + 200, at.y);
folk.ai!.task = 'wander';
place(K, folk.body.x + 8, folk.body.y);
kai.heard.length = 0;
run(1.5);
const fear = kai.meets().find((m) => m.ped === folk.id);
check(['flee', 'attack'].includes(folk.ai!.task) && !!fear && lineOf(CHATTER.greet.killer, fear.says, r, 'Kai'), `seeing Kai, they ${folk.ai!.task}: "${fear?.says}"`);
check(kai.notes().some((n) => n.includes('you killed them')), `Kai is told why (${kai.notes().find((n) => n.includes('recognizes'))})`);

// 5. A medic's revive gets someone up, the same way, and credits nobody.
const family = new Set(relatives(room.census, r).map((k) => k.r));
const r2 = room.census.residents.find((x) => !x.deceased && x.identity && x !== r && !family.has(x) && !x.feelings)!;
const other = spawnPed(w, anyone, at.x + 100, at.y);
other.resident = r2; other.npcName = r2.identity!.name;
const locations = (w.services!.pool as unknown as { locations: WeakMap<Resident, unknown> }).locations;
check(locations.has(r2), 'resident starts in the street index');
killPed(w, other, null);
check(!locations.has(r2), 'inactive resident leaves the street index');
const medicArch = PEDS.findIndex((p) => p.behaviour === 'medic');
const medic = spawnPed(w, medicArch >= 0 ? medicArch : anyone, other.body.x + 1, other.body.y);
reviveNpc(w, other, medic);
check(locations.has(r2), 'recovered resident returns to the street index');
check(!other.dead && !r2.deceased && !r2.savedBy?.length && !(r2.feelings && Object.keys(r2.feelings).length), `a medic's revive: up, and no player credited (${other.dead} ${r2.deceased} ${JSON.stringify(r2.savedBy)} ${JSON.stringify(r2.feelings)})`);

// 6. Saved with the room: a restart remembers it all.
room.persist();
const back = new Room('RMEM', RULES.citySeed);
back.stop();
const r3 = back.census.residents.find((x) => x.id === r.id)!;
check(!!r3.savedBy?.includes(S.ownerKey) && !!r3.killedBy?.includes(K.ownerKey) && r3.feelings?.[S.ownerKey] === 100 && r3.feelings?.[K.ownerKey] === -100 && !r3.deceased,
  'after a restart they still owe Sam their life and hate Kai');

console.log(failures ? `${failures} revive-memory check(s) FAILED` : 'all revive-memory checks passed');
process.exit(failures ? 1 : 0);
