// A bar jukebox's touchscreen, in the bar games' box (hud/tableRoom.ts), the way a modern bar
// jukebox works: browse by genre or artist, open a record, tap its songs to pick them (one, or up
// to ten), then pay along the foot of the screen: so much a song in the queue, more each to have
// them played next. Home shows what's on (its sleeve big, the screen washed in its colours), what's
// up next and tonight's featured records. The pages are hud/jukebox/views.ts, the sleeves
// jukebox/covers.ts; the songs are the radio's (shared/jukebox.ts) and the server queues them for
// the whole bar (systems/jukebox.ts).
import { TABLES } from '../../shared/packs';
import type { JukeboxSong } from '../../shared/jukebox';
import type { YouState } from '../../shared/protocol';
import { type TableSpot, tableTitle } from '../../shared/world/tables';
import { jukeboxOf } from '../game/jukeboxState';
import { cashLine, type TableScreen } from './cardTable';
import { catalog, clock } from './jukebox/catalog';
import { coverUrl } from './jukebox/covers';
import * as page from './jukebox/views';
import { esc, money as $, type Act, type TableSend } from './tableFelt';
import './jukebox.css';

const MAX_PICKS = 10;

/** Where you are on the screen and what you've picked (kept while you're at the box). */
const ui: page.JbUi = { view: 'home', genre: '', album: '', letter: 'All', from: 'home', picks: [], next: false };
/** Picks on the tray last time it was drawn (it slides up when the first goes on). */
let trayShown = 0;

/** The song playing: how far through and the time, written straight onto the screen. */
function progress(start: number, dur: number): void {
  const t = Math.max(0, Math.min(dur, (Date.now() - start) / 1000));
  const bar = document.querySelector<HTMLElement>('.jb-prog i');
  if (bar) bar.style.width = `${(t / dur) * 100}%`;
  const time = document.querySelector<HTMLElement>('.jb-time');
  if (time) time.textContent = `${clock(t)} / ${clock(dur)}`;
}

export function jukeboxScreen(spot: TableSpot, you: YouState, me: string, owner: boolean, send: TableSend, a: Act): TableScreen {
  const [each, next] = TABLES[spot.spec].stakes;
  const box = jukeboxOf(spot.id);
  const c = catalog();
  const base = { title: tableTitle(spot), sub: `${$(each)} a song · ${$(next)} to play it next`, money: cashLine(you), cash: you.cash, log: [], groups: [], leaveText: 'Step away' };
  if (!c) return { ...base, felt: '<div class="jb"><div class="jb-screen"><div class="jb-boot"><span class="jb-logo">Jukebox</span></div></div></div>' };

  const toggle = (s: JukeboxSong) => () => {
    const i = ui.picks.findIndex((p) => p.code === s.code);
    if (i >= 0) ui.picks.splice(i, 1);
    else if (ui.picks.length < MAX_PICKS) ui.picks.push(s);
  };
  const x: page.JbCtx = {
    c, a, ui, box, me, table: spot.id, toggle, owner, nextPrice: $(next),
    bump: (k) => send({ op: 'jbBump', table: spot.id, k: [k] }),
    skip: () => send({ op: 'jbSkip', table: spot.id }),
    drop: (k) => send({ op: 'jbDrop', table: spot.id, k: [k] }),
  };
  const body = page[ui.view](x);

  const nav = (['home', 'genres', 'artists', 'queue'] as const).map((v) => {
    const on = ui.view === v || (v === 'genres' && ui.view === 'genre');
    const label = { home: 'Home', genres: 'Genres', artists: 'Artists', queue: 'Up next' }[v];
    const badge = v === 'queue' && box.queue.length ? `<b>${box.queue.length}</b>` : '';
    return `<button class="${on ? 'on' : ''}" ${a(() => { ui.from = ui.view; ui.view = v; })}>${label}${badge}</button>`;
  }).join('');

  // The tray: what you've picked, how it's to play, what it costs, and the button.
  const count = ui.picks.length, price = (ui.next ? next : each) * count, short = you.cash + you.bank < price;
  const enter = count > 0 && trayShown === 0;
  trayShown = count;
  const tray = count ? `<footer class="jb-tray${enter ? ' enter' : ''}">
      <div class="jb-stack">${ui.picks.slice(0, 4).map((p) => page.art(c.albumOf.get(p.code), 'sm')).join('')}</div>
      <div class="jb-tray-txt"><b>${count} song${count === 1 ? '' : 's'} picked</b><span>${esc(ui.picks.map((p) => p.title).join(' · '))}</span></div>
      <button class="jb-clear" ${a(() => { ui.picks = []; })}>Clear</button>
      <div class="jb-seg"><button class="${ui.next ? '' : 'on'}" ${a(() => { ui.next = false; })}>Queue<em>${$(each)} each</em></button><button class="${ui.next ? 'on' : ''}" ${a(() => { ui.next = true; })}>Play next<em>${$(next)} each</em></button></div>
      <button class="jb-play" ${short ? 'disabled' : a(() => {
        send({ op: 'jbPlay', table: spot.id, k: ui.picks.map((p) => p.code), n: ui.next ? 1 : 0 });
        ui.picks = []; ui.next = false; ui.from = ui.view; ui.view = 'home';
      })}><span>${short ? 'Not enough cash' : 'Play'}</span><b>${$(price)}</b></button></footer>` : '';

  // The screen washed in the colours of what's playing.
  const now = box.now ? c.albumOf.get(box.now.k) : undefined;
  const wash = now ? coverUrl(now.artist, now.title, now.st) : '';
  const felt = `<div class="jb"><div class="jb-screen"${wash ? ` style="--wash:url(${wash})"` : ''}>
    <header class="jb-top"><span class="jb-logo">Jukebox</span><nav class="jb-nav">${nav}</nav></header>
    <main class="jb-main" data-scroll="main:${ui.view}:${ui.genre}:${ui.album}:${ui.letter}">${body}</main>${tray}</div></div>`;

  return { ...base, felt, tick: () => { if (box.now) progress(box.now.start, box.now.dur); } };
}
