// CarPal, the in-car dash screen (GTA's take on a phone-projection car screen): while you're in a
// vehicle with a screen (VehicleSpec.dash) it sits at the bottom centre in that vehicle's bezel
// (bezels.ts), worked with the mouse like a touch screen. A rail of apps down the left (with the
// clock); the Dashboard, Maps, Audio (the radio's stations, your Snotify), Phone and Messages
// (dashViews.ts). It works the same radio, Snotify and phone as everything else; a call ringing
// shows over it. Not on touch play, where the screen is the phone's.
import './dash.css';
import './bezels.css';
import { RADIO, VEHICLES } from '../../../shared/packs';
import { PHONE_ID, type Radio } from '../../audio/radio';
import type { Snotify, Song } from '../../audio/snotify';
import type { Phone } from '../phone';
import { BEZELS } from './bezels';
import { audioView, callBanner, dashboardView, esc, type Heading, mapsView, messagesView, miniView, type NowPlaying, phoneView, talkBanner } from './dashViews';

type App = 'home' | 'maps' | 'audio' | 'phone' | 'messages';
const APPS: [App, string, string, string][] = [
  ['home', 'Dashboard', '▦', '#4a5260'], ['maps', 'Maps', '➤', '#2f9e5b'], ['audio', 'Audio', '♫', '#e2493b'],
  ['phone', 'Phone', '☎', '#33b14e'], ['messages', 'Messages', '✉', '#2f8de0'],
];
/** Map ranges (metres from the middle to the edge), Dashboard first. */
const ZOOMS = [140, 220, 360, 600];
/** The folded-down map's range across (it's wide and short, so this is side to side). */
const GLASS_RANGE = 300;
const OFF = { title: 'Radio off', artist: '', name: '', color: '#6b7380', font: '' };

export interface DashDeps {
  radio: Radio; snotify: Snotify; phone: Phone;
  /** Your liked songs (and every song), for Snotify's shuffles. */
  liked: () => Song[];
  /** The car's radio changed (a station, the phone, -1 off): everybody riding in it hears it. */
  tuned: (station: number) => void;
}

/** What the game tells the dash each frame. */
export interface DashFrame { vehicleType: number; riding: boolean; touch: boolean; clock: string; heading: Heading; speed: number }

export class Dash {
  private root = document.createElement('div');
  private bezel: HTMLElement;
  private clockEl: HTMLElement;
  private main: HTMLElement;
  private callEl: HTMLElement;
  private miniEl: HTMLElement;
  /** Folded down, the live map shows see-through above the strip. */
  private glassEl: HTMLElement;
  /** Folded down to a strip while you drive (open when you stop: update()), and whether you're on
   *  the move (with some hysteresis). */
  private mini = true;
  private moving = false;
  private stillT = 0;
  private stopOpened = false;
  private clock = '';
  private miniHtml = '';
  private mapCanvas = document.createElement('canvas');
  private app: App = 'home';
  private tab: 'radio' | 'snotify' = 'radio';
  private zoom = 1;
  private open = -1;
  private type = -1;
  private html = '';
  private callHtml = '';
  private lastStation = RADIO[0]?.id ?? '';
  private refreshT = 0;
  private heading: Heading = { waypoint: null, job: null };

