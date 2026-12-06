// Headless check of a new game's starting month (the create screen's Starting month): the room's
// calendar starts in that month, so the season, the weather's odds and (midwinter) snow on the ground
// are that month's from the first minute; it's saved with the room; no month (or the usual one)
// starts as games always have. `npx tsx scripts/starting-month.ts`
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-month-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { Lobby } = await import('../src/server/lobby');
const { loadRoom } = await import('../src/server/persist');
const { calendarSpec, dateOf } = await import('../src/shared/calendar');
const { climateOdds } = await import('../src/server/game/systems/weather');
const { WEATHER_KINDS } = await import('../src/shared/world/weather');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol');
const { RULES, UNIVERSE } = await import('../src/shared/packs');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
type World = InstanceType<typeof Room>['world'];
const monthOf = (w: World) => dateOf(w.calendarDay, w.gameMinutes).month;
const name = (m: number) => calendarSpec().months[m - 1];

try {
  // No month: as every game has started (the universe's month, a fair sky, bare streets).
  const usual = new Room('MUSU', RULES.citySeed);
  usual.stop();
  const start = calendarSpec().start.month;
  check(monthOf(usual.world) === start && usual.world.calendarShift === 0, `no month chosen: starts in ${name(start)}, as before`);
  check(usual.world.weather.to === 0 && usual.world.snow.ground === 0, 'and with the usual fair start and no snow');
  // The usual month chosen: the same start.
  const same = new Room('MSAM', RULES.citySeed, undefined, start);
  same.stop();
  check(same.world.calendarShift === 0 && same.world.weather.to === 0, `${name(start)} chosen: exactly the usual start`);

  // January: winter, its weather, snow lying.
  const jan = new Room('MJAN', RULES.citySeed, undefined, 1);
  jan.stop();
  const d = dateOf(jan.world.calendarDay, jan.world.gameMinutes);
  check(d.month === 1 && d.day === 1 && d.season === 'winter', `January chosen: ${d.day} ${name(d.month)}, ${d.season}`);
  check(jan.world.gameDay === usual.world.gameDay && jan.world.gameMinutes === usual.world.gameMinutes, 'the week and the clock are the usual ones (only the calendar moves)');
  const kind = WEATHER_KINDS[jan.world.weather.to];
  check((climateOdds(jan.world)[kind] ?? 0) > 0, `the sky starts with January's weather (${kind})`);
  check(jan.world.snow.ground > 0 && jan.world.snow.depth.every((x) => x > 0), 'snow already lies on the streets and off them');
  jan.persist();
  check(loadRoom('MJAN')?.calendarShift === jan.world.calendarShift, 'the month is saved with the room');
  const reopened = new Room('MJAN', RULES.citySeed, undefined, 7);
  reopened.stop();
  check(monthOf(reopened.world) === 1, 'reopened, it keeps its own month (a month sent then is ignored)');

  // Midsummer: no snow, summer's weather.
  const jul = new Room('MJUL', RULES.citySeed, undefined, 7);
  jul.stop();
  check(monthOf(jul.world) === 7 && dateOf(jul.world.calendarDay).season === 'summer' && jul.world.snow.ground === 0, 'July chosen: summer, no snow');
  // March: snow in its odds, but spring: no cover laid (only a winter month starts under snow).
  const mar = new Room('MMAR', RULES.citySeed, undefined, 3);
  mar.stop();
  check(monthOf(mar.world) === 3 && mar.world.snow.ground === 0, 'March chosen: spring, no snow lying yet');

  // Through the lobby: a create request's month reaches the new room; junk is ignored.
  class FakeWs extends EventEmitter {
    OPEN = 1; readyState = 1; bufferedAmount = 0; got: { t: string; room?: string }[] = [];
    send(data: string) { this.got.push(JSON.parse(data)); }
    ping() {}
    close() {}
    terminate() { this.readyState = 3; }
  }
  const lobby = new Lobby();
  const rooms = (lobby as unknown as { rooms: Map<string, { room: InstanceType<typeof Room> }> }).rooms;
  const create = async (who: string, code: string, month: unknown) => {
    const ws = new FakeWs();
    lobby.attach(ws as never);
    ws.emit('message', JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: UNIVERSE.id, name: who, room: code, create: true, month }));
    await new Promise((r) => setTimeout(r, 50));
    const room = rooms.get(code)?.room;
    room?.stop();
    return room;
  };
  const dec = await create('Frost', 'MDEC', 12);
  check(!!dec && monthOf(dec.world) === 12, 'a create request for December starts the game in December');
  const junk = await create('Odd', 'MJNK', 13);
  check(!!junk && monthOf(junk.world) === start, `a month that isn't one starts in ${name(start)}`);
  // Joining someone's game with a month: theirs stands.
  const ws = new FakeWs();
  lobby.attach(ws as never);
  ws.emit('message', JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: UNIVERSE.id, name: 'Visitor', room: 'MDEC', create: false, month: 6 }));
  await new Promise((r) => setTimeout(r, 50));
  check(monthOf(dec!.world) === 12, 'joining a game never changes its month');
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(failures ? `${failures} check(s) failed` : 'all starting month checks passed');
process.exit(failures ? 1 : 0);
