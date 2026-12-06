// Snotify's shuffle plays each song once, however many stations have it (#442 listed "The Other
// Brothers" once; shuffle-everything still played it twice as often, being on The Mullet and Funk
// in the Trunk). Builds the music the way audio/snotify.ts load() does, from Bayhaven's stations'
// tracks.json (the names; the audio itself isn't needed), and checks what shuffle plays from.
//   npx tsx scripts/snotify-shuffle.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RADIO } from '../src/shared/packs';
import { once, songKey, type Song } from '../src/client/audio/snotify';

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const songs: Song[] = [];
for (const st of RADIO) {
  let meta: Record<string, { title?: string; artist?: string; album?: string }> = {};
  try { meta = JSON.parse(readFileSync(join('content/radio', st.id, 'tracks.json'), 'utf8')); } catch { /* no names */ }
  for (const [file, m] of Object.entries(meta)) {
    songs.push({ key: songKey(st.id, file), station: st.id, file, title: m.title ?? file, artist: m.artist ?? 'Unknown artist', album: m.album ?? '', dur: 180, talk: !!st.talk });
  }
}
const all = songs.filter((s) => !s.talk);
const id = (s: Song) => `${s.artist}|${s.title}`;
const shuffled = once(all);

const twice = [...new Set(all.map(id))].filter((k) => all.filter((s) => id(s) === k).length > 1);
check(twice.length > 0, `some songs are on two stations (${twice.length}), the case this covers`);
check(new Set(shuffled.map(id)).size === shuffled.length, `shuffle's list has each artist and title once (${shuffled.length} songs)`);
check(new Set(all.map(id)).size === shuffled.length, 'and leaves none out');
const brothers = all.filter((s) => s.title === 'The Other Brothers'), kept = shuffled.filter((s) => s.title === 'The Other Brothers');
check(brothers.length === 2 && kept.length === 1, `"The Other Brothers": ${brothers.length} copies on the stations, ${kept.length} in shuffle`);
check(kept.every((s) => s === brothers.find((b) => id(b) === id(s))), 'the first copy (station order) is the one kept');

// Over many shuffles, a two-station song comes up as often as a one-station one: once per pass.
const pick = twice[0];
check(shuffled.filter((s) => id(s) === pick).length === 1, `"${pick.replace('|', ' - ')}" plays once a pass`);

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
