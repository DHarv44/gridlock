// Headless checks of the bars' jukeboxes (world/barLayout.ts, shared/jukebox.ts, server
// systems/jukebox.ts): every bar has one; picking songs costs a dollar each and they queue, the first
// playing at once; paying more puts a song next; nobody out of reach of the box can pick; a song
// over, the next comes on. `npx tsx scripts/jukebox.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/jukebox';
const { rmSync } = await import('node:fs');
rmSync('data-smoke/jukebox', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, TABLES, RADIO, UNIVERSE } = await import('../src/shared/packs');
const { jukeboxCatalogue } = await import('../src/shared/jukebox');
const { playlists } = await import('../src/server/radio');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('JUKE', RULES.citySeed);
room.stop();
const w = room.world;
const bars = w.city.interiors.filter((i) => i.layout === 'barroom');
const boxes = w.city.tables.filter((t) => TABLES[t.spec].game === 'jukebox');
check(bars.length > 0 && boxes.length === bars.length, `${bars.length} bars, ${boxes.length} jukeboxes`);

const cat = jukeboxCatalogue(playlists({ contentDir: UNIVERSE.contentDir, radio: RADIO }));
const songs = cat.flatMap((s) => s.songs);
check(songs.length >= 3, `the catalogue: ${songs.length} songs on ${cat.length} stations`);

type Msg = { t: string; table?: number; now?: { title: string; by: string; start: number; dur: number } | null; queue?: { title: string; next?: boolean }[] };
const join = (name: string) => {
  const msgs: Msg[] = [];
  const pl = room.join(name, { send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  return { pl, msgs, box: (id: number) => [...msgs].reverse().find((m) => m.t === 'jukebox' && m.table === id) };
};
const a = join('Vinyl'), b = join('Needle');
room.stop();
const send = (who: typeof a, m: object) => room.onMessage(who.pl, { t: 'table', ...m } as never);
const stand = (who: typeof a, x: number, y: number) => { const p = w.peds.get(who.pl.pid)!; p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0; };
const box = boxes[0], [each, next] = TABLES[box.spec].stakes;

if (songs.length >= 3) {
  // Out of reach: nothing happens.
  a.pl.cash = 100; a.pl.bank = 0;
  stand(a, 0, 0);
  send(a, { op: 'jbPlay', table: box.id, k: [songs[0].code], n: 0 }); room.tick();
  check(a.pl.cash === 100 && !a.box(box.id)?.now, 'across town, the jukebox takes nothing');

  // Two songs in the queue: a dollar each, the first on at once.
  stand(a, box.at.x, box.at.y);
  send(a, { op: 'jbPlay', table: box.id, k: [songs[0].code, songs[1].code], n: 0 }); room.tick();
  const s1 = a.box(box.id);
  check(a.pl.cash === 100 - 2 * each && s1?.now?.title === songs[0].title && s1.queue?.length === 1, `two songs for ${2 * each}: "${s1?.now?.title}" on, ${s1?.queue?.length} waiting`);
  check(!!b.box(box.id), 'everyone hears the box changed');

  // Another player pays to play next: it goes ahead of the queue.
  b.pl.cash = 100; b.pl.bank = 0;
  stand(b, box.at.x, box.at.y);
  send(b, { op: 'jbPlay', table: box.id, k: [songs[2].code], n: 1 }); room.tick();
  const s2 = b.box(box.id);
  check(b.pl.cash === 100 - next && s2?.queue?.[0]?.title === songs[2].title && !!s2.queue[0].next, `play next for ${next}: "${s2?.queue?.[0]?.title}" ahead of the queue`);

  // Broke: no song.
  const c = join('Broke'); room.stop();
  c.pl.cash = 0; c.pl.bank = 0; stand(c, box.at.x, box.at.y);
  const before = c.box(box.id)?.queue?.length ?? 0;
  send(c, { op: 'jbPlay', table: box.id, k: [songs[0].code], n: 0 }); room.tick();
  check((c.box(box.id)?.queue?.length ?? before) === before, 'with no money, no song');

  // The song ends: the next one comes on.
  const now = s2!.now!;
  const real = Date.now;
  Date.now = () => now.start + now.dur * 1000 + 5000;
  room.tick();
  Date.now = real;
  const s3 = a.box(box.id);
  check(s3?.now?.title === songs[2].title, `a song over, the next comes on: "${s3?.now?.title}"`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
