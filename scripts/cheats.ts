// Headless check of the phone's cheat codes (server/game/systems/cheats.ts, Bayhaven's numbers in
// universes/bayhaven/cheats.ts): each number does what it says, an unknown one isn't in service,
// and everyone else in the game is told. `npx tsx scripts/cheats.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/cheats';
const { Room } = await import('../src/server/room');
const { CHEATS, RULES } = await import('../src/shared/packs');
const { dial } = await import('../src/server/game/systems/cheats');
const { damagePed } = await import('../src/server/game/combat/damage');
const { seatPed } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('CHTS', RULES.citySeed);
room.stop();
const heard: string[] = [];
const join = (name: string, inbox?: string[]) => {
  const r = room.join(name, { send: (s: string) => { const t = JSON.parse(s) as { t: string; text?: string }; if (inbox && t.t === 'msg' && t.text) inbox.push(t.text); }, close: () => {} });
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const pl = join('Ace');
join('Bo', heard);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
heard.length = 0; // (Bo joining)
const number = (cmd: string) => Object.entries(CHEATS).find(([, c]) => c === cmd)![0];
const call = (cmd: string) => dial(w, pl, number(cmd));

check(Object.keys(CHEATS).length > 10, `Bayhaven lists its cheat numbers (${Object.keys(CHEATS).length})`);
check(dial(w, pl, '555-1234') === 'Number not in service', 'a number that isn\'t a cheat: not in service');
check(heard.length === 0, 'and nobody hears of a wrong number');

const cash = pl.cash;
call('money 10000');
check(pl.cash === cash + 10000, `money: $10,000 more ($${cash} → $${pl.cash})`);
check(heard.some((t) => t.includes('Ace used a cheat')), `the other player is told ("${heard[0]}")`);

const gunsSaid = call('guns');
const filled = (['primary', 'secondary', 'holster', 'throw'] as const).filter((s) => pl.gear.slots[s]);
check(filled.length === 4, `guns: every gun slot filled (${filled.join(', ')}) · "${gunsSaid}"`);

me.hp = 20; me.armor = 0;
call('heal');
check(me.hp === me.spec.hp && me.armor === 100, 'heal: full health and armour');

me.armor = 0;
call('god');
damagePed(w, me, 500, 0);
check(!me.dead && me.hp === me.spec.hp, 'god: a 500-damage hit does nothing');
me.armor = 0;
call('god');
damagePed(w, me, 10, 0);
check(me.hp < me.spec.hp, 'god again: off, hurt as normal');

call('wanted +1'); call('wanted +1');
check(pl.wanted === 2, `wanted +1 twice: level ${pl.wanted}`);
call('wanted 0');
check(pl.wanted === 0 && pl.heat === 0, 'wanted 0: clean');

const before = w.vehicles.size;
const said = call('car tank');
const tank = [...w.vehicles.values()].at(-1)!;
check(w.vehicles.size === before + 1 && tank.spec.id === 'tank', `car: ${said} beside you`);
check(Math.hypot(tank.body.x - me.body.x, tank.body.y - me.body.y) < 12, `  within reach (${Math.hypot(tank.body.x - me.body.x, tank.body.y - me.body.y).toFixed(1)} m)`);

seatPed(w, me, tank, 0);
tank.hp = 10; tank.dents = [3, 3, 3, 3];
call('fix');
check(tank.hp === tank.spec.hp && tank.dents.every((d) => d === 0), 'fix: the vehicle you\'re in is good as new');

const far = w.city.services[w.city.services.length - 1];
pl.waypoint = [Math.round(far.x), Math.round(far.y)];
call('tp');
check(Math.hypot(tank.body.x - far.x, tank.body.y - far.y) < 30, `tp: to your waypoint, vehicle and all (${Math.hypot(tank.body.x - far.x, tank.body.y - far.y).toFixed(1)} m off it)`);

call('time 19:00');
check(Math.round(w.gameMinutes) === 19 * 60, 'time: 19:00');

console.log(failures ? `${failures} check(s) failed` : 'all cheat checks passed');
process.exit(failures ? 1 : 0);
