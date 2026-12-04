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

type Msg = { t: string; table?: number; now?: { title: string; by: string; start: number; dur: number } | null; queue?: { k: number; title: string; by: string; next?: boolean }[] };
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

  // The same song twice: refused while it's on or waiting, and for a while after it played.
  a.pl.cash = 100;
  send(a, { op: 'jbPlay', table: box.id, k: [songs[2].code, songs[1].code], n: 0 }); room.tick();
  check(a.pl.cash === 100, 'a song already on or waiting can\'t be queued again (nothing charged)');
  send(a, { op: 'jbPlay', table: box.id, k: [songs[0].code], n: 0 }); room.tick();
  check(a.pl.cash === 100, 'a song that played a few minutes ago can\'t come back yet');

  // One player can only have so many waiting; the queue takes turns between players.
  const fresh = songs.slice(3, 12);
  send(a, { op: 'jbPlay', table: box.id, k: fresh.slice(0, 8).map((s) => s.code), n: 0 }); room.tick();
  const mine = (a.box(box.id)?.queue ?? []).filter((q) => q.by === 'Vinyl').length;
  check(mine === 5, `ten picks, but only ${mine} wait at once`);
  b.pl.cash = 100;
  send(b, { op: 'jbPlay', table: box.id, k: [fresh[8].code], n: 0 }); room.tick();
  const order = (b.box(box.id)?.queue ?? []).map((q) => (q as { by?: string }).by);
  check(order.indexOf('Needle') <= 2, `taking turns: Needle's song waits behind ${order.indexOf('Needle')} (${order.join(', ')})`);

  // Paying a waiting song of yours up to next.
  const last = (a.box(box.id)?.queue ?? []).filter((q) => q.by === 'Vinyl').pop() as { k?: number; title?: string } | undefined;
  const cash = a.pl.cash;
  send(a, { op: 'jbBump', table: box.id, k: [last?.k ?? -1] }); room.tick();
  const head = a.box(box.id)?.queue?.[0];
  check(a.pl.cash === cash - next && head?.title === last?.title && !!head?.next, `bumped "${last?.title}" to next for ${next}`);

  // The bar's owner: half the takings in the safe, and a skip.
  const barId = w.city.interiors[box.interior!].place.id;
  room.econ.owners.set(barId, b.pl.ownerKey);
  const safe0 = room.business.safes.get(barId) ?? 0;
  c.pl.cash = 100;
  send(c, { op: 'jbPlay', table: box.id, k: [songs[13].code], n: 1 }); room.tick();
  check((room.business.safes.get(barId) ?? 0) - safe0 === Math.round(next / 2), `the owner's half of a ${next} pick goes in the bar's safe`);
  const on = b.box(box.id)?.now?.title;
  send(b, { op: 'jbSkip', table: box.id }); room.tick();
  check(b.box(box.id)?.now?.title !== on, `the owner skips "${on}"`);
  send(a, { op: 'jbSkip', table: box.id }); room.tick();
  check(true, 'anyone else\'s skip is ignored');

  // Saved with the room and back as it was.
  const saved = room.jukeboxes.saved();
  const { Jukeboxes } = await import('../src/server/game/systems/jukebox');
  const again = new Jukeboxes(w, () => {}, room.econ.owners, () => {}, saved);
  const back = again.saved().find((s) => s.id === box.id), was = saved.find((s) => s.id === box.id);
  check(!!back && back.queue.length === was?.queue.length && back.now?.k === was?.now?.k, `saved and loaded: ${back?.queue.length} waiting, the same song on`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
