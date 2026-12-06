// Snotify on the phone (hud/phone.ts): your library (liked songs, playlists, the radio's stations
// live, artists, albums, every song), song lists with Play and Shuffle, a menu per song (like, add to a playlist, move, remove,
// go to its artist or album), naming playlists, and the player (progress, play/pause, skip,
// shuffle, repeat). A station plays its live broadcast, as the car radio does (audio/radio.ts:
// in a car the radio retunes, on foot the phone streams it); its songs are on demand from there. Screens stack; Backspace goes back. Up/Down pick a row, Enter takes it, Right
// (or ⋯) opens a song's menu. The music itself is audio/snotify.ts; the library hud/snotifyLibrary.ts.
import './snotify.css';
import { RADIO } from '../../shared/packs';
import type { NavCmd } from '../game/input';
import type { Snotify, Song } from '../audio/snotify';
import { NAME_MAX, SnotifyLibrary } from './snotifyLibrary';

type ListKind = 'liked' | 'all' | 'playlist' | 'artist' | 'album' | 'station';
type View =
  | { v: 'home' } | { v: 'stations' } | { v: 'artists' } | { v: 'albums' } | { v: 'player' } | { v: 'live' }
  | { v: 'list'; kind: ListKind; id?: number; name?: string }
  | { v: 'song'; key: string; playlist?: number }
  | { v: 'pick'; key: string }
  | { v: 'name'; id?: number; add?: string; text: string }
  | { v: 'delete'; id: number };
