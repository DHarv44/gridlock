// Real rooms/lobby: rebuilds retain the calendar; failed Continue never creates or saves a world.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Keep generated cities from different cases out of the same heap.
const group = process.argv[2];
if (!group) {
  for (const name of ['normal', 'version', 'seed', 'backup', 'refusals']) {
    const child = spawnSync(process.execPath, ['--import', 'tsx', process.argv[1], name], { stdio: 'inherit' });
    if (child.status !== 0) process.exit(child.status ?? 1);
  }
  process.exit(0);
}
const { Room } = await import('../src/server/room');
const { Lobby } = await import('../src/server/lobby');
const { RULES, UNIVERSE } = await import('../src/shared/packs');
const { realMonth } = await import('../src/shared/calendar');
const { SAVE_VERSION } = await import('../src/server/persist');
const { loadRoom, store } = await import('./saveStore');
const { fixture, hello, limits, CalendarSocket } = await import('./calendar-fixtures');
const lobby = new Lobby({ limits });
const rooms = (lobby as unknown as { rooms: Map<string, { room: InstanceType<typeof Room> }> }).rooms;
const sockets: InstanceType<typeof CalendarSocket>[] = [];
/** Says hello and waits for the lobby's answer (it reads the store first). */
const enter = async (code: string, extra: Record<string, unknown> = {}) => {
  const s = new CalendarSocket(); sockets.push(s); lobby.attach(s as never); s.say(hello(code, extra));
  for (let i = 0; i < 400 && !s.got.some((m) => m.t === 'welcome' || m.t === 'reject'); i++) await new Promise((r) => setTimeout(r, 25));
  return s;
};
try {
  if (group === 'refusals') {
    for (const code of ['NONE', 'RECD', 'BADD']) {
      if (code === 'RECD') await store.createWorld('RECD', UNIVERSE.id, 'owner');
      if (code === 'BADD') { store.putSync(code, UNIVERSE.id, '{bad'); store.putSync(code, UNIVERSE.id, '{bad'); }
      const s = await enter(code);
      assert.ok(s.got.some((m) => m.t === 'reject' && m.reason.includes('save')), JSON.stringify(s.got));
      assert.equal(rooms.has(code), false); assert.equal(loadRoom(code), null);
      s.close();
    }
    // Create cannot accidentally replace a recorded game either.
    assert.ok((await enter('RECD', { resume: false, create: true })).got.some((m) => m.t === 'reject'));
    assert.equal(rooms.size, 0);
    const first = await enter('LIVE', { resume: false, create: true, month: realMonth() });
    assert.ok(first.got.some((m) => m.t === 'welcome'));
    rooms.get('LIVE')!.room.stop();
    assert.equal(loadRoom('LIVE'), null);
    const friend = await enter('LIVE', { name: 'Calendar friend' }); assert.ok(friend.got.some((m) => m.t === 'welcome'), 'a still-live unsaved game is joinable');
    rooms.get('LIVE')!.room.stop(); first.close(); friend.close();
    console.log('PASS missing/corrupt/record-only Continue refused; explicit new game and live unsaved joins still work');
  } else {
    const save = fixture(group === 'seed' ? 14 : 0);
    if (group === 'normal') {
      const original = new Room('DATE', RULES.citySeed, undefined, 1, 0); original.stop();
      Object.assign(original.world, { gameDay: save.gameDay, calendarShift: save.calendarShift, gameMinutes: save.gameMinutes });
      await original.persist();
    } else if (group === 'backup') {
      store.putSync('DATE', UNIVERSE.id, JSON.stringify(save), SAVE_VERSION);
      store.putSync('DATE', UNIVERSE.id, JSON.stringify({ ...save, version: 19 /* last incompatible layout */, gameDay: 99 }));
    } else store.putSync('DATE', UNIVERSE.id, JSON.stringify({ ...save, ...(group === 'version' ? { version: 19 /* last incompatible layout */ } : { seed: RULES.citySeed + 1 }) }));
    const s = await enter('DATE', { month: 12, days: 1, settings: { daysPerMonth: 1 } });
    const welcome = s.got.find((m) => m.t === 'welcome'); assert.ok(welcome, JSON.stringify(s.got));
    const room = rooms.get('DATE')!.room; room.stop();
    const cd = save.gameDay! + save.calendarShift!, w = room.world;
    assert.equal(w.calendarDay, cd); assert.equal(w.gameMinutes, save.gameMinutes);
    assert.equal(w.calendar.daysPerMonth, save.settings!.daysPerMonth);
    assert.equal(welcome.cd, cd); assert.equal(welcome.dpm, w.calendar.daysPerMonth);
    assert.equal(w.gameDay, ['version', 'seed'].includes(group) ? 0 : save.gameDay);
    if (group !== 'normal') assert.ok(s.got.some((m) => m.t === 'msg' && m.kind === 'warn'));
    s.close(); await lobby.closeAll();
    const disk = loadRoom('DATE')!; assert.equal(disk.gameDay! + disk.calendarShift!, cd); assert.equal(disk.gameMinutes, 875);
    const back = new Room('DATE', RULES.citySeed, undefined, 12, 1, true); back.stop();
    assert.equal(back.world.calendarDay, cd); assert.equal(back.world.gameMinutes, 875);
    assert.equal(back.world.calendar.daysPerMonth, save.settings!.daysPerMonth);
    // Exercise the actual clock at midnight, including its calendar shift, then persist again.
    back.world.gameMinutes = 1439.999;
    (back as unknown as { tick(): void }).tick(); back.stop();
    assert.equal(back.world.calendarDay, cd + 1);
    await back.persist();
    assert.equal(loadRoom('DATE')!.gameDay! + loadRoom('DATE')!.calendarShift!, cd + 1);
    console.log(`PASS ${group}: saved date/clock/calendar -> welcome -> leave/close -> restart -> next midnight`);
  }
} finally {
  for (const s of sockets) s.close(); await lobby.closeAll();
}
