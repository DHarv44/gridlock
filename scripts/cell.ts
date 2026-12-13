// Headless check of the cell phone: a gang texts its number once it trusts you, calls ring and can
// be answered (a job starts, paying more), declined or missed (a text), you can ring a contact for
// work (with a wait before the same one has more), strangers' numbers don't work, and business
// income arrives as a text. `npx tsx scripts/cell.ts`
export {};
const { Room } = await import('../src/server/room');
const { GANGS, MENTOR_CALLER, MISSIONS, PROPERTIES, RESPECT, WELCOME_CALLER } = await import('../src/shared/packs');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const [g1, g2, g3] = GANGS;
const msgs: { t: string; [k: string]: unknown }[] = [];
const room = new Room('CELL', 303);
room.stop();
const pl = room.join('Caller', { send: (d) => msgs.push(JSON.parse(d)), close: () => {} }, {
  id: 'cell01', universe: 'bayhaven', name: 'Caller', look: {} as never, created: 1, lastPlayed: 1, cash: 100, bank: 0, garage: [], felonies: {}, deaths: 0,
  respect: { [g1]: RESPECT.cellAt + 5, [g2]: 10 }, met: [],
});
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const ticks = (n: number) => { for (let i = 0; i < n; i++) room.tick(); };
const since = (k: number) => msgs.slice(k);
const texts = (k: number) => since(k).filter((m) => m.t === 'text') as unknown as { from: string; body: string }[];
const calls = (k: number) => since(k).filter((m) => m.t === 'call') as unknown as { gang: string; state: string; text?: string }[];
/** What's said on the line (voiced exchanges: [caller, situation, exchange]). */
const said = (k: number) => since(k).filter((m) => m.t === 'talk').flatMap((m) => (m as unknown as { parts: [string, string, number][] }).parts);

ticks(5);
check(!texts(0).some(t => t.body.includes('Keep this number')), 'a number you already had on joining is not texted again');
check(room.cell.contacts(pl).join() === g1, 'contacts: gangs that trust you enough');

let k = msgs.length;
pl.respect[g2] = RESPECT.cellAt;
ticks(2);
check(texts(k).some((t) => t.body.includes('Keep this number')), 'earning a gang\'s trust gets its number by text');

// The mandatory opening story blocks work calls. Exercise that hold before simulating free play.
pl.cell.next = 0;
ticks(2);
check(!!pl.storyGuide?.hold && !pl.cell.ringing, 'an urgent story holds incoming jobs');
pl.storyGuide = undefined;
// A call rings; answer it and a job starts.
k = msgs.length;
pl.cell.next = 0;
ticks(2);
const ring = calls(k).find((c) => c.state === 'ring');
check(!!ring && room.cell.contacts(pl).includes(ring.gang), 'a contact calls when you are free');
room.cell.answer(pl, true);
check(!!pl.mission && pl.mission.giver === ring?.gang, 'answering starts that gang\'s job');
check(said(k).some(([, s]) => s === MISSIONS[pl.mission!.spec].kind), 'they brief you on the line');
// No calls while working.
k = msgs.length;
pl.cell.next = 0;
ticks(3);
check(!calls(k).some((c) => c.state === 'ring'), 'nobody calls while you are on a job');
room.missions.drop(pl);

// Missed call.
k = msgs.length;
pl.cell.next = 0;
ticks(2);
check(calls(k).some((c) => c.state === 'ring'), 'another call');
ticks(30 * (RESPECT.cellRing + 1));
check(calls(k).some((c) => c.state === 'missed') && texts(k).some((t) => t.body === 'Missed call.'), 'unanswered: missed, with a text');
check(!pl.cell.ringing, 'the phone stops ringing');

// Declined.
pl.cell.next = 0;
ticks(2);
room.cell.answer(pl, false);
check(!pl.mission && !pl.cell.ringing, 'declining starts nothing');

// Dialing.
const before = (pl.mission as unknown) === null;
check(before && room.cell.dial(pl, g1) === null && pl.mission?.giver === g1, 'ringing a contact gets you work');
room.missions.drop(pl);
k = msgs.length;
room.cell.dial(pl, g1);
check(!pl.mission && said(k).some(([, s]) => s === 'nothing'), 'the same contact needs a while before more work');
check(room.cell.dial(pl, g3) !== null, "a gang that doesn't trust you can't be rung");
// Phone jobs pay more: the same job spec's reward range, scaled.
room.missions.offer(pl, g2, 10);
check((pl.mission?.reward ?? 0) >= 10_000, 'phone work pays the cell multiplier');
room.missions.drop(pl);

// No welcome caller or mentor in Bayhaven (the story brings newcomers in; the old Benny Lutz was
// retired: git tag `old-benny` has him and the checks of his welcome and nudges). A newcomer who
// sits idle gets no call from either.
check(!WELCOME_CALLER && !MENTOR_CALLER, 'no welcome caller or mentor in the cast');
{
  const { sanitizeCharacter } = await import('../src/server/characters');
  const fresh = sanitizeCharacter({ id: 'cell03', universe: 'bayhaven', name: 'Newcomer', met: ['benny'] })!;
  check(!(fresh.met ?? []).includes('benny'), "an old save's met Benny is dropped");
  const newcomer = room.join(fresh.name, { send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} }, fresh);
  if (typeof newcomer === 'string') throw new Error(newcomer);
  newcomer.cell.introAt = newcomer.cell.nudgeAt = 0;
  ticks(2);
  check(!newcomer.cell.ringing, 'a newcomer gets no welcome or mentor call');
  room.leave(newcomer);
}

// Business income reaching the bank at midnight comes with a text from the bank.
const biz = w.city.properties.find((p) => PROPERTIES[p.spec].kind === 'business' && PROPERTIES[p.spec].income > 0)!;
room.econ.owners.set(biz.id, pl.ownerKey);
k = msgs.length;
const hourly = (h: number) => (room.business as unknown as { hourly: (h: number) => void }).hourly(h);
hourly(23); hourly(0);
check(texts(k).some((t) => t.from === 'Harbor Trust' && t.body.includes('Night pickup')), 'business income: a text from the bank');

console.log(failures ? `${failures} check(s) failed` : 'all cell phone checks passed');
process.exit(failures ? 1 : 0);
