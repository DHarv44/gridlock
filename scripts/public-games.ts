// Headless check of public and private games (server lobby.ts, gameDirectory.ts), two players and
// the Multiplayer list as /api/rooms serves it (Lobby.list): a new game is public and listed at
// once; a game started private isn't; only the host can switch it, and everyone in it is told;
// private drops it off the list and public puts it back; an empty game drops off; a game continued
// (resume) comes back public, or private if the host's browser says it was; and one reopened by
// someone joining with its code isn't listed. A cheat in it is told to everyone there and marks it
// "Cheats used" on the list, still so when it's continued.
// `npx tsx scripts/public-games.ts`
export {};
const { Lobby } = await import('../src/server/lobby');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol');
const { UNIVERSE } = await import('../src/shared/packs');
const { hi } = await import('./players');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

type Got = { t: string; [k: string]: unknown };
/** A stand-in browser socket: what the server sends, and a way to speak and hang up. */
function socket() {
  const handlers: Record<string, (d?: unknown) => void> = {};
  const got: Got[] = [];
  const ws = { OPEN: 1, readyState: 1, bufferedAmount: 0, send: (d: string) => got.push(JSON.parse(d)), close: () => handlers.close?.(), on: (e: string, f: (d?: unknown) => void) => { handlers[e] = f; } };
  return { ws, got, say: (m: unknown) => handlers.message?.(JSON.stringify(m)), hangUp: () => handlers.close?.() };
}
const character = (id: string, name: string) => ({ id, universe: UNIVERSE.id, name, look: {}, created: 1, lastPlayed: 1, cash: 1000, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {} });

type Hosted = { size: number; close(): void; room: { stop(): void; emptySince: number } };
// Accelerated reopen scenarios exceed a real peer's per-minute allowance. Admission is covered
// separately by audit-core/audit-lobby; keep this lifecycle check focused on public/private state.
const lobby = new Lobby({ limits: { maxRooms: 8, maxStartingRooms: 2, opensPerMinute: 30, opensPerPeerPerMinute: 30 } });
const rooms = (lobby as unknown as { rooms: Map<string, Hosted> }).rooms;
const listed = (code: string) => lobby.list().some((r) => r.code === code && r.public);
/** A player in the game: says hello their way, and what they've heard since. */
const enter = async (id: string, name: string, extra: object) => {
  const s = socket();
  lobby.attach(s.ws as never);
  s.say({ t: 'hello', v: PROTOCOL_VERSION, universe: UNIVERSE.id, ...hi(character(id, name)), room: '', create: false, ...extra });
  for (let k = 0; k < 200 && !s.got.some((m) => m.t === 'welcome' || m.t === 'reject'); k++) await new Promise((r) => setTimeout(r, 10));
  return s;
};
const lastPrivacy = (s: ReturnType<typeof socket>) => [...s.got].reverse().find((m) => m.t === 'privacy');
const notices = (s: ReturnType<typeof socket>) => s.got.filter((m) => m.t === 'msg').map((m) => String(m.text));
/** Everyone gone and the server lets the room go (as after ten idle minutes, or a restart). */
const closeDown = async (code: string, ...who: ReturnType<typeof socket>[]) => {
  for (const s of who) s.hangUp();
  const r = rooms.get(code);
  r?.room.stop();
  if (r) r.room.emptySince = 0;
  (lobby as unknown as { reap(): void }).reap();
  for (let k = 0; k < 200 && rooms.has(code); k++) await new Promise((done) => setTimeout(done, 10));
};

// 1. Ana starts a game as the front end does (public unless she picked private): listed at once.
const ana = await enter('ana1', 'Ana', { create: true, public: true });
const code = [...rooms.keys()][0];
check(!!code && listed(code) && lastPrivacy(ana)?.public === true && lastPrivacy(ana)?.host === true, `Ana's new game ${code} is public and listed in Multiplayer`);
// (A client that says nothing either way: public too.)
const quiet = await enter('cy1', 'Cy', { create: true });
const quietCode = [...rooms.keys()].find((c) => c !== code)!;
check(listed(quietCode), 'a new game with no choice sent is public too');
await closeDown(quietCode, quiet);

