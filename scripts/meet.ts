// Headless check of walking up to anyone and talking (server systems/meet.ts): a resident with no
// lines of their own answers your hello and shows their card (name, title, how they feel about you,
// what they're up to); how they feel picks the line; wanted, they're frightened and run; someone
// kept at a post turns to you but stays; the homeless and the police say what they are; someone with
// lines of their own still talks their way, with a card. `npx tsx scripts/meet.ts`
// (any universe: `npx tsx scripts/universe.ts redrock meet`)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-meet-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { CHATTER, PEDS, RULES } = await import('../src/shared/packs');
const { spawnPed } = await import('../src/server/game/factory');
const { faceTalk } = await import('../src/server/game/systems/faceTalk');
const { activeJob, onShift } = await import('../src/server/game/census');
const { HATE } = await import('../src/server/game/feelings');
const { CALLS, PLAYER_SAYS } = await import('../src/shared/packs');
import type { S2C } from '../src/shared/protocol';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('MEET', RULES.citySeed);
const w = room.world;
const heard: S2C[] = [];
const pl = room.join('Sam', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
pl.send = (m) => { heard.push(m as S2C); };
const me = w.peds.get(pl.pid)!;
const missions = (room as unknown as { missions: Parameters<typeof faceTalk>[1] }).missions;

type Meet = Extract<S2C, { t: 'meet' }>;
const talkTo = (ped: number) => {
  pl.talkT = 0; heard.length = 0;
  const err = faceTalk(w, missions, pl, ped);
  return { err, meet: heard.find((m): m is Meet => m.t === 'meet'), hello: heard.some((m) => m.t === 'talk') };
};
const arch = (pick: (p: (typeof PEDS)[number]) => boolean) => PEDS.findIndex((p) => pick(p) && !(p.talker && CALLS[p.talker]) && !p.rover && !p.rain && !p.serves);
const beside = (a: number, dx = 1.5) => spawnPed(w, a, me.body.x + dx, me.body.y);

// A resident with a job, talked to for the first time.
const r = room.census.residents.find((x) => x.job && !x.deceased && x.identity)!;
// (Redrock's townsfolk all have lines of their own: there, anyone else without.)
const civ = Math.max(arch((p) => p.behaviour === 'civilian'), arch((p) => p.behaviour !== 'player' && p.behaviour !== 'gang' && p.behaviour !== 'vagrant'));
const folk = beside(civ);
folk.resident = r; folk.npcName = r.identity!.name;
const first = talkTo(folk.id);
const shift = onShift(activeJob(r, w.gameMinutes)!, w.gameMinutes, false) ? 'On shift' : 'Off work';
check(!first.err && !!first.meet && first.meet.ped === folk.id && first.meet.card[0] === r.identity!.name,
  `a resident shows their card (${first.meet?.card.join(' | ')})`);
// (Whatever their behavior: a resident's census life says what they're up to.)
check(first.meet?.card[2] === "Doesn't know you" && first.meet.card[3] === shift, `a stranger, ${shift.toLowerCase()}`);
check(!!first.meet && (!CHATTER.greet.stranger.length || CHATTER.greet.stranger.some((l) => first.meet!.says === l.replaceAll('{first}', r.identity!.name.split(' ')[0]).replaceAll('{you}', 'Sam'))),
  `they answer as a stranger: "${first.meet?.says}"`);
// (Your hello is your character's voiced greet, if the universe has one.)
const greets = !!PLAYER_SAYS.greet?.length;
check(first.hello === greets && folk.ai!.task === 'chat', `you say hello${greets ? '' : ' (no voiced greet here)'} and they stop to talk (${folk.ai!.task})`);

// How they feel picks the line and the card says so.
(r.feelings ??= {})[pl.ownerKey] = 70;
const fond = talkTo(folk.id);
check(fond.meet?.card[2] === 'Likes you' && (!CHATTER.greet.likes.length || !!fond.meet.says), `someone who likes you says so: "${fond.meet?.says}"`);
r.feelings[pl.ownerKey] = HATE - 5;
const cold = talkTo(folk.id);
check(cold.meet?.card[2] === 'Hates you', `someone who hates you: "${cold.meet?.says}"`);
delete r.feelings[pl.ownerKey];

// Wanted: they're frightened and run.
pl.wanted = 2;
const fear = talkTo(beside(civ, -1.5).id);
pl.wanted = 0;
const ran = [...w.peds.values()].find((p) => p.id === fear.meet?.ped);
check(!!fear.meet && (!CHATTER.scared.length || CHATTER.scared.includes(fear.meet.says)) && ran?.ai?.task === 'flee' && !fear.hello,
  `wanted, they're frightened: "${fear.meet?.says}" (${ran?.ai?.task})`);

// Kept at a post (a clerk at a counter): turns to you but doesn't leave it.
const clerk = beside(civ, 1);
clerk.ai!.post = { x: clerk.body.x, y: clerk.body.y, angle: 0 } as NonNullable<typeof clerk.ai>['post'];
clerk.ai!.task = 'stand';
const desk = talkTo(clerk.id);
check(!!desk.meet && clerk.ai!.task === 'stand', `someone at their post answers from it (${clerk.ai!.task})`);

// What they are, when it's their behavior: the homeless and the police.
const bum = arch((p) => p.behaviour === 'vagrant');
if (bum >= 0) check(talkTo(beside(bum, -1).id).meet?.card[3] === 'Homeless', 'the homeless say so');
const cop = arch((p) => p.behaviour === 'police');
if (cop >= 0) { const c = talkTo(beside(cop, 1.2).id).meet?.card; check(c?.[3] === 'On duty' && !!c[1], `police are on duty (${c?.join(' | ')})`); }

// Too far, or down: nothing.
check(!talkTo(beside(civ, 9).id).meet, 'someone across the street is too far to talk to');
const down = beside(civ, -1.2); down.down = 3;
check(!talkTo(down.id).meet, "someone knocked down can't be talked to");

// Someone with lines of their own talks their way, and you still see their card.
const talker = PEDS.findIndex((p) => !!p.talker && !!CALLS[p.talker] && !p.rain && !p.rover && !p.serves && p.behaviour === 'civilian');
if (talker >= 0) {
  const t = talkTo(beside(talker, 1.3).id);
  check(t.hello && !!t.meet && t.meet.says === '', `a ${PEDS[talker].name} talks their own lines, with a card (${t.meet?.card.join(' | ')})`);
}

console.log(failures ? `${failures} check(s) failed` : 'all meet checks passed');
process.exit(failures ? 1 : 0);
