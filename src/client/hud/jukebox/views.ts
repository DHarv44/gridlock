// The jukebox screen's pages (hud/jukeboxScreen.ts puts them together): Home (what's playing, big,
// what's up next and tonight's featured records), Genres and a genre's records, Artists A to Z, a
// record's own page with its songs, and the whole queue.
import type { JukeboxSong } from '../../../shared/jukebox';
import type { JukeboxPick } from '../../../shared/protocol';
import type { JukeboxState } from '../../game/jukeboxState';
import { esc, type Act } from '../tableFelt';
import { type Album, type Catalog, clock, featured, type Genre } from './catalog';
import { coverUrl } from './covers';

export type View = 'home' | 'genres' | 'genre' | 'artists' | 'album' | 'queue';
export interface JbUi { view: View; genre: string; album: string; letter: string; from: View; picks: JukeboxSong[]; next: boolean }
/** `owner`: you own the bar (skip, take songs off); `bump` pays a waiting song of yours up to next. */
export interface JbCtx {
  c: Catalog; a: Act; ui: JbUi; box: JukeboxState; me: string; table: number; toggle: (s: JukeboxSong) => () => void;
  owner: boolean; nextPrice: string; bump: (k: number) => void; skip: () => void; drop: (k: number) => void;
}

/** An album's sleeve (a shimmer until it's drawn). */
export function art(al: Album | undefined, cls = ''): string {
  const u = al ? coverUrl(al.artist, al.title, al.st) : '';
  return `<span class="jb-cover${cls ? ` ${cls}` : ''}${u ? '' : ' wait'}"${u ? ` style="background-image:url(${u})"` : ''}></span>`;
}
const eq = '<span class="jb-eq"><i></i><i></i><i></i><i></i></span>';
const go = (x: JbCtx, view: View, set: Partial<JbUi> = {}) => x.a(() => { Object.assign(x.ui, { from: x.ui.view }, set, { view }); });
const openAlbum = (x: JbCtx, al: Album) => go(x, 'album', { album: al.key });
const genreOf = (x: JbCtx, st: string): Genre | undefined => x.c.genres.find((g) => g.st === st);

/** A record: its sleeve, then its title over its artist (or, by artist, the other way round). */
function card(x: JbCtx, al: Album, byArtist = false): string {
  const [top, under] = byArtist ? [al.artist, al.title] : [al.title, al.artist];
  return `<button class="jb-card" ${openAlbum(x, al)}>${art(al)}<b>${esc(top)}</b><span>${esc(under)}</span></button>`;
}
function pickRow(x: JbCtx, q: JukeboxPick, i: number | null): string {
  const al = x.c.albumOf.get(q.k), mine = q.by === x.me;
  // Already the next to play: nothing to pay for.
  const bump = mine && !q.next && i !== 1 ?`<button class="jb-mini hot" ${x.a(() => x.bump(q.k))}>Play next <b>${x.nextPrice}</b></button>` : '';
  const drop = x.owner ? `<button class="jb-mini" title="Take it off" ${x.a(() => x.drop(q.k))}>✕</button>` : '';
  return `<li class="${mine ? 'mine' : ''}">${i !== null ? `<span class="jb-qn">${i}</span>` : ''}${art(al, 'sm')}
    <span class="jb-qt"><b>${esc(q.title)}</b><span>${esc(q.artist ?? '')}</span></span>
    <span class="jb-qby">${q.next ? '<em>Next</em>' : ''}<small>${esc(mine ? 'You' : q.by)}</small></span>${bump}${drop}</li>`;
}

export function home(x: JbCtx): string {
  const n = x.box.now, al = n ? x.c.albumOf.get(n.k) : undefined;
  const hero = n
    ? `<section class="jb-hero playing">
        <div class="jb-hero-art"><span class="jb-disc"></span>${art(al, 'xl')}</div>
        <div class="jb-hero-info"><div class="jb-eyebrow">${eq}Now playing</div>
          <h2>${esc(n.title)}</h2><p><b>${esc(n.artist ?? '')}</b>${al ? ` · ${esc(al.title)}` : ''}</p>
          <div class="jb-prog"><i></i></div>
          <div class="jb-times"><span class="jb-time">0:00 / ${clock(n.dur)}</span><span>Picked by ${esc(n.by === x.me ? 'you' : n.by)}</span></div>
          <div class="jb-acts">${al ? `<button class="jb-btn ghost" ${openAlbum(x, al)}>Go to album</button>` : ''}
          ${x.owner ? `<button class="jb-btn ghost" ${x.a(x.skip)}>Skip song</button>` : ''}</div></div></section>`
    : `<section class="jb-hero idle">
        <div class="jb-hero-art"><span class="jb-idle-art"><span>♪</span></span></div>
        <div class="jb-hero-info"><div class="jb-eyebrow">Now playing</div><h2>The bar's radio</h2>
          <p>Nobody's picked anything. Put something on.</p>
          <button class="jb-btn hot" ${go(x, 'genres')}>Browse music</button></div></section>`;
  const q = x.box.queue;
  const next = `<section class="jb-upnext"><h3>Up next${q.length ? ` <b>${q.length}</b>` : ''}</h3>
    ${q.length ? `<ol>${q.slice(0, 4).map((p, i) => pickRow(x, p, i + 1)).join('')}</ol>${q.length > 4 ? `<button class="jb-more" ${go(x, 'queue')}>See all ${q.length}</button>` : ''}`
      : '<div class="jb-none"><b>Queue\'s empty</b><span>Your song plays right away.</span></div>'}</section>`;
  const feat = featured(x.c, x.table);
  return `<div class="jb-home">${hero}${next}
    <section class="jb-shelf"><h3>Featured tonight</h3><div class="jb-hscroll" data-scroll="feat">${feat.map((al) => card(x, al)).join('')}</div></section></div>`;
}