// 2. Bo finds it on the list and joins: he's told it's public, and he isn't the host.
const bo = await enter('bo1', 'Bo', { room: code });
const listing = lobby.list().find((r) => r.code === code);
check(!bo.got.some((m) => m.t === 'reject') && listing?.players === 2 && lastPrivacy(bo)?.public === true && lastPrivacy(bo)?.host === false,
  `Bo joins from the list (${listing?.players} playing, host ${listing?.host})`);

// 2b. Bo uses a cheat at the console: everyone in the game is told, and the list marks the game.
const cheatsShown = () => !!lobby.list().find((r) => r.code === code)?.cheats;
check(!cheatsShown(), 'no cheats used yet: the list doesn\'t mark it');
bo.say({ t: 'console', line: 'cheat money 500' });
check(notices(ana).includes('Bo used a cheat: money 500.') && cheatsShown(), `Ana is told ("${notices(ana).at(-1)}") and the list marks it "Cheats used"`);

// 3. Only the host can switch it: Bo can't.
bo.say({ t: 'privacy', public: false });
check(listed(code) && !notices(ana).some((n) => n.includes('private')), "Bo can't make it private");

// 4. Ana makes it private: off the list, and both are told.
ana.say({ t: 'privacy', public: false });
check(!listed(code) && lobby.list([code])[0]?.public === false, 'Ana makes it private: off the Multiplayer list (still found by its code)');
check(lastPrivacy(bo)?.public === false && notices(bo).some((n) => n.startsWith('Ana made this game private')) && notices(ana).some((n) => n.startsWith('Ana made this game private')),
  `everyone in it is told: "${notices(bo).at(-1)}"`);

// 5. And public again: back on the list, told again.
ana.say({ t: 'privacy', public: true });
check(listed(code) && notices(bo).some((n) => n.startsWith('Ana made this game public')), `public again, it's listed again: "${notices(bo).at(-1)}"`);

// 6. Everyone leaves: an empty game isn't listed.
ana.hangUp(); bo.hangUp();
check(!listed(code), 'everyone gone, it drops off the list');
await closeDown(code);
check(!rooms.has(code), 'and the server lets it go');

// 7. Ana continues it (Continue: resume): back, public and listed.
const ana2 = await enter('ana1', 'Ana', { room: code, resume: true, public: true });
check(!ana2.got.some((m) => m.t === 'reject') && listed(code) && lastPrivacy(ana2)?.public === true, 'continued, the game comes back public and listed');
check(cheatsShown() && ana2.got.some((m) => m.t === 'cheats'), 'still marked for cheats used, on the list and to Ana');
// (An older page that sends nothing either way: public too.)
await closeDown(code, ana2);
const ana3 = await enter('ana1', 'Ana', { room: code, resume: true });
check(listed(code), 'continued with no choice sent, still public');

// 8. Made private, then continued: her browser remembers it was private, so it comes back private.
ana3.say({ t: 'privacy', public: false });
await closeDown(code, ana3);
const ana4 = await enter('ana1', 'Ana', { room: code, resume: true, public: false });
check(!listed(code) && lastPrivacy(ana4)?.public === false, 'continued after she made it private: still private');
await closeDown(code, ana4);

// 9. Bo opens it again with its code (not his to list): it isn't listed.
const bo2 = await enter('bo1', 'Bo', { room: code });
check(!bo2.got.some((m) => m.t === 'reject') && !listed(code) && lastPrivacy(bo2)?.host === true, 'reopened by a member with its code: not listed');
await closeDown(code, bo2);

// 10. A game started private isn't listed.
const dee = await enter('dee1', 'Dee', { create: true, public: false });
const deeCode = [...rooms.keys()].find((c) => c !== code && c !== quietCode)!;
check(!!deeCode && !listed(deeCode) && lastPrivacy(dee)?.public === false, 'a game started private is not listed');
await closeDown(deeCode, dee);

console.log(failures ? `${failures} public-games check(s) FAILED` : 'all public-games checks passed');
process.exit(failures ? 1 : 0);
