// CarPal, the in-car dash unit (GTA's take on a phone-projection car screen): while you're in a
// vehicle with a screen (VehicleSpec.dash) a wide unit sits at the bottom left in that vehicle's
// bezel (bezels.ts): the live map on top, and under it a bar with the clock and how far you've to
// go, what's playing and its controls, the apps as icons. What you work is projected over the map: a
// call (who's calling, answer or decline; then what they say), or the app you tapped: the stations
// and your Snotify, your contacts, your messages (dashViews.ts). It's always the one size, worked
// with the mouse like a touch screen, on the same radio, Snotify and phone as everything else. Not
// on touch play, where the screen is the phone's.
import './dash.css';
import './bezels.css';
import { RADIO, VEHICLES } from '../../../shared/packs';
import { PHONE_ID, type Radio } from '../../audio/radio';
import type { Snotify, Song } from '../../audio/snotify';
import type { Phone } from '../phone';
import { BEZELS } from './bezels';
import { audioPanel, barView, callBanner, esc, type Heading, messagesPanel, type NowPlaying, type Panel, phonePanel, talkBanner } from './dashViews';

/** The map's range across (it's wide and short, so this is side to side); the maps icon steps it. */
const RANGES = [200, 300, 450];
const OFF = { title: 'Radio off', artist: '', name: '', color: '#6b7380', font: '' };

export interface DashDeps {
  radio: Radio; snotify: Snotify; phone: Phone;
  /** Your liked songs (and every song), for Snotify's shuffles. */
  liked: () => Song[];
  /** The car's radio changed (a station, the phone, -1 off): everybody riding in it hears it. */
  tuned: (station: number) => void;
}

/** What the game tells the dash each frame. */
export interface DashFrame { vehicleType: number; riding: boolean; touch: boolean; clock: string; heading: Heading }

export class Dash {
  private root = document.createElement('div');
  private bezel: HTMLElement;
  private barEl: HTMLElement;
  private glassEl: HTMLElement;
  private panelEl: HTMLElement;
  private callEl: HTMLElement;
  private mapCanvas = document.createElement('canvas');
  /** The app projected over the map (none: just the map). */
  private panel: Panel | null = null;
  private tab: 'radio' | 'snotify' = 'radio';
  /** The message shown (dashTexts index, newest first). */
  private msg = 0;
  private range = 1;
  private type = -1;
  private clock = '';
  private barHtml = '';
  private panelHtml = '';
  private callHtml = '';
  private lastStation = RADIO[0]?.id ?? '';
  private refreshT = 0;
  private heading: Heading = { waypoint: null, job: null };