export function genres(x: JbCtx): string {
  return `<div class="jb-page"><h1 class="jb-h1">Genres</h1><div class="jb-genres">${x.c.genres.map((g) => {
    const four = g.albums.slice(0, 4);
    return `<button class="jb-genre" style="--c:${g.color}" ${go(x, 'genre', { genre: g.st })}>
      <span class="jb-mosaic">${four.map((al) => art(al)).join('')}</span>
      <span class="jb-gname">${g.freq ? `<small>${esc(g.freq)}</small>` : ''}<b>${esc(g.name)}</b><em>${g.albums.length} artist${g.albums.length === 1 ? '' : 's'}</em></span></button>`;
  }).join('')}</div></div>`;
}

export function genre(x: JbCtx): string {
  const g = genreOf(x, x.ui.genre);
  if (!g) return genres(x);
  const songs = g.albums.reduce((s, al) => s + al.songs.length, 0);
  return `<div class="jb-page"><div class="jb-band" style="--c:${g.color}">
      <button class="jb-back" ${go(x, 'genres')}>‹ Genres</button>
      <div class="jb-band-txt">${g.freq ? `<small>${esc(g.freq)}</small>` : ''}<h1>${esc(g.name)}</h1><p>${g.albums.length} artists · ${songs} songs</p></div></div>
    <div class="jb-grid">${g.albums.map((al) => card(x, al)).join('')}</div></div>`;
}

export function artists(x: JbCtx): string {
  const first = (al: Album) => { const c = al.artist.replace(/^the\s+/i, '')[0]?.toUpperCase() ?? '#'; return /[A-Z]/.test(c) ? c : '#'; };
  const have = new Set(x.c.albums.map(first));
  const letters = ['All', ...'#ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const list = x.ui.letter === 'All' ? x.c.albums : x.c.albums.filter((al) => first(al) === x.ui.letter);
  return `<div class="jb-page"><h1 class="jb-h1">Artists</h1>
    <div class="jb-az">${letters.map((l) => `<button class="${l === x.ui.letter ? 'on' : ''}" ${l === 'All' || have.has(l) ? x.a(() => { x.ui.letter = l; }) : 'disabled'}>${l}</button>`).join('')}</div>
    <div class="jb-grid">${list.map((al) => card(x, al, true)).join('')}</div></div>`;
}

export function album(x: JbCtx): string {
  const al = x.c.albums.find((a) => a.key === x.ui.album);
  if (!al) return home(x);
  const g = genreOf(x, al.st);
  const playing = x.box.now?.k, queued = new Set(x.box.queue.map((q) => q.k));
  const all = al.songs.every((s) => x.ui.picks.some((p) => p.code === s.code));
  const addAll = x.a(() => {
    if (all) x.ui.picks = x.ui.picks.filter((p) => !al.songs.some((s) => s.code === p.code));
    else for (const s of al.songs) if (!x.ui.picks.some((p) => p.code === s.code) && x.ui.picks.length < 10) x.ui.picks.push(s);
  });
  const rows = al.songs.map((s, i) => {
    const at = x.ui.picks.findIndex((p) => p.code === s.code);
    const tag = playing === s.code ? `<span class="jb-tag live">${eq}Playing</span>` : queued.has(s.code) ? '<span class="jb-tag">In the queue</span>' : '';
    return `<li><button class="jb-track${at >= 0 ? ' on' : ''}" ${x.a(x.toggle(s))}><span class="jb-tn">${i + 1}</span>
      <span class="jb-tt"><b>${esc(s.title)}</b><small>${esc(s.artist ?? al.artist)}</small></span>${tag}
      <span class="jb-td">${clock(s.dur)}</span><span class="jb-add">${at >= 0 ? `<i>✓</i>${at + 1}` : '+'}</span></button></li>`;
  }).join('');
  const back: View = x.ui.from === 'album' ? 'home' : x.ui.from;
  return `<div class="jb-page jb-album" style="--c:${g?.color ?? '#d9a441'}">
    <button class="jb-back" ${go(x, back)}>‹ Back</button>
    <div class="jb-al">
      <div class="jb-al-art">${art(al, 'xl')}</div>
      <div class="jb-al-info"><small>Album${g ? ` · ${esc(g.name)}` : ''}</small><h1>${esc(al.title)}</h1><p>${esc(al.artist)}</p>
        <p class="jb-meta">${al.songs.length} song${al.songs.length === 1 ? '' : 's'} · ${Math.max(1, Math.round(al.mins))} min</p>
        <div class="jb-acts"><button class="jb-btn hot" ${addAll}>${all ? 'Remove all' : al.songs.length === 1 ? 'Add song' : 'Add all'}</button>
          ${g ? `<button class="jb-btn ghost" ${go(x, 'genre', { genre: g.st })}>More ${esc(g.name)}</button>` : ''}</div></div>
      <ol class="jb-tracks">${rows}</ol></div></div>`;
}

export function queue(x: JbCtx): string {
  const n = x.box.now;
  return `<div class="jb-page"><h1 class="jb-h1">Up next</h1><ol class="jb-qlist">
    ${n ? `<li class="now">${art(x.c.albumOf.get(n.k), 'sm')}<span class="jb-qt"><b>${esc(n.title)}</b><span>${esc(n.artist ?? '')}</span></span><span class="jb-tag live">${eq}Playing</span></li>` : ''}
    ${x.box.queue.map((p, i) => pickRow(x, p, i + 1)).join('') || '<li class="jb-none"><b>Nothing queued</b><span>Your song plays right away.</span></li>'}</ol></div>`;
}
