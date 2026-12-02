// CarPal's screens, as markup: the Dashboard (map, what's playing, where you're headed), Maps,
// Audio (what's on, the controls, the stations or your Snotify), Phone and Messages. Buttons carry
// `data-act` (and `data-arg`); hud/dash/dash.ts handles them. A map slot (`data-map`) gets the
// live map canvas put in it after drawing.
import { RADIO } from '../../../shared/packs';
import type { Text } from '../phone';

/** What's playing, as the screen shows it. */
export interface NowPlaying {
  source: 'radio' | 'snotify' | 'off';
  title: string; artist: string;
  /** The station (or Snotify) and its look. */
  name: string; color: string; font: string;
  playing: boolean;
  /** Radio: the station's id, for the station grid. */
  station?: string;
}

/** Where you're headed: the waypoint and the job's objective, in metres (null: none). */
export interface Heading { waypoint: number | null; job: number | null }

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const btn = (act: string, html: string, cls = '', arg = '') => `<button class="dz-btn ${cls}" data-act="${act}"${arg ? ` data-arg="${esc(arg)}"` : ''}>${html}</button>`;
const dist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);
const art = (n: NowPlaying) => `<div class="dz-art" style="--c:${n.color}">${n.source === 'snotify' ? '♫' : n.source === 'radio' ? '◉' : '–'}</div>`;
const nameStyle = (n: NowPlaying) => (n.font ? ` style="font-family:'${esc(n.font)}', Bahnschrift, sans-serif;color:${n.color}"` : '');

/** The three transport buttons, as the source has them (stations step; Snotify skips songs). */
export function controls(n: NowPlaying): string {
  return `<div class="dz-ctl">${btn('prev', '⏮')}${btn('play', n.source === 'snotify' && n.playing ? '❚❚' : n.source === 'off' ? '▶' : n.source === 'radio' ? '■' : '▶', 'dz-big')}${btn('next', '⏭')}</div>`;
}

function nowCard(n: NowPlaying, small = false): string {
  return `<div class="dz-np${small ? ' dz-np-small' : ''}">${art(n)}<div class="dz-np-text"><small${nameStyle(n)}>${esc(n.name || 'Audio')}</small><b>${esc(n.title)}</b><span>${esc(n.artist)}</span></div></div>`;
}

export function dashboardView(n: NowPlaying, h: Heading, latest: Text | undefined): string {
  const where = h.waypoint !== null ? `<b>Waypoint</b><span>${dist(h.waypoint)}</span>` : h.job !== null ? `<b>Job</b><span>${dist(h.job)}</span>` : '';
  const info = where ? `<div class="dz-card dz-go" data-act="app" data-arg="maps"><i class="dz-pin">➤</i><div>${where}</div></div>`
    : latest ? `<div class="dz-card dz-msg" data-act="app" data-arg="messages"><i class="dz-pin">✉</i><div><b>${esc(latest.from)}</b><span>${esc(latest.body)}</span></div></div>`
    : `<div class="dz-card dz-msg"><i class="dz-pin">✓</i><div><b>No messages</b><span>Drive safe.</span></div></div>`;
  return `<div class="dz-home"><div class="dz-card dz-map" data-map data-act="app" data-arg="maps"></div>
    <div class="dz-col"><div class="dz-card dz-play" data-act="app" data-arg="audio">${nowCard(n, true)}</div>${controls(n)}${info}</div></div>`;
}

export function mapsView(): string {
  return `<div class="dz-maps"><div class="dz-map" data-map></div><div class="dz-zoom">${btn('zoom', '＋', '', 'in')}${btn('zoom', '－', '', 'out')}</div></div>`;
}