/** A screen's row: what it shows, what Enter does, and what Right / ⋯ does (a song's menu). */
interface Row { html: string; act: () => void; more?: () => void; cls?: string }
/** The radio, as Snotify's Stations play it: the station on live, tuning in (null: stop), what's on. */
export interface LiveRadio { station(): string | null; listen(id: string | null): void; now(): { title: string; artist: string } | null }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title);
/** A song on two stations (the same artist and title) listed once: its first copy. */
function once(songs: Song[]): Song[] {
  const seen = new Set<string>();
  return songs.filter((s) => {
    const k = `${s.artist}|${s.title}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
/** "1 song", "4 episodes". */
const count = (n: number, talk = false) => `${n} ${talk ? 'episode' : 'song'}${n === 1 ? '' : 's'}`;

export class SnotifyApp {
  readonly lib = new SnotifyLibrary();
  private stack: View[] = [{ v: 'home' }];
  private sel = 0;
  private rows: Row[] = [];
  private shownSecond = -1;
  /** A short notice under the title ("Added to Road Trip"). */
  private note = '';

  live: LiveRadio = { station: () => null, listen: () => {}, now: () => null };

  constructor(private player: Snotify) {}

  private get view(): View { return this.stack[this.stack.length - 1]; }
  private push(v: View): void { this.stack.push(v); this.sel = 0; }
  /** Back a screen; false at Snotify's own home (the phone goes back to its home). */
  back(): boolean {
    if (this.stack.length <= 1) return false;
    this.stack.pop();
    this.sel = 0;
    return true;
  }
  /** Done with a song's menu (added it somewhere): back to the list it came from. */
  private closeMenus(): void {
    while (this.stack.length > 1 && ['song', 'pick', 'name'].includes(this.view.v)) this.stack.pop();
    this.sel = 0;
  }

  /** Opening the app from the phone's home: its home again. */
  reset(): void { this.stack = [{ v: 'home' }]; this.sel = 0; this.note = ''; }

  /** Phone navigation; false when Snotify is done (Back at its home). */
  nav(c: NavCmd): boolean {
    const n = this.rows.length;
    if (c === 'back') return this.back();
    if (c === 'ok') this.rows[this.sel]?.act();
    else if (c === 'right') this.rows[this.sel]?.more?.();
    else if (n && c === 'down') this.sel = (this.sel + 1) % n;
    else if (n && c === 'up') this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  /** Keys while naming a playlist: typing goes into the box, Enter saves, Esc cancels. True if
   *  Snotify took the key. */
  key(e: KeyboardEvent): boolean {
    const v = this.view;
    if (v.v !== 'name') return false;
    e.stopPropagation(); // the game doesn't see typing
    if (e.code === 'Enter') { e.preventDefault(); this.saveName(v); return true; }
    if (e.code === 'Escape') { e.preventDefault(); this.back(); return true; }
    return true;
  }

  /** Every frame while it's on screen: true when the player's clock has moved a second (redraw). */
  tick(): boolean {
    if (this.view.v !== 'player' && this.view.v !== 'home' && this.view.v !== 'live') return false;
    const s = Math.floor(performance.now() / 1000);
    if (s === this.shownSecond) return false;
    this.shownSecond = s;
    return true;
  }

  private list(v: Extract<View, { v: 'list' }>): Song[] {
    const all = this.player.songs, music = this.player.music;
    // Talk shows' episodes are only under their station (and wherever you put them yourself).
    switch (v.kind) {
      case 'liked': return this.lib.liked(all);
      case 'playlist': { const p = this.lib.playlist(v.id!); return p ? this.lib.songsOf(p, all) : []; }
      case 'artist': return once(music.filter((s) => s.artist === v.name)).sort(byTitle);
      case 'album': return once(music.filter((s) => s.album === v.name));
      case 'station': return [...all.values()].filter((s) => s.station === v.name);
      default: return once(music).sort(byTitle);
    }
  }

  private saveName(v: Extract<View, { v: 'name' }>): void {
    const p = v.id !== undefined ? this.lib.playlist(v.id) : undefined;
    if (p) { this.lib.rename(p, v.text); this.back(); return; }
    const made = this.lib.create(v.text);
    if (v.add) { this.lib.add(made, v.add); this.closeMenus(); this.note = `Added to ${made.name}`; return; }
    this.stack.pop();
    this.push({ v: 'list', kind: 'playlist', id: made.id });
  }

  private songRow(s: Song, act: () => void, playlist?: number): Row {
    const now = this.player.current?.key === s.key;
    return {
      html: `<span class="sn-song${now ? ' now' : ''}"><b>${esc(s.title)}</b><small>${this.lib.isLiked(s.key) ? '<i class="sn-heart">♥</i>' : ''}${esc(s.artist)}</small></span><span class="sn-more">⋯</span>`,
      act, more: () => this.push({ v: 'song', key: s.key, playlist }),
    };
  }

  private build(): { title: string; sub?: string; rows: Row[]; body?: string } {
    const v = this.view, p = this.player, all = p.songs;
    const row = (html: string, act: () => void, cls?: string): Row => ({ html, act, cls });
    switch (v.v) {
      case 'home': {
        const rows: Row[] = [];
        const cur = p.current, onAir = RADIO.find((st) => st.id === this.live.station());
        if (onAir && !p.playing) rows.push(row(`<span class="sn-mini">◉</span><span class="sn-song"><b>${esc(onAir.name)}</b><small>Live${this.live.now()?.title ? ` · ${esc(this.live.now()!.title)}` : ''}</small></span>`, () => this.push({ v: 'live' }), 'sn-nowbar'));
        else if (cur) rows.push(row(`<span class="sn-mini">${p.playing ? '❚❚' : '▶'}</span><span class="sn-song"><b>${esc(cur.title)}</b><small>${esc(cur.artist)}</small></span>`, () => this.push({ v: 'player' }), 'sn-nowbar'));
        rows.push(row(`<span class="sn-tile sn-liked">♥</span><span>Liked Songs<small>${count(this.lib.liked(all).length)}</small></span>`, () => this.push({ v: 'list', kind: 'liked' })));
        for (const pl of this.lib.playlists) rows.push(row(`<span class="sn-tile">♫</span><span>${esc(pl.name)}<small>${count(this.lib.songsOf(pl, all).length)}</small></span>`, () => this.push({ v: 'list', kind: 'playlist', id: pl.id })));
        rows.push(row('<span class="sn-tile sn-add">＋</span><span>New playlist</span>', () => this.push({ v: 'name', text: '' })));
        rows.push(row('<span class="sn-tile">◉</span><span>Stations</span>', () => this.push({ v: 'stations' })));
        rows.push(row('<span class="sn-tile">☺</span><span>Artists</span>', () => this.push({ v: 'artists' })));
        rows.push(row('<span class="sn-tile">◎</span><span>Albums</span>', () => this.push({ v: 'albums' })));
        rows.push(row(`<span class="sn-tile">≡</span><span>All songs<small>${count(p.music.length)}</small></span>`, () => this.push({ v: 'list', kind: 'all' })));
        return { title: 'Your Library', rows };
      }
      case 'stations': {
        // Every station on the dial, live: the broadcast the car radio plays. One with nothing on
        // it yet isn't listed.
        const on = this.live.station();
        const rows = RADIO.flatMap((st) => {
          const n = [...all.values()].filter((s) => s.station === st.id).length;
          return !n ? [] : [row(`<span class="sn-tile sn-station" style="background:${st.color}">${st.talk ? '🎙' : '◉'}</span><span style="font-family:'${esc(st.font)}', Bahnschrift, sans-serif">${esc(st.name)}<small>${on === st.id ? '● Listening live' : st.talk ? 'Talk radio' : 'Live'}</small></span>`,
            () => { this.live.listen(st.id); this.push({ v: 'live' }); })];
        });
        return { title: 'Stations', rows };
      }
      case 'live': {
        const st = RADIO.find((r) => r.id === this.live.station()), now = this.live.now();
        if (!st) return { title: 'Stations', rows: [], body: '<p class="ph-empty">Not tuned in to a station.</p>' };
        const n = [...all.values()].filter((s) => s.station === st.id).length;
        const body = `<div class="sn-art" style="background:${st.color}">${st.talk ? '🎙' : '◉'}</div><div class="sn-np"><b>${esc(now?.title || 'Tuning in…')}</b><small>${esc(now?.artist ?? '')}</small></div>`;
        return { title: st.name, sub: 'Live', body, rows: [
          row('<span class="sn-btn sn-play">■ Stop</span>', () => { this.live.listen(null); this.back(); }),
          row(`<span class="sn-btn">≡ ${count(n, st.talk)} on demand</span>`, () => this.push({ v: 'list', kind: 'station', name: st.id })),
        ] };
      }
      case 'artists': {
        const names = [...new Set(p.music.map((s) => s.artist))].sort();
        return { title: 'Artists', rows: names.map((a) => row(`<span class="sn-tile sn-round">${esc(a[0] ?? '?')}</span><span>${esc(a)}</span>`, () => this.push({ v: 'list', kind: 'artist', name: a }))) };
      }
      case 'albums': {
        const albums = new Map<string, string>();
        for (const s of p.music) if (s.album && !albums.has(s.album)) albums.set(s.album, s.artist);
        const rows = [...albums].map(([al, ar]) => row(`<span class="sn-tile">◎</span><span>${esc(al)}<small>${esc(ar)}</small></span>`, () => this.push({ v: 'list', kind: 'album', name: al })));
        return { title: 'Albums', rows, ...(rows.length ? {} : { body: '<p class="ph-empty">No albums yet.</p>' }) };
      }
      case 'list': {
        const songs = this.list(v);
        const pl = v.kind === 'playlist' ? this.lib.playlist(v.id!) : undefined;
        const title = pl?.name ?? (v.kind === 'liked' ? 'Liked Songs' : v.kind === 'all' ? 'All songs'
          : v.kind === 'station' ? RADIO.find((st) => st.id === v.name)?.name ?? '' : v.name ?? '');
        const rows: Row[] = [];
        if (songs.length) {
          rows.push(row('<span class="sn-btn sn-play">▶ Play</span>', () => { p.play(songs, null, false); this.push({ v: 'player' }); }));
          rows.push(row('<span class="sn-btn">⤮ Shuffle</span>', () => { p.play(songs, null, true); this.push({ v: 'player' }); }));
        }
        if (pl) {
          rows.push(row('<span class="sn-btn">✎ Rename</span>', () => this.push({ v: 'name', id: pl.id, text: pl.name })));
          rows.push(row('<span class="sn-btn">✕ Delete playlist</span>', () => this.push({ v: 'delete', id: pl.id })));
        }
        songs.forEach((s, i) => rows.push(this.songRow(s, () => { p.play(songs, i); this.push({ v: 'player' }); }, pl?.id)));
        const empty = songs.length ? '' : `<p class="ph-empty">${pl ? 'Nothing here yet. Add songs from any song\'s menu (⋯).' : v.kind === 'liked' ? 'Songs you like show up here (♥ in a song\'s menu).' : 'No songs.'}</p>`;
        const talk = v.kind === 'station' && RADIO.find((st) => st.id === v.name)?.talk;
        return { title, sub: count(songs.length, !!talk), rows, body: empty };
      }
      case 'song': {
        const s = all.get(v.key);
        if (!s) return { title: 'Song', rows: [] };
        const pl = v.playlist !== undefined ? this.lib.playlist(v.playlist) : undefined;
        const liked = this.lib.isLiked(s.key);
        const rows = [
          row('▶ Play', () => { p.play([s], 0); this.push({ v: 'player' }); }),
          row(liked ? '♥ Remove from Liked Songs' : '♡ Like', () => { this.lib.toggleLike(s.key); }),
          row('＋ Add to playlist', () => this.push({ v: 'pick', key: s.key })),
        ];
        if (pl) {
          rows.push(row('↑ Move up', () => this.lib.move(pl, s.key, -1)), row('↓ Move down', () => this.lib.move(pl, s.key, 1)));
          rows.push(row('✕ Remove from this playlist', () => { this.lib.take(pl, s.key); this.back(); }));
        }
        rows.push(row(`☺ Go to ${esc(s.artist)}`, () => this.push({ v: 'list', kind: 'artist', name: s.artist })));
        const st = RADIO.find((r) => r.id === s.station);
        if (st) rows.push(row(`◉ Go to ${esc(st.name)}`, () => this.push({ v: 'list', kind: 'station', name: st.id })));
        if (s.album) rows.push(row(`◎ Go to ${esc(s.album)}`, () => this.push({ v: 'list', kind: 'album', name: s.album })));
        return { title: s.title, sub: s.artist, rows };
      }
      case 'pick': {
        const rows = [row('<span class="sn-tile sn-add">＋</span><span>New playlist</span>', () => this.push({ v: 'name', add: v.key, text: '' }))];
        for (const pl of this.lib.playlists) {
          const has = pl.songs.includes(v.key);
          rows.push(row(`<span class="sn-tile">♫</span><span>${esc(pl.name)}<small>${has ? 'Already in it' : count(pl.songs.length)}</small></span>`, () => {
            if (!has) this.lib.add(pl, v.key);
            this.closeMenus();
            this.note = has ? `Already in ${pl.name}` : `Added to ${pl.name}`;
          }));
        }
        return { title: 'Add to playlist', rows };
      }
      case 'name': {
        const rows = [row('<span class="sn-btn sn-play">Save</span>', () => this.saveName(v)), row('<span class="sn-btn">Cancel</span>', () => this.back())];
        return { title: v.id !== undefined ? 'Rename playlist' : 'Give your playlist a name', rows, body: '<input class="sn-name" spellcheck="false">' };
      }
      case 'delete': {
        const pl = this.lib.playlist(v.id);
        return { title: `Delete ${pl?.name ?? 'playlist'}?`, rows: [
          row('<span class="sn-btn sn-danger">Delete</span>', () => { if (pl) this.lib.remove(pl); this.stack.pop(); this.back(); }),
          row('<span class="sn-btn">Keep it</span>', () => this.back()),
        ] };
      }
      case 'player': return this.playerView();
    }
  }

  private playerView(): { title: string; rows: Row[]; body: string } {
    const p = this.player, s = p.current;
    const [at, dur] = p.progress;
    const body = s
      ? `<div class="sn-art">♫</div><div class="sn-np"><b>${esc(s.title)}</b><small>${esc(s.artist)}${s.album ? ` · ${esc(s.album)}` : ''}</small></div>
         <div class="sn-bar"><i style="width:${dur ? Math.min(100, (100 * at) / dur) : 0}%"></i></div><div class="sn-times"><span>${time(at)}</span><span>${time(dur)}</span></div>`
      : '<p class="ph-empty">Nothing playing. Pick something from your library.</p>';
    const liked = s ? this.lib.isLiked(s.key) : false;
    const rows: Row[] = s ? [
      { html: `<span class="sn-btn sn-play">${p.playing ? '❚❚ Pause' : '▶ Play'}</span>`, act: () => p.toggle() },
      { html: '<span class="sn-btn">⏭ Next</span>', act: () => p.next() },
      { html: '<span class="sn-btn">⏮ Previous</span>', act: () => p.prev() },
      { html: `<span class="sn-btn${p.shuffle ? ' sn-onoff' : ''}">⤮ Shuffle ${p.shuffle ? 'on' : 'off'}</span>`, act: () => p.setShuffle(!p.shuffle) },
      { html: `<span class="sn-btn${p.repeat !== 'off' ? ' sn-onoff' : ''}">↻ Repeat ${p.repeat === 'one' ? 'one' : p.repeat === 'all' ? 'all' : 'off'}</span>`, act: () => p.cycleRepeat() },
      { html: `<span class="sn-btn">${liked ? '♥ Liked' : '♡ Like'}</span>`, act: () => this.lib.toggleLike(s.key) },
      { html: '<span class="sn-btn">＋ Add to playlist</span>', act: () => this.push({ v: 'pick', key: s.key }) },
    ] : [];
    return { title: 'Now playing', rows, body };
  }

  /** Draws the current screen into the phone's screen box; `redraw` redraws the whole phone. */
  draw(box: HTMLElement, redraw: () => void): void {
    const b = this.build();
    this.rows = b.rows;
    if (this.sel >= b.rows.length) this.sel = Math.max(0, b.rows.length - 1);
    box.innerHTML = `<div class="sn"><div class="sn-head">${this.view.v === 'home' ? '<span class="sn-logo">Snotify</span>' : ''}<div class="ph-title">${esc(b.title)}</div>${b.sub ? `<small class="sn-sub">${esc(b.sub)}</small>` : ''}${this.note ? `<div class="sn-note">${esc(this.note)}</div>` : ''}</div>${b.body ?? ''}<div class="sn-rows"></div></div>`;
    this.note = '';
    const list = box.querySelector('.sn-rows')!;
    b.rows.forEach((r, i) => {
      const el = document.createElement('button');
      el.className = `ph-row sn-row${r.cls ? ` ${r.cls}` : ''}${i === this.sel ? ' on' : ''}`;
      el.tabIndex = -1;
      el.innerHTML = r.html;
      el.addEventListener('click', (e) => {
        this.sel = i;
        if (r.more && (e.target as HTMLElement).closest('.sn-more')) r.more(); else r.act();
        redraw();
      });
      list.appendChild(el);
      if (i === this.sel) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
    });
    const v = this.view;
    const input = box.querySelector<HTMLInputElement>('.sn-name');
    if (input && v.v === 'name') {
      input.maxLength = NAME_MAX;
      input.value = v.text;
      input.placeholder = `My Playlist #${this.lib.playlists.length + 1}`;
      input.addEventListener('input', () => { v.text = input.value; });
      input.addEventListener('mousedown', (e) => e.stopPropagation());
      requestAnimationFrame(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); });
    }
  }
}
