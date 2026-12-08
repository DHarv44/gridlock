// Real rooms/lobby: rebuilds retain the calendar; failed Continue never creates or saves a world.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Keep generated cities from different cases out of the same heap.
const group = process.argv[2];
if (!group) {
  for (const name of ['normal', 'version', 'seed', 'backup', 'refusals']) {
    const child = spawnSync(process.execPath, ['--import', 'tsx', process.argv[1], name], { stdio: 'inherit' });
    if (child.status !== 0) process.exit(child.status ?? 1);
  }
  process.exit(0);
}
const previous = process.env.GRIDLOCK_DATA, dir = mkdtempSync(join(tmpdir(), 'gridlock-calendar-room-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { Lobby } = await import('../src/server/lobby');
const { RULES } = await import('../src/shared/packs');
const { realMonth } = await import('../src/shared/calendar');
const { roomFile, SAVE_VERSION, loadRoom } = await import('../src/server/persist');
const { fixture, hello, limits, CalendarSocket } = await import('./calendar-fixtures');
const lobby = new Lobby({ limits });
const rooms = (lobby as unknown as { rooms: Map<string, { room: InstanceType<typeof Room> }> }).rooms;
const sockets: InstanceType<typeof CalendarSocket>[] = [];
const enter = (code: string, extra: object = {}) => {
  const s = new CalendarSocket(); sockets.push(s); lobby.attach(s as never); s.say(hello(code, extra)); return s;
};
try {
  if (group === 'refusals') {
    for (const code of ['NONE', 'RECD', 'BADD']) {
      if (code === 'RECD') writeFileSync(join(dir, 'game-RECD.json'), '{"host":"owner"}');
      if (code === 'BADD') { writeFileSync(roomFile(code), '{bad'); writeFileSync(roomFile(code) + '.bak', '{bad'); }
      const s = enter(code);
      assert.ok(s.got.some((m) => m.t === 'reject' && m.reason.includes('save')));
      assert.equal(rooms.has(code), false); assert.equal(existsSync(roomFile(code)), false);
      s.close();
    }
    // Create cannot accidentally replace a recorded game either.
    assert.ok(enter('RECD', { resume: false, create: true }).got.some((m) => m.t === 'reject'));
    assert.equal(rooms.size, 0);
    const first = enter('LIVE', { resume: false, create: true, month: realMonth() });
    assert.ok(first.got.some((m) => m.t === 'welcome'));
    rooms.get('LIVE')!.room.stop();
    assert.equal(existsSync(roomFile('LIVE')), false);
    const friend = enter('LIVE', { name: 'Calendar friend' }); assert.ok(friend.got.some((m) => m.t === 'welcome'), 'a still-live unsaved game is joinable');
    rooms.get('LIVE')!.room.stop(); first.close(); friend.close();
    console.log('PASS missing/corrupt/record-only Continue refused; explicit new game and live unsaved joins still work');
  } else {
    const save = fixture(group === 'seed' ? 14 : 0), file = roomFile('DATE');
    if (group === 'normal') {
      const original = new Room('DATE', RULES.citySeed, undefined, 1, 0); original.stop();
      Object.assign(original.world, { gameDay: save.gameDay, calendarShift: save.calendarShift, gameMinutes: save.gameMinutes });
      original.persist();
    } else if (group === 'backup') {
      writeFileSync(file, JSON.stringify({ ...save, version: SAVE_VERSION - 1, gameDay: 99 }));
      writeFileSync(file + '.bak', JSON.stringify(save));
    } else writeFileSync(file, JSON.stringify({ ...save, ...(group === 'version' ? { version: SAVE_VERSION - 1 } : { seed: RULES.citySeed + 1 }) }));
    const source = readFileSync(file, 'utf8'), s = enter('DATE', { month: 12, days: 1, settings: { daysPerMonth: 1 } });
    const welcome = s.got.find((m) => m.t === 'welcome'); assert.ok(welcome, JSON.stringify(s.got));
    const room = rooms.get('DATE')!.room; room.stop();
    const cd = save.gameDay! + save.calendarShift!, w = room.world;
    assert.equal(w.calendarDay, cd); assert.equal(w.gameMinutes, save.gameMinutes);
    assert.equal(w.calendar.daysPerMonth, save.settings!.daysPerMonth);
    assert.equal(welcome.cd, cd); assert.equal(welcome.dpm, w.calendar.daysPerMonth);
    assert.equal(w.gameDay, ['version', 'seed'].includes(group) ? 0 : save.gameDay);
    if (group !== 'normal') {
      assert.ok(s.got.some((m) => m.t === 'msg' && m.kind === 'warn'));
      assert.ok(readdirSync(dir).filter((n) => n.includes('.recovery-')).some((n) => readFileSync(join(dir, n), 'utf8') === source));
    }
    s.close(); await lobby.closeAll();
    const disk = loadRoom('DATE')!; assert.equal(disk.gameDay! + disk.calendarShift!, cd); assert.equal(disk.gameMinutes, 875);
    const back = new Room('DATE', RULES.citySeed, undefined, 12, 1, true); back.stop();
    assert.equal(back.world.calendarDay, cd); assert.equal(back.world.gameMinutes, 875);
    assert.equal(back.world.calendar.daysPerMonth, save.settings!.daysPerMonth);
    // Exercise the actual clock at midnight, including its calendar shift, then persist again.
    back.world.gameMinutes = 1439.999;
    (back as unknown as { tick(): void }).tick(); back.stop();
    assert.equal(back.world.calendarDay, cd + 1);
    back.persist();
    assert.equal(loadRoom('DATE')!.gameDay! + loadRoom('DATE')!.calendarShift!, cd + 1);
    console.log(`PASS ${group}: saved date/clock/calendar -> welcome -> leave/close -> restart -> next midnight`);
  }
} finally {
  for (const s of sockets) s.close(); await lobby.closeAll();
  rmSync(dir, { recursive: true, force: true });
  if (previous === undefined) delete process.env.GRIDLOCK_DATA; else process.env.GRIDLOCK_DATA = previous;
}