  constructor(private d: DashDeps) {
    this.root.className = 'dash';
    this.root.hidden = true;
    this.root.innerHTML = `<div class="dz-bezel"><div class="dz-badge"></div><i class="dz-knob l"></i><i class="dz-knob r"></i>
      <div class="dz-keys l"><i></i><i></i><i></i><i></i></div><div class="dz-keys r"><i></i><i></i><i></i><i></i></div>
      <div class="dz-screen"><nav class="dz-rail"><span class="dz-clock"></span>${APPS.map(([id, label, glyph, color]) =>
        `<button class="dz-app" data-act="app" data-arg="${id}" title="${label}" style="--c:${color}">${glyph}</button>`).join('')}
        <button class="dz-app dz-fold" data-act="fold" title="Fold down">▾</button></nav>
        <main class="dz-main"></main><div class="dz-glass"></div><div class="dz-minislot"></div><div class="dz-callslot"></div></div><div class="dz-strip"></div></div>`;
    this.bezel = this.root.querySelector('.dz-bezel')!;
    this.clockEl = this.root.querySelector('.dz-clock')!;
    this.main = this.root.querySelector('.dz-main')!;
    this.callEl = this.root.querySelector('.dz-callslot')!;
    this.miniEl = this.root.querySelector('.dz-minislot')!;
    this.glassEl = this.root.querySelector('.dz-glass')!;
    this.mapCanvas.className = 'dz-canvas';
    // A touch screen: clicks never reach the game underneath (no shots fired, no waypoints).
    for (const ev of ['mousedown', 'mouseup', 'pointerdown', 'wheel', 'contextmenu'] as const) this.root.addEventListener(ev, (e) => e.stopPropagation());
    this.root.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (t) { this.act(t.dataset.act!, t.dataset.arg ?? ''); this.render(true); }
    });
    addEventListener('resize', () => this.fit());
    this.fit();
    document.body.appendChild(this.root);
  }

  /** On screen (the game draws its map only then). */
  get showing(): boolean { return !this.root.hidden && (this.mini || !!this.main.querySelector('[data-map]')); }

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
      this.root.className = `dash bz-${spec.dash} sh-${bezel.shape}${bezel.knobs ? ' knobs' : ''}${bezel.softkeys ? ' softkeys' : ''}`;
      this.bezel.querySelector('.dz-badge')!.textContent = bezel.badge ?? '';
      this.bezel.querySelector('.dz-strip')!.innerHTML = (bezel.strip ?? []).map(([label, lit]) => `<span class="${lit ? 'lit' : ''}">${esc(label)}</span>`).join('');
      this.app = 'home';
      this.mini = true;
      this.render(true);
    }
    // Stopped for a moment it opens out (once a stop: fold it and it stays folded till you move);
    // pull away and it folds itself down again.
    this.stillT = f.speed < 0.5 ? this.stillT + dt : 0;
    if (f.speed > 2) this.stopOpened = false;
    if (this.stillT > 0.8 && !this.stopOpened) { this.stopOpened = true; if (this.mini) { this.mini = false; this.render(true); } }
    const moving = f.speed > (this.moving ? 2 : 6);
    if (moving && !this.moving && !this.mini) { this.mini = true; this.render(true); }
    this.moving = moving;
    this.clock = f.clock;
    if (this.clockEl.textContent !== f.clock) this.clockEl.textContent = f.clock;
    this.heading = f.heading;
    if ((this.refreshT -= dt) <= 0) { this.refreshT = 0.25; this.render(false); }
  }

  /** Draws the live map into its slot: `paint(ctx, size, range)` (the game's radar, square; folded
   *  down, a band across the middle of it shows above the strip). */
  paintMap(paint: (ctx: CanvasRenderingContext2D, size: number, range: number) => void): void {
    const slot = this.mini ? this.glassEl : this.main.querySelector<HTMLElement>('[data-map]');
    if (!slot || this.root.hidden) return;
    const size = Math.max(64, Math.round(Math.max(slot.clientWidth, slot.clientHeight)));
    if (this.mapCanvas.width !== size) { this.mapCanvas.width = this.mapCanvas.height = size; this.mapCanvas.style.width = this.mapCanvas.style.height = `${size}px`; }
    paint(this.mapCanvas.getContext('2d')!, size, this.mini ? GLASS_RANGE : ZOOMS[this.app === 'maps' ? this.zoom + 1 : 0]);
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
    const p = this.d.phone;
    let html: string;
    switch (this.app) {
      case 'maps': html = mapsView(); break;
      case 'audio': {
        const has = new Set(this.d.snotify.music.map((s) => s.station).concat([...this.d.snotify.songs.values()].map((s) => s.station)));
        html = audioView(n, this.tab, has, this.d.liked().length);
        break;
      }
      case 'phone': html = phoneView(p.dashContacts); break;
      case 'messages': html = messagesView(p.dashTexts, this.open); break;
      default: html = dashboardView(n, this.heading, p.dashTexts[0]);
    }
    for (const b of this.root.querySelectorAll<HTMLElement>('.dz-app')) b.classList.toggle('on', b.dataset.arg === this.app);
    this.root.classList.toggle('mini', this.mini);
    if (this.mini) {
      const strip = miniView(n, this.clock, p.dashTexts.filter((t) => !t.read).length);
      if (force || strip !== this.miniHtml) { this.miniHtml = strip; this.miniEl.innerHTML = strip; }
      if (this.mapCanvas.parentElement !== this.glassEl) this.glassEl.appendChild(this.mapCanvas);
    } else if (force || html !== this.html) {
      this.html = html;
      this.main.innerHTML = html;
      this.main.querySelector('[data-map]')?.appendChild(this.mapCanvas);
    }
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
      case 'app': this.app = arg as App; this.open = -1; break;
      case 'open': this.app = arg as App; this.open = -1; this.mini = false; break;
      case 'fold': this.mini = true; break;
      case 'tab': this.tab = arg as 'radio' | 'snotify'; break;
      case 'tune': this.tune(arg === 'off' ? null : arg); break;
      case 'zoom': this.zoom = Math.max(0, Math.min(ZOOMS.length - 2, this.zoom + (arg === 'in' ? -1 : 1))); break;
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
      case 'call': this.d.phone.call(arg); break;
      case 'read': { const i = Number(arg), t = this.d.phone.dashTexts[i]; if (t) { t.read = true; this.open = this.open === i ? -1 : i; } break; }
      case 'answer': this.d.phone.answer(); break;
      case 'decline': this.d.phone.decline(); break;
    }
  }
}