  constructor(private d: DashDeps) {
    this.root.className = 'dash';
    this.root.hidden = true;
    this.root.innerHTML = `<div class="dz-bezel"><div class="dz-badge"></div><i class="dz-knob l"></i><i class="dz-knob r"></i>
      <div class="dz-keys l"><i></i><i></i></div><div class="dz-keys r"><i></i><i></i></div>
      <div class="dz-mapscreen"><div class="dz-glass"></div><div class="dz-proj"><div class="dz-pslot"></div><div class="dz-callslot"></div></div></div>
      <div class="dz-screen"><div class="dz-barslot"></div></div><div class="dz-strip"></div></div>`;
    this.bezel = this.root.querySelector('.dz-bezel')!;
    this.barEl = this.root.querySelector('.dz-barslot')!;
    this.glassEl = this.root.querySelector('.dz-glass')!;
    this.panelEl = this.root.querySelector('.dz-pslot')!;
    this.callEl = this.root.querySelector('.dz-callslot')!;
    this.mapCanvas.className = 'dz-canvas';
    this.glassEl.appendChild(this.mapCanvas);
    // A touch screen: clicks never reach the game underneath (no shots fired, no waypoints). The
    // map itself lets them through (dash.css); a wheel over a row of tiles scrolls it sideways.
    for (const ev of ['mousedown', 'mouseup', 'pointerdown', 'contextmenu'] as const) this.root.addEventListener(ev, (e) => e.stopPropagation());
    this.root.addEventListener('wheel', (e) => {
      e.stopPropagation();
      const row = (e.target as HTMLElement).closest<HTMLElement>('.dz-hscroll');
      if (row) { row.scrollLeft += e.deltaY + e.deltaX; e.preventDefault(); }
    }, { passive: false });
    this.root.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (t) { this.act(t.dataset.act!, t.dataset.arg ?? ''); this.render(true); }
    });
    addEventListener('resize', () => this.fit());
    this.fit();
    document.body.appendChild(this.root);
  }

  /** On screen, with its map (the game draws the map only then). */
  get showing(): boolean { return !this.root.hidden; }

  /** Up at all (the game puts its own radar away then). */
  get up(): boolean { return !this.root.hidden; }

  /** Every frame: shows (in its vehicle's bezel) or hides it, and keeps what it shows current. */
  update(dt: number, f: DashFrame): void {
    const spec = f.riding && !f.touch ? VEHICLES[f.vehicleType] : undefined;
    const bezel = spec?.dash ? BEZELS[spec.dash] : undefined;
    this.root.hidden = !bezel;
    this.d.radio.dashed = !!bezel;
    this.d.phone.docked = !!bezel;
    if (!bezel || !spec?.dash) { this.type = -1; return; }
    if (f.vehicleType !== this.type) {
      this.type = f.vehicleType;
      this.root.className = `dash bz-${spec.dash} sh-${bezel.shape}${bezel.knobs ? ' knobs' : ''}${bezel.softkeys ? ' softkeys' : ''}${bezel.badge ? ' badged' : ''}`;
      this.bezel.querySelector('.dz-badge')!.textContent = bezel.badge ?? '';
      this.bezel.querySelector('.dz-strip')!.innerHTML = (bezel.strip ?? []).map(([label, lit]) => `<span class="${lit ? 'lit' : ''}">${esc(label)}</span>`).join('');
      this.panel = null;
      this.render(true);
    }
    this.clock = f.clock;
    this.heading = f.heading;
    if ((this.refreshT -= dt) <= 0) { this.refreshT = 0.25; this.render(false); }
  }

  /** Draws the live map: `paint(ctx, size, range)` (the game's radar, square; a band across the
   *  middle of it shows, you in the middle). */
  paintMap(paint: (ctx: CanvasRenderingContext2D, size: number, range: number) => void): void {
    if (this.root.hidden) return;
    const size = Math.max(64, Math.round(this.glassEl.clientWidth));
    if (this.mapCanvas.width !== size) { this.mapCanvas.width = this.mapCanvas.height = size; this.mapCanvas.style.width = this.mapCanvas.style.height = `${size}px`; }
    paint(this.mapCanvas.getContext('2d')!, size, RANGES[this.range]);
  }

  /** Scales with the window: full size on a 1080p screen, smaller on small ones. */
  private fit(): void {
    const k = Math.max(0.55, Math.min(1.15, Math.min(innerWidth / 1700, innerHeight / 980)));
    this.root.style.setProperty('--k', String(k));
  }

  private now(): NowPlaying {
    const r = this.d.radio, s = this.d.snotify;
    if (s.playing || r.onPhoneSlot) {
      const c = s.current;
      return { source: 'snotify', title: c?.title ?? 'Snotify', artist: c?.artist ?? 'Nothing playing', name: 'Snotify', color: '#a6d63a', font: 'Comfortaa', playing: s.playing };
    }
    const st = RADIO.find((x) => x.id === r.onAirStation);
    if (!st) return { source: 'off', playing: false, ...OFF };
    const on = r.onAirNow;
    return { source: 'radio', title: on?.title || 'Tuning in…', artist: on?.artist ?? '', name: st.name, color: st.color, font: st.font, playing: true, station: st.id };
  }

  private render(force: boolean): void {
    const n = this.now();
    if (n.station) this.lastStation = n.station;
    const p = this.d.phone, texts = p.dashTexts;
    const bar = barView(n, this.clock, this.heading, texts.filter((t) => !t.read).length, this.panel);
    if (force || bar !== this.barHtml) { this.barHtml = bar; this.barEl.innerHTML = bar; }
    let panel = '';
    if (this.panel === 'audio') {
      const has = new Set(this.d.snotify.music.map((s) => s.station).concat([...this.d.snotify.songs.values()].map((s) => s.station)));
      panel = audioPanel(n, this.tab, has, this.d.liked().length);
    } else if (this.panel === 'phone') panel = phonePanel(p.dashContacts);
    else if (this.panel === 'messages') {
      this.msg = Math.min(this.msg, Math.max(0, texts.length - 1));
      if (texts[this.msg]) texts[this.msg].read = true;
      panel = messagesPanel(texts, this.msg);
    }
    // Only rewritten when it changes, so a row you've scrolled stays where you left it.
    if (panel !== this.panelHtml) { this.panelHtml = panel; this.panelEl.innerHTML = panel; }
    const ring = p.dashRinging, line = p.dashTalking;
    const call = ring ? callBanner(ring) : line ? talkBanner(line) : '';
    if (call !== this.callHtml) { this.callHtml = call; this.callEl.innerHTML = call; }
  }

  private tune(id: string | null): void {
    if (id !== PHONE_ID) this.d.snotify.pause();
    const n = this.d.radio.listen(id);
    if (n !== null) this.d.tuned(n);
  }

  private act(act: string, arg: string): void {
    const s = this.d.snotify, n = this.now();
    switch (act) {
      case 'app': { const a = arg as Panel; this.panel = this.panel === a ? null : a; if (a === 'messages') this.msg = 0; break; }
      case 'close': this.panel = null; break;
      case 'tab': this.tab = arg as 'radio' | 'snotify'; break;
      case 'tune': this.tune(arg === 'off' ? null : arg); break;
      case 'zoom': this.range = (this.range + 1) % RANGES.length; break;
      case 'msg': { const k = this.d.phone.dashTexts.length; if (k) this.msg = (this.msg + Number(arg) + k) % k; break; }
      case 'prev': case 'next': {
        const dir = act === 'next' ? 1 : -1;
        if (n.source === 'snotify') { if (dir > 0) s.next(); else s.prev(); break; }
        const st = this.d.radio.next(dir);
        if (st !== null) { s.pause(); this.d.tuned(st); }
        break;
      }
      case 'play':
        if (n.source === 'snotify') s.toggle();
        else this.tune(n.source === 'radio' ? null : this.lastStation);
        break;
      case 'snotify':
        if (arg === 'car') this.tune(PHONE_ID);
        else { const all = arg === 'liked' ? this.d.liked() : s.music; if (all.length) { s.play(all, null, true); this.tune(PHONE_ID); } }
        break;
      case 'call': this.d.phone.call(arg); this.panel = null; break;
      case 'answer': this.d.phone.answer(); break;
      case 'decline': this.d.phone.decline(); break;
    }
  }
}
