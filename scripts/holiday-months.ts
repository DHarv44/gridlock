// Headless check of holiday songs by month (shared/radioSeason.ts, Bayhaven's RADIO_MONTHS): in a
// game whose calendar is in November, Holiday FM is off the dial (nothing to play, left out of the
// station lists) and KISS doesn't play its borrowed "Ho"; in a December game both are back. The
// game's month, not the real world's. Builds the listing as the server does (server/radio.ts) and
// asks what the car radio, the station lists and the jukeboxes ask (radioDial.ts, shared/jukebox.ts).
//   npx tsx scripts/holiday-months.ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-holiday-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { playlists } = await import('../src/server/radio');
const { dateOf } = await import('../src/shared/calendar');
const { RADIO, RADIO_MONTHS, RULES, UNIVERSE } = await import('../src/shared/packs');
const { inSeason, seasonal } = await import('../src/shared/radioSeason');
const { onAir } = await import('../src/shared/radioSchedule');
const { jukeboxCatalogue, songOf } = await import('../src/shared/jukebox');
const { setSeason } = await import('../src/client/game/season');
const { onDial, setListing } = await import('../src/client/audio/radioDial');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const HOLIDAY = 'holliday', KISS = 'kiss', HO = 'Christmas/Ho.m4a';
try {
  check(UNIVERSE.id === 'bayhaven' && RADIO_MONTHS.Christmas?.join() === '12', 'Bayhaven keeps its Christmas folder for December (RADIO_MONTHS)');
  const all = playlists({ contentDir: UNIVERSE.contentDir, radio: RADIO });
  const christmas = (id: string) => (all[id]?.songs ?? []).filter((t) => t.file.startsWith('Christmas/'));
  check(christmas(HOLIDAY).length >= 3 && (all[HOLIDAY]?.songs.length ?? 0) === christmas(HOLIDAY).length, `as listed, Holiday FM is all Christmas songs (${christmas(HOLIDAY).length})`);
  check(christmas(KISS).some((t) => t.file === HO), 'and KISS borrows "Ho" from it');
  check(inSeason('Glowing Beat.m4a', 3) && inSeason('commercials/Spot.m4a', 3), 'songs at a station\'s top, and its commercials, play all year');

  for (const month of [11, 12]) {
    const room = new Room(month === 12 ? 'HDEC' : 'HNOV', RULES.citySeed, undefined, month);
    room.stop();
    const w = room.world, m = dateOf(w.calendarDay, w.gameMinutes).month;
    const dec = month === 12, name = dec ? 'December' : 'November';
    check(m === month, `a game started in ${name} is in ${name}`);
    // What the client does: its season from the game's calendar day, the radio's lists for that month.
    setSeason(w.calendarDay, w.gameMinutes);
    setListing(all);
    const now = seasonal(all, m);
    const onKiss = (now[KISS]?.songs ?? []).some((t) => t.file === HO);
    const holiday = now[HOLIDAY]?.songs.length ?? 0;
    check(dec ? holiday === christmas(HOLIDAY).length : holiday === 0, `${name}: Holiday FM has ${holiday} songs to play`);
    check(onDial(HOLIDAY) === dec, `${name}: Holiday FM is ${dec ? 'on' : 'off'} the dial (car radio, phone, bars, the Car radio setting)`);
    check(RADIO.filter((s) => s.id !== HOLIDAY).every((s) => onDial(s.id)), `${name}: every other station is on the dial`);
    check(onKiss === dec, `${name}: KISS ${dec ? 'plays' : 'doesn\'t play'} "Ho"`);
    check(!!dec === !!(now[HOLIDAY] && onAir(HOLIDAY, now[HOLIDAY], Date.now() / 1000)), `${name}: Holiday FM ${dec ? 'is' : 'isn\'t'} on the air`);
    // A day of KISS's broadcast: "Ho" only in December.
    let heard = false;
    for (let t = Date.UTC(2026, 11, 1) / 1000, end = t + 86400; t < end;) { const a = onAir(KISS, now[KISS], t)!; if (a.file === HO) heard = true; t = a.endsAt + 1e-4; }
    check(heard === dec, `${name}: a day of KISS ${dec ? 'has' : 'has no'} "Ho" in it`);
    // The jukeboxes: the catalog and a pick by code, every other song keeping its code.
    const cat = jukeboxCatalogue(all, m), base = jukeboxCatalogue(all);
    const songs = cat.flatMap((s) => s.songs), christmasIn = songs.filter((s) => s.file.startsWith('Christmas/'));
    // Every station's Christmas songs, its own and borrowed (KISS's "Ho", The Spa's "Silent Night").
    const everyChristmas = RADIO.reduce((n, s) => n + christmas(s.id).length, 0);
    check(dec ? christmasIn.length === everyChristmas : christmasIn.length === 0, `${name}: the jukebox lists ${christmasIn.length} Christmas songs`);
    check(cat.some((s) => s.station === HOLIDAY) === dec, `${name}: the jukebox ${dec ? 'has a' : 'has no'} Holiday FM section`);
    const ho = base.flatMap((s) => s.songs).find((s) => s.st === KISS && s.file === HO)!;
    check(!!songOf(all, ho.code, m) === dec, `${name}: "Ho" on KISS ${dec ? 'can' : 'can\'t'} be picked`);
    const kept = base.flatMap((s) => s.songs).filter((s) => !s.file.startsWith('Christmas/'));
    check(kept.every((s) => songs.some((x) => x.code === s.code && x.file === s.file)), `${name}: every other song keeps its code`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall holiday-months checks passed');
process.exit(0);
