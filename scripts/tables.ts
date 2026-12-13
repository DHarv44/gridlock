// Headless checks of the card and casino tables (world/tables.ts, server systems/cardTables.ts,
// cardPoker.ts, cardInvites.ts): Bayhaven's casino has its games; you play roulette, blackjack and
// slots from your cash; poker deals you in against people sat at the table; a gang's game wants an
// invite, which comes with respect; a friend's game wants meeting them and calling; cheating can get
// you thrown out; calling out an honest man starts a fight. `npx tsx scripts/tables.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/tables';
const { Room } = await import('../src/server/room');
const { FRIENDS, RULES, TABLES } = await import('../src/shared/packs');
const { friendGameOn } = await import('../src/server/game/systems/cardInvites');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// A fresh room each run (a room's save keeps who you've met and been invited by).
const { rmSync } = await import('node:fs');
rmSync('data-smoke/tables', { recursive: true, force: true });
const room = new Room('CARD', RULES.citySeed);
room.stop();
const msgs: { t: string; kind?: string; text?: string; v?: import('../src/shared/protocol').TableView | null; from?: string; body?: string; list?: [string, string][] }[] = [];
const pl = room.join('Gambler', { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tables = w.city.tables;
const find = (game: string) => tables.find((t) => TABLES[t.spec].game === game && t.host === 'house')!;
const goTo = (t: (typeof tables)[number]) => { me.body.x = t.at.x; me.body.y = t.at.y; me.body.vx = me.body.vy = 0; };
const send = (m: object) => room.onMessage(pl, { t: 'table', ...m } as never);
const ticks = (n: number) => { for (let i = 0; i < n; i++) { goToSeat(); room.tick(); } };
let seat: (typeof tables)[number] | null = null;
const goToSeat = () => { if (seat) { me.body.x = seat.at.x; me.body.y = seat.at.y; } };
const view = () => [...msgs].reverse().find((m) => m.t === 'table')?.v ?? null;
// Where you came into the city: somewhere safe to wander off to, away from a table.
const home = { x: me.body.x, y: me.body.y };
const wander = (until: () => boolean, most = 30 * 200) => { for (let i = 0; i < most && !until(); i++) { me.body.x = home.x; me.body.y = home.y; me.body.vx = me.body.vy = 0; room.tick(); } };

check(['slots', 'roulette', 'craps', 'blackjack', 'holdem'].every((g) => tables.some((t) => TABLES[t.spec].game === g && t.host === 'house')), 'the casino has slots, roulette, craps, blackjack and hold\'em');
check(tables.filter((t) => t.host === 'gang').length >= 2 && tables.filter((t) => t.host === 'friend').length >= 2, `gangs' back rooms (${tables.filter((t) => t.host === 'gang').length}) and friends' games (${tables.filter((t) => t.host === 'friend').length})`);

pl.cash = 5000; pl.bank = 0;
// Roulette: a bet on red.
seat = find('roulette'); goTo(seat);
send({ op: 'sit', table: seat.id }); ticks(1);
const cash0 = pl.cash;
send({ op: 'spin', n: 50, s: 'red' }); ticks(1);
const r = view()?.roulette;
check(!!r && r.last >= 0 && (pl.cash === cash0 - 50 || pl.cash === cash0 + 50), `roulette: ${r?.last}, cash ${cash0} → ${pl.cash}`);
send({ op: 'leave' }); ticks(1);
check(view() === null, 'leaving closes the table');

// Blackjack: a hand, standing.
seat = find('blackjack'); goTo(seat);
send({ op: 'sit', table: seat.id }); ticks(1);
const c1 = pl.cash;
send({ op: 'deal', n: 100 }); ticks(1);
if (view()?.bj?.phase === 'play') { send({ op: 'stand' }); ticks(1); }
const bj = view()?.bj;
check(!!bj && bj.phase === 'done' && [c1 - 100, c1, c1 + 100, c1 + 150].includes(pl.cash), `blackjack: ${bj?.outcome.join(' ')} (${c1} → ${pl.cash})`);
// Step away mid-hand: the hand's held, its clock showing; away a minute, it stands for you (you're
// told) and the seat stays held between hands; three missed and you're cashed out.
const dealToPlay = () => { for (let k = 0; k < 10 && view()?.bj?.phase !== 'play'; k++) { send({ op: 'deal', n: 100 }); ticks(1); } };
dealToPlay();
const c2 = pl.cash;
send({ op: 'leave' }); ticks(1);
check(view()?.away === true && view()?.bj?.phase === 'play' && typeof view()?.clock === 'number', `blackjack: stepping away mid-hand holds the hand, its clock showing (${view()?.clock}s)`);
const n0 = msgs.length, told = () => msgs.slice(n0).find((m) => m.text?.startsWith('Out of time'));
wander(() => !!told());
check(view()?.away === true && view()?.bj?.phase === 'done' && [c2, c2 + 100, c2 + 200, c2 + 250].includes(pl.cash) && !!told()?.text?.includes('your hand stands'),
  `away a minute, it stands for you and you're told ("${told()?.text}"); the seat's still held (${c2} → ${pl.cash})`);
wander(() => view() === null, 30 * 60 * 4);
check(view() === null && msgs.slice(n0).some((m) => m.text?.includes('cashed out')), 'away two more minutes between hands, you\'re cashed out');
// Cashing out while away mid-hand stands the hand and pays it, not lost.
seat = find('blackjack'); goTo(seat);
send({ op: 'sit', table: seat.id }); ticks(1);
dealToPlay();
const c3 = pl.cash, n1 = msgs.length;
send({ op: 'leave' }); ticks(1);
send({ op: 'forfeit' }); ticks(1);
check(view() === null && [c3, c3 + 100, c3 + 200, c3 + 250].includes(pl.cash) && msgs.slice(n1).some((m) => m.text?.startsWith('Your hand stands')),
  `cashing out while away mid-hand stands the hand and pays it (${c3} → ${pl.cash})`);

// Slots.
seat = find('slots'); goTo(seat);
send({ op: 'sit', table: seat.id }); ticks(1);
for (let i = 0; i < 20; i++) { send({ op: 'pull', n: 5 }); ticks(1); }
check(!!view()?.slots?.reels, `slots: 20 pulls, cash now ${pl.cash}`);
send({ op: 'leave' }); ticks(1);

// Hold'em: buy in, people sat round, play by checking/calling a few hands.
pl.cash = 20000;
seat = find('holdem'); goTo(seat);
send({ op: 'sit', table: seat.id, n: 1000 }); ticks(2);
const pv = view()?.poker;
check(!!pv && pv.seats.length >= 4 && pl.cash === 19000, `hold'em: sat down with $1,000 against ${pv ? pv.seats.length - 1 : 0}`);
const sat = pv ? pv.seats.length - 1 : 0;
let hands = 0, lastStreet = '';
for (let i = 0; i < 30 * 120 && hands < 4; i++) {
  ticks(1);
  const v = view()?.poker;
  if (!v) break;
  if (v.street === 'show' && lastStreet !== 'show') hands++;
  lastStreet = v.street;
  if (v.between && view()!.chips <= 0) send({ op: 'rebuy' });
  if (v.yourTurn) send({ op: v.toCall ? 'call' : 'check' });
}
// Publish any action sent on the final frame before consulting yourTurn again.
ticks(1);
check(hands >= 3, `${hands} hands played at a human pace`);
// Mid-hand, getting up steps away: the seat's held; back, you play on.
const toMyTurn = () => { for (let i = 0; i < 30 * 60 && !view()?.poker?.yourTurn; i++) { if (view()?.poker?.between && view()!.chips <= 0) send({ op: 'rebuy' }); ticks(1); } };
toMyTurn();
const before0 = `${view()?.chips} chips, ${view()?.poker?.street}, your turn ${view()?.poker?.yourTurn}`;
send({ op: 'leave' }); ticks(1);
check(view()?.away === true && !!view()?.poker?.yourTurn, `hold'em: stepping away mid-hand holds your seat and your cards (${before0})`);
send({ op: 'call' }); ticks(1);
check(!!view()?.poker?.yourTurn, 'while away, your moves wait for you to sit back down');
send({ op: 'back' }); ticks(1);
check(view()?.away === undefined, 'back at the table, you sit down again');
// Away for good: each move's played for you after a minute; three in a row and you're cashed out.
toMyTurn();
send({ op: 'leave' }); ticks(1);
const inPocket = pl.cash;
let onTable = view()?.chips ?? 0;
wander(() => { const v = view(); if (v) onTable = v.chips; return v === null; }, 30 * 60 * 12);
check(view() === null && pl.cash === inPocket + onTable && msgs.some((m) => m.text?.includes('cashed out')), `away three turns, you're cashed out ($${onTable.toLocaleString('en-US')})`);
void sat;

// A gang's game: no invite, no seat; respect brings a text; then you're in.
const gt = tables.find((t) => t.host === 'gang')!;
pl.cash = 200000;
seat = gt; goTo(gt);
const before = msgs.length;
send({ op: 'sit', table: gt.id, n: 20000 }); ticks(1);
if (process.env.DEBUG) console.log('  said:', msgs.slice(before).filter((m) => m.t === 'msg').map((m) => m.text).join(' | '), 'view:', !!view(), 'met:', [...pl.met].join(','), 'respect:', JSON.stringify(pl.respect));
check(view() === null && msgs.slice(before).some((m) => m.text?.includes('invite')), 'a gang\'s back room: "Private game. You need an invite."');
pl.respect[gt.gang!] = RULES.cardInviteRespect + 5;
ticks(70);
check(msgs.some((m) => m.t === 'text' && m.body?.includes('game in the back')), 'respect enough, and the gang texts you an invite');
check(msgs.some((m) => m.t === 'friends' && (m as { games?: string[] }).games?.includes(gt.gang!)), 'and their game goes on your map');
{
  const { cardVenues } = await import('../src/shared/world/tables');
  const vs = cardVenues(w.city);
  check(vs.some((v) => v.pinned && v.games.length >= 5) && vs.some((v) => v.host === 'gang') && vs.some((v) => v.host === 'friend'),
    `card venues for the map: ${vs.length} (${vs.map((v) => `${v.name}: ${v.games.join('/')}`).slice(0, 3).join('; ')}...)`);
}
send({ op: 'sit', table: gt.id, n: 20000 }); ticks(2);
check(!!view()?.poker, 'invited, you sit down at their game');
send({ op: 'leave' }); ticks(1);

// A friend: meet at their place, call, sit down.
const ft = tables.find((t) => t.host === 'friend')!;
seat = ft; goTo(ft);
ticks(70);
send({ op: 'sit', table: ft.id, n: 100 }); ticks(1);
check(view() === null, 'a stranger\'s yard game: not before you\'ve met them');
const friendKey = `friend:${ft.friend}`, friend = FRIENDS.find((f) => f.id === ft.friend)!;
const meeting = msgs.length;
room.onMessage(pl, { t: 'table', op: 'meet', table: ft.id } as never);
check(pl.met.has(friendKey) && msgs.slice(meeting).some((m) => m.t === 'friends' && m.list?.some(([id]) => id === friendKey)),
  'meeting them puts this friend in your phone');
// Test both availability outcomes explicitly. No simulation tick runs while the call's random
// draws are pinned; normal randomness is restored before seating, dealing or advancing the world.
const dialWith = (roll: number) => {
  const callRandom = w.rng.next;
  try {
    w.rng.next = () => roll;
    room.onMessage(pl, { t: 'dial', gang: friendKey } as never);
  } finally {
    w.rng.next = callRandom;
  }
};
check(!friendGameOn(w, ft.friend!), 'a newly met friend has no game open yet');
const declined = msgs.length, cashBeforeCalls = pl.cash, bankBeforeCalls = pl.bank;
for (let k = 0; k < 6; k++) {
  dialWith(0.99); // every call legitimately declines, regardless of unrelated world RNG draws
  send({ op: 'sit', table: ft.id, n: 100 });
}
check(msgs.slice(declined).filter((m) => m.t === 'text' && m.from === friend.name && friend.busy.includes(m.body ?? '')).length === 6,
  'six declined invitations each report that the friend is busy');
check(!friendGameOn(w, ft.friend!) && view() === null && pl.cash === cashBeforeCalls && pl.bank === bankBeforeCalls,
  'declined calls do not open a table or charge a buy-in');
// Seating and cheating require an accepted invitation, not luck within six retries.
const accepted = msgs.length;
dialWith(0);
check(friendGameOn(w, ft.friend!) && msgs.slice(accepted).some((m) => m.t === 'text' && m.from === friend.name && friend.on.includes(m.body ?? '')),
  'an accepted call opens the game and tells the player');
ticks(1); send({ op: 'sit', table: ft.id, n: 100 }); ticks(2);
check(!!view()?.poker, 'after a call, their game\'s on and you sit in');
// Wait for the deal, then force only the detection roll during this peek.
for (let i = 0; i < 90 && !view()?.cheats?.includes('peek'); i++) ticks(1);
check(!!view()?.cheats?.includes('peek'), 'a peek is available during the hand');
const next = w.rng.next;
try {
  w.rng.next = () => 0;
  send({ op: 'cheat', s: 'peek' });
} finally {
  w.rng.next = next;
}
check(view() === null && pl.met.has(`sore:${ft.friend}`), 'caught cheating at a friend’s table: thrown out, and they are done with you');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
