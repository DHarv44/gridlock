// CarPal as markup: the unit's bar (the clock and how far you've to go, what's playing and its
// controls, the apps as icons), and what's projected over the map above it: the app you tapped
// (the stations and your Snotify, your contacts, your messages) or a call. Buttons carry
// `data-act` (and `data-arg`); hud/dash/dash.ts handles them.
import { RADIO } from '../../../shared/packs';
import type { Text } from '../phone';

/** What's playing, as the screen shows it. */
export interface NowPlaying {
  source: 'radio' | 'snotify' | 'off';
  title: string; artist: string;
  /** The station (or Snotify) and its look. */
  name: string; color: string; font: string;
  playing: boolean;
  /** Radio: the station's id, for the station tiles. */
  station?: string;
}

/** Where you're headed: the waypoint and the job's objective, in metres (null: none). */
export interface Heading { waypoint: number | null; job: number | null }

/** The apps projected over the map. */
export type Panel = 'audio' | 'phone' | 'messages';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const btn = (act: string, html: string, cls = '', arg = '', title = '') =>
  `<button class="dz-btn ${cls}" data-act="${act}"${arg ? ` data-arg="${esc(arg)}"` : ''}${title ? ` title="${title}"` : ''}>${html}</button>`;
const dist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);
const art = (n: NowPlaying) => `<div class="dz-art" style="--c:${n.color}">${n.source === 'snotify' ? '♫' : n.source === 'radio' ? '◉' : '–'}</div>`;
const nameStyle = (n: NowPlaying) => (n.font ? ` style="font-family:'${esc(n.font)}', Bahnschrift, sans-serif;color:${n.color}"` : '');

/** The three transport buttons, as the source has them (stations step; Snotify skips songs). */
function controls(n: NowPlaying): string {
  return `<div class="dz-ctl">${btn('prev', '⏮')}${btn('play', n.source === 'snotify' && n.playing ? '❚❚' : n.source === 'off' ? '▶' : n.source === 'radio' ? '■' : '▶', 'dz-big')}${btn('next', '⏭')}</div>`;
}

/** The unit's bar. The maps icon steps the map's range; the others put their app over the map. */
export function barView(n: NowPlaying, clock: string, h: Heading, unread: number, open: Panel | null): string {
  const icon = (act: string, id: string, glyph: string, color: string, title: string, badge = 0) =>
    `<button class="dz-micon${open === id ? ' on' : ''}" data-act="${act}" data-arg="${id}" title="${title}" style="--c:${color}">${glyph}${badge ? `<i>${badge > 9 ? '9+' : badge}</i>` : ''}</button>`;
  const to = h.waypoint !== null ? `<span>➤ ${dist(h.waypoint)}</span>` : h.job !== null ? `<span class="job">➤ ${dist(h.job)}</span>` : '';
  return `<div class="dz-bar"><div class="dz-time"><b>${esc(clock)}</b>${to}</div>
    <div class="dz-mnp" data-act="app" data-arg="audio">${art(n)}<div class="dz-np-text"><small${nameStyle(n)}>${esc(n.name || 'Audio')}</small><b>${esc(n.title)}</b><span>${esc(n.artist)}</span></div></div>
    ${controls(n)}<div class="dz-micons">${icon('app', 'audio', '♫', '#e2493b', 'Audio')}${icon('zoom', 'maps', '➤', '#2f9e5b', 'Map range')}${icon('app', 'phone', '☎', '#33b14e', 'Phone')}${icon('app', 'messages', '✉', '#2f8de0', 'Messages', unread)}</div></div>`;
}

const head = (title: string, extra = '') => `<div class="dz-phead">${title}${extra}${btn('close', '✕', 'dz-x', '', 'Close')}</div>`;

/** The stations (tap to tune) or your Snotify, in a row you scroll sideways. */
export function audioPanel(n: NowPlaying, tab: 'radio' | 'snotify', stations: Set<string>, liked: number): string {
  const tabs = `<div class="dz-tabs">${btn('tab', 'Radio', tab === 'radio' ? 'on' : '', 'radio')}${btn('tab', 'Snotify', tab === 'snotify' ? 'on' : '', 'snotify')}</div>`;
  const tiles = tab === 'radio'
    ? RADIO.filter((s) => stations.has(s.id)).map((s) => btn('tune', `<i style="background:${s.color}">${s.talk ? '🎙' : '◉'}</i><span style="font-family:'${esc(s.font)}', Bahnschrift, sans-serif">${esc(s.name)}</span>`, `dz-tile${n.station === s.id ? ' on' : ''}`, s.id)).join('')
      + btn('tune', '<i class="dz-offdot">⏻</i><span>Off</span>', `dz-tile${n.source === 'off' ? ' on' : ''}`, 'off')
    : btn('snotify', `<i class="dz-liked">♥</i><span>Liked Songs<small>${liked} songs · shuffle</small></span>`, 'dz-tile', 'liked')
      + btn('snotify', '<i class="dz-all">≡</i><span>All songs<small>shuffle</small></span>', 'dz-tile', 'all')
      + btn('snotify', '<i class="dz-car">♫</i><span>Through the car<small>Snotify on the radio</small></span>', `dz-tile${n.source === 'snotify' ? ' on' : ''}`, 'car');
  return `<div class="dz-panel">${head('', tabs)}<div class="dz-hscroll">${tiles}</div></div>`;
}

export function phonePanel(contacts: { id: string; name: string; color: string }[]): string {
  const chips = contacts.map((c) => btn('call', `<i class="dz-dot" style="background:${c.color}"></i><span>${esc(c.name)}</span><em>☎</em>`, 'dz-tile dz-chip', c.id)).join('');
  return `<div class="dz-panel">${head('<b>Contacts</b>')}${chips ? `<div class="dz-hscroll">${chips}</div>` : '<p class="dz-empty">No numbers yet. Work the payphones for a gang until they trust you with theirs.</p>'}</div>`;
}

/** One message at a time, newest first, stepped with the arrows. */
export function messagesPanel(texts: readonly Text[], i: number): string {
  const t = texts[i];
  if (!t) return `<div class="dz-panel">${head('<b>Messages</b>')}<p class="dz-empty">No messages.</p></div>`;
  const step = texts.length > 1 ? `<div class="dz-step">${btn('msg', '‹', '', '-1', 'Newer')}${btn('msg', '›', '', '1', 'Older')}</div>` : '';
  return `<div class="dz-panel">${head(`<b>Messages <small>${i + 1} of ${texts.length}</small></b>`, step)}
    <div class="dz-msg"><span><b>${esc(t.from)}</b><small>${esc(t.at)}</small></span><p>${esc(t.body)}</p></div></div>`;
}

/** A call ringing: who, and answer or decline. */
export function callBanner(who: { name: string; color: string }): string {
  return `<div class="dz-ring"><i class="dz-dot" style="background:${who.color}"></i><div><small>Incoming call</small><b style="color:${who.color}">${esc(who.name)}</b></div>${btn('decline', '✕', 'dz-decline', '', 'Decline')}${btn('answer', '☎', 'dz-answer', '', 'Answer')}</div>`;
}

/** On a call: who, and what they're saying (or "Calling…"). */
export function talkBanner(who: { name: string; color: string; text: string }): string {
  return `<div class="dz-ring dz-talk"><i class="dz-dot" style="background:${who.color}"></i><div><small>On the phone · <b style="color:${who.color}">${esc(who.name)}</b></small><p>${esc(who.text)}</p></div></div>`;
}