/** Audio: what's on and the controls; then the stations (tap to tune) or your Snotify. */
export function audioView(n: NowPlaying, tab: 'radio' | 'snotify', stations: Set<string>, liked: number): string {
  const tabs = `<div class="dz-tabs">${btn('tab', 'Radio', tab === 'radio' ? 'on' : '', 'radio')}${btn('tab', 'Snotify', tab === 'snotify' ? 'on' : '', 'snotify')}</div>`;
  const grid = tab === 'radio'
    ? RADIO.filter((s) => stations.has(s.id)).map((s) => btn('tune', `<i style="background:${s.color}">${s.talk ? '🎙' : '◉'}</i><span style="font-family:'${esc(s.font)}', Bahnschrift, sans-serif">${esc(s.name)}</span>`, `dz-station${n.station === s.id ? ' on' : ''}`, s.id)).join('')
      + btn('tune', '<i class="dz-offdot">⏻</i><span>Off</span>', `dz-station${n.source === 'off' ? ' on' : ''}`, 'off')
    : btn('snotify', `<i class="dz-liked">♥</i><span>Liked Songs<small>${liked} songs · shuffle</small></span>`, 'dz-station dz-wide', 'liked')
      + btn('snotify', '<i class="dz-all">≡</i><span>All songs<small>shuffle</small></span>', 'dz-station dz-wide', 'all')
      + btn('snotify', '<i class="dz-car">♫</i><span>Play through the car<small>Snotify on the car radio</small></span>', `dz-station dz-wide${n.source === 'snotify' ? ' on' : ''}`, 'car');
  return `<div class="dz-audio"><div class="dz-col">${nowCard(n)}${controls(n)}</div><div class="dz-col dz-pick">${tabs}<div class="dz-grid">${grid}</div></div></div>`;
}

export function phoneView(contacts: { id: string; name: string; color: string }[]): string {
  const rows = contacts.map((c) => `<div class="dz-row"><i class="dz-dot" style="background:${c.color}"></i><span>${esc(c.name)}</span>${btn('call', '☎', 'dz-call', c.id)}</div>`).join('');
  return `<div class="dz-list"><div class="dz-title">Contacts</div>${rows || '<p class="dz-empty">No numbers yet. Work the payphones for a gang until they trust you with theirs.</p>'}</div>`;
}

export function messagesView(texts: readonly Text[], open: number): string {
  const rows = texts.map((t, i) => `<button class="dz-row dz-text${t.read ? '' : ' new'}${i === open ? ' open' : ''}" data-act="read" data-arg="${i}"><span><b>${esc(t.from)}</b><small>${esc(t.at)}</small></span><p>${esc(t.body)}</p></button>`).join('');
  return `<div class="dz-list"><div class="dz-title">Messages</div>${rows || '<p class="dz-empty">No messages.</p>'}</div>`;
}

/** Folded down while you drive: the clock, what's playing and its controls, and the apps as little
 *  icons (Messages with how many are unread); an icon opens the full screen at that app. */
export function miniView(n: NowPlaying, clock: string, unread: number): string {
  const icon = (app: string, glyph: string, color: string, title: string, badge = 0) =>
    `<button class="dz-micon" data-act="open" data-arg="${app}" title="${title}" style="--c:${color}">${glyph}${badge ? `<i>${badge > 9 ? '9+' : badge}</i>` : ''}</button>`;
  return `<div class="dz-mini"><span class="dz-mclock">${esc(clock)}</span>
    <div class="dz-mnp" data-act="open" data-arg="audio">${art(n)}<div class="dz-np-text"><b>${esc(n.title)}</b><small${nameStyle(n)}>${esc(n.name || 'Audio')}${n.artist ? ` · ${esc(n.artist)}` : ''}</small></div></div>
    ${controls(n)}<div class="dz-micons">${icon('home', '▦', '#4a5260', 'Dashboard')}${icon('maps', '➤', '#2f9e5b', 'Maps')}${icon('phone', '☎', '#33b14e', 'Phone')}${icon('messages', '✉', '#2f8de0', 'Messages', unread)}</div></div>`;
}

/** A call ringing: over whatever's on screen. */
export function callBanner(who: { name: string; color: string }): string {
  return `<div class="dz-ring"><div><small>Incoming call</small><b style="color:${who.color}">${esc(who.name)}</b></div>${btn('decline', '✕', 'dz-decline')}${btn('answer', '☎', 'dz-answer')}</div>`;
}

/** On a call: who, and what they're saying (or "Calling…"). */
export function talkBanner(who: { name: string; color: string; text: string }): string {
  return `<div class="dz-ring dz-talk"><div><small>On the phone · <b style="color:${who.color}">${esc(who.name)}</b></small><p>${esc(who.text)}</p></div></div>`;
}
