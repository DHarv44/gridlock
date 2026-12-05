// Headless check of the host's server settings (shared/roomSettings.ts): friendly fire on lets
// players hurt each other, off stops it (shots, and a car with a player in it) while they can still
// hurt anyone else; the room takes a settings change, tells everyone, keeps it with its save; the
// lobby lets only the host's through. `npx tsx scripts/server-settings.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/server-settings';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/server-settings', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { PEDS, RULES, VEHICLES } = await import('../src/shared/packs');
const { damagePed, damageVehicle } = await import('../src/server/game/combat/damage');
const { spawnPed, spawnVehicle, seatPed } = await import('../src/server/game/factory');
const { GameDirectory } = await import('../src/server/gameDirectory');
const { cleanGameName, cleanSettings, defaultSettings, GAME_NAME_MAX } = await import('../src/shared/roomSettings');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const told: { t: string; settings?: { friendlyFire: boolean } }[] = [];
const room = new Room('SETS', RULES.citySeed);
room.stop();
const a = room.join('Alice', { send: () => {}, close: () => {} });
const b = room.join('Bob', { send: (d) => told.push(JSON.parse(d)), close: () => {} });
if (typeof a === 'string' || typeof b === 'string') throw new Error('join failed');
room.stop();
const w = room.world, pa = w.peds.get(a.pid)!, pb = w.peds.get(b.pid)!;
const npc = spawnPed(w, PEDS.findIndex((s) => s.behaviour === 'civilian'), pa.body.x + 2, pa.body.y, 0);
const fresh = () => { for (const p of [pa, pb, npc]) { p.hp = p.spec.hp; p.armor = 0; p.dead = false; } };

check(w.settings.friendlyFire === true, 'friendly fire is on by default (as the game has always played)');
check(told.some((m) => m.t === 'settings' && m.settings?.friendlyFire === true), 'a player joining is told the settings');
fresh(); damagePed(w, pb, 20, pa.id);
check(pb.hp < pb.spec.hp, 'on: a player can hurt another player');

told.length = 0;
room.onMessage(a, { t: 'settings', settings: { friendlyFire: false } });
check(w.settings.friendlyFire === false, 'the room takes a settings change');
check(told.some((m) => m.t === 'settings' && m.settings?.friendlyFire === false), 'and everyone is told');
fresh(); damagePed(w, pb, 20, pa.id);
check(pb.hp === pb.spec.hp, 'off: a player\'s shot leaves another player unhurt');
damagePed(w, npc, 20, pa.id);
check(npc.hp < npc.spec.hp, 'off: players can still hurt everyone else');
fresh(); damagePed(w, pb, 20, npc.id);
check(pb.hp < pb.spec.hp, 'off: others can still hurt players');
fresh(); damagePed(w, pa, 20, pa.id);
check(pa.hp < pa.spec.hp, 'off: you can still hurt yourself');

const car = spawnVehicle(w, VEHICLES.findIndex((s) => s.movement === 'wheels' && !s.trailer), pb.body.x + 3, pb.body.y, 0, -1);
seatPed(w, pb, car, 0);
const hp0 = car.hp;
damageVehicle(w, car, 200, pa.id);
check(car.hp === hp0, 'off: a car with a player in it can\'t be shot up under them by a player');
damageVehicle(w, car, 200, npc.id);
check(car.hp < hp0, 'off: others can still damage it');

check(cleanSettings({ friendlyFire: 'yes', bogus: 1 }, defaultSettings()).friendlyFire === true && !('bogus' in cleanSettings({ bogus: 1 })), 'junk values and unknown settings are ignored');

// Kept with the save: the room reopened under its code has them.
room.persist();
const again = new Room('SETS', RULES.citySeed);
again.stop();
check(again.world.settings.friendlyFire === false, 'the setting is kept with the room\'s save');

// The lobby's gate: only the game's host may change settings.
const games = new GameDirectory();
const heard: { name?: string; mode?: string }[] = [];
const host = { name: 'Alice', send: () => {} }, guest = { name: 'Bob', send: (m: { t: string; name?: string; mode?: string }) => { if (m.t === 'privacy') heard.push(m); } };
games.open('SETS', { public: false, mode: 'free', slots: 4, name: cleanGameName('  Heist  night!!<script>  ') });
games.join('SETS', host); games.join('SETS', guest);
check(games.isHost('SETS', host) && !games.isHost('SETS', guest), 'the lobby knows the host (the first in)');
// The game's name (front/screens/games.ts): cleaned, told to whoever joins, listed with it.
check(heard.at(-1)?.name === 'Heist night!!script' && heard.at(-1)?.mode === 'free', `a joining player hears the game's name and mode (${heard.at(-1)?.name})`);
check(cleanGameName('x'.repeat(40)).length === GAME_NAME_MAX && cleanGameName(7) === '', 'game names are capped and junk is dropped');
check(cleanGameName('Bоss night') === 'Bss night', 'look-alike letters (a Cyrillic o) are dropped from game names');
check(cleanGameName('Café Señor Zoë') === 'Cafe Senor Zoe', `accented letters lose their accents, not the letter (${cleanGameName('Café Señor Zoë')})`);
games.leave('SETS', host);
check(games.isHost('SETS', guest), 'when the host leaves, the next in takes over');

// A game with no name goes by its host's, whoever that is now (not whoever started it).
const goesBy: string[] = [];
const ana = { name: 'Ana', send: () => {} }, ben = { name: 'Ben', send: (m: { t: string; name?: string }) => { if (m.t === 'privacy') goesBy.push(m.name ?? ''); } };
games.open('NONE', { public: true, mode: 'free', slots: 4, name: '' });
games.join('NONE', ana); games.join('NONE', ben);
const listed = () => games.listing([{ code: 'NONE', universe: 'u', size: 2, names: () => [] }] as never)[0];
check(goesBy.at(-1) === "Ana's game" && listed()?.name === '' && listed()?.host === 'Ana', `an unnamed game goes by its host's name (${goesBy.at(-1)})`);
games.leave('NONE', ana);
check(goesBy.at(-1) === "Ben's game", `...and the next host's when they leave (${goesBy.at(-1)})`);

console.log(failures ? `${failures} check(s) failed` : 'all server settings checks passed');
process.exit(failures ? 1 : 0);
