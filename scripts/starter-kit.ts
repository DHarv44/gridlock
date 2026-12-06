// Headless check of the starter kit (RULES.startWeapons): a new character or guest gets it on their
// first join, and never again. Rejoining keeps the guns and ammo they left with, and a gun they put
// away (stashed, sold) doesn't come back free. `npx tsx scripts/starter-kit.ts`
export {};
import { rmSync } from 'node:fs';
const DATA = 'data-smoke/starter-kit';
process.env.GRIDLOCK_DATA = DATA;
// A clean start: a guest's kit is kept by the room, so last run's would count against this one.
rmSync(DATA, { recursive: true, force: true });
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { RULES, UNIVERSE, WEAPONS } = await import('../src/shared/packs');
const { gunsIn } = await import('../src/server/game/items/gearGuns');
type Player = import('../src/server/game/entities').Player;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const kit = RULES.startWeapons;
check(kit.length > 0, `this universe hands out a kit (${kit.map((s) => `${s.weapon} ${s.ammo}`).join(', ')})`);
/** Each gun carried: its id and every round it holds (clip and spare). */
const guns = (pl: Player) => gunsIn(pl.gear).map((t) => `${WEAPONS[t.h.w].id} ${t.h.ammo + t.h.clip}`).sort().join(', ');
const want = kit.map((s) => `${s.weapon} ${s.ammo}`).sort().join(', ');

const room = new Room('KITA', 101);
room.stop();
type Msg = { t: string; id?: string; p?: { gear?: unknown } };
const msgs: Msg[] = [];
const conn = { send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} };
const join = (c?: object, name = 'ignored') => {
  const pl = room.join(name, conn, c ? sanitizeCharacter(c)! : undefined);
  if (typeof pl === 'string') throw new Error(pl);
  for (let i = 0; i < 3; i++) room.tick();
  return pl;
};
const lastGear = () => [...msgs].reverse().find((m) => m.t === 'save')?.p?.gear;

// A brand-new character: no gear saved yet.
const fresh = { id: 'kit-1', universe: UNIVERSE.id, name: 'Kit', created: 1, lastPlayed: 1, cash: 100 };
let pl = join(fresh);
check(guns(pl) === want, `a new character gets the kit (${guns(pl)})`);
const ped = room.world.peds.get(pl.pid)!;
check(ped.weapons.some((h) => h.w !== 0 && h.ammo + h.clip > 0), 'and has it to hand, loaded');
room.leave(pl);

// Back three times with what they left with: the same guns, the same rounds.
for (let n = 1; n <= 3; n++) {
  pl = join({ ...fresh, gear: lastGear() });
  check(guns(pl) === want, `rejoin ${n}: guns and ammo unchanged (${guns(pl)})`);
  room.leave(pl);
}

// Shoot some off, leave, come back: still short.
pl = join({ ...fresh, gear: lastGear() });
const gun = gunsIn(pl.gear)[0];
gun.h.ammo = 0; gun.h.clip = 3;
room.leave(pl);
pl = join({ ...fresh, gear: lastGear() });
check(gunsIn(pl.gear)[0]?.h.ammo === 0 && gunsIn(pl.gear)[0]?.h.clip === 3, 'rounds fired stay fired');
// Put the gun away (stashed or sold): it doesn't come back free.
for (const t of gunsIn(pl.gear)) for (const s of Object.keys(pl.gear.slots) as (keyof typeof pl.gear.slots)[]) if (pl.gear.slots[s] === t) delete pl.gear.slots[s];
room.leave(pl);
pl = join({ ...fresh, gear: lastGear() });
check(guns(pl) === '', `a gun put away isn't handed out again (${guns(pl) || 'none'})`);
room.leave(pl);

// A guest: the kit on the first join, kept by the room after that.
pl = join(undefined, 'Drifter');
check(guns(pl) === want, `a new guest gets the kit (${guns(pl)})`);
room.leave(pl);
for (let n = 1; n <= 3; n++) {
  pl = join(undefined, 'Drifter');
  check(guns(pl) === want, `guest rejoin ${n}: guns and ammo unchanged (${guns(pl)})`);
  room.leave(pl);
}

console.log(failures ? `${failures} check(s) failed` : 'all starter kit checks passed');
process.exit(failures ? 1 : 0);
