// A venue's sound system (a strip club or bar: packs PropertySpec `music`): it plays a local music
// station, one broadcasting from the venue's part of town (packs STUDIOS' zones; talk stations never),
// out of the stations its spec names if it names any, on the broadcast clock like the car radio
// (audio/radio.ts), so it's the same song a car outside is playing. A venue that shuffles (a bar)
// plays a mix of all its stations' songs instead, on the same clock, the same mix for everyone in
// the room. Heard inside its room, fading in at the door and out as you leave.
import { PROPERTIES, RADIO, STUDIOS, UNIVERSE, ZONES } from '../../shared/packs';
import { mixAir } from '../../shared/radioMix';
import { onAir, type RadioListing, type StationList } from '../../shared/radioSchedule';
import { seasonal } from '../../shared/radioSeason';
import { awakened, currentSeason } from '../game/season';
import { onDial } from './radioDial';
import type { CityMap } from '../../shared/world/city';
import type { Interior } from '../../shared/world/interiors';
import { RadioClock } from './radioClock';
import { type Item, itemOf, srcOf } from './radioItems';

/** How loud the sound system is (before the music volume), and how quickly it fades (s). */
const LEVEL = 0.75;
const FADE_S = 0.6;

/** What a venue's sound system plays: `key` names the broadcast (a station, or a venue's own mix),
 *  `stations` the stations it's made of (one, unless it shuffles). */
export interface VenueTune { key: string; stations: string[]; track?: Track }

/** A song the bar's jukebox is playing (game/jukeboxState.ts): its station folder, file, and when
 *  it started and ends (Unix s, on the radio clock). */
interface Track { st: string; file: string; start: number; end: number }

/** What a bar's speakers play while its jukebox has a song on: that song, from where it's got to. */
export function jukeboxTune(table: number, now: { st: string; file: string; start: number; dur: number }): VenueTune {
  const start = now.start / 1000;
  return { key: `jb:${table}:${now.start}`, stations: [now.st], track: { st: now.st, file: now.file, start, end: start + now.dur } };
}

/** The station a venue plays: of the stations its spec names (else every music station), one
 *  broadcasting from its zone, else any of them; picked by the place's id so each venue keeps its own.
 *  A shuffling venue plays its own mix of every one of them. */
export function venueStation(map: CityMap, room: Interior): VenueTune | null {
  const spec = PROPERTIES[room.place.spec];
  const named = spec?.music;
  const zone = ZONES[map.zoneAt(room.place.x, room.place.y)]?.id;
  // Music stations on the dial this month (Holiday FM only in its holidays: radioDial.ts).
  const music = RADIO.filter((s) => !s.talk && onDial(s.id));
  const chosen = Array.isArray(named) ? music.filter((s) => named.includes(s.id)) : [];
  const allowed = chosen.length ? chosen : music;
  if (spec?.shuffle && allowed.length > 1) return { key: `mix:${room.place.id}`, stations: allowed.map((s) => s.id) };
  const local = allowed.filter((s) => STUDIOS.some((t) => t.stations.includes(s.id) && !!zone && t.zones.includes(zone)));
  const pool = local.length ? local : allowed;
  const id = pool.length ? pool[room.place.id % pool.length].id : null;
  return id ? { key: id, stations: [id] } : null;
}

/** What a tune is playing at `t`. */
export function tuneAir(tune: VenueTune, lists: Record<string, StationList>, t: number): Item | null {
  // A jukebox song: until it's (all but) over; then quiet until the next comes on.
  if (tune.track) return t < tune.track.end - 0.5 ? { station: tune.track.st, file: tune.track.file, ad: false, start: tune.track.start, endsAt: tune.track.end } : null;
  if (tune.stations.length === 1) {
    const list = lists[tune.key], air = list ? onAir(tune.key, list, t) : null;
    return air ? itemOf(tune.key, air) : null;
  }
  const mix = mixAir(tune.key, tune.stations, lists, t);
  return mix ? itemOf(mix.station, mix.air) : null;
}

/** The music venue you're standing in (on the ground floor, on foot), if any. */
export function venueAt(map: CityMap, ear: { x: number; y: number; f: number } | null): Interior | null {
  if (!ear || ear.f !== 0) return null;
  return map.city.interiors.find(({ place, property, room: r }) => property && !!PROPERTIES[place.spec]?.music
    && ear.x > r.x0 && ear.x < r.x1 && ear.y > r.y0 && ear.y < r.y1) ?? null;
}

export class VenueMusic {
  private el = new Audio();
  private stations: Record<string, StationList> | null = null;
  private loading = false;
  private clock = new RadioClock();
  private tune: VenueTune | null = null;
  private item: Item | null = null;
  private vol = 0;
  private gen = 0;
  private retryT = 0;

  constructor(private muted: boolean) {
    this.el.preload = 'auto';
    this.el.volume = 0;
    this.el.addEventListener('ended', () => { this.item = null; this.join(); });
    this.el.addEventListener('error', () => { if (this.el.getAttribute('src')) this.item = null; });
  }

  /** Every frame: what the venue you're in plays (null: none), the music volume (0..1), and
   *  `quiet` while your phone's music plays over it. */
  update(dt: number, tune: VenueTune | null, level: number, quiet: boolean): void {
    if (this.muted) return;
    if (tune && tune.key !== this.tune?.key) { this.tune = tune; this.item = null; this.join(); }
    // Still loading the listing, a track that wouldn't load, sound not allowed yet: try again.
    if (tune && !this.item && (this.retryT -= dt) <= 0) { this.retryT = 1; this.join(); }
    const want = tune && !quiet ? LEVEL * level : 0;
    this.vol += Math.sign(want - this.vol) * Math.min(Math.abs(want - this.vol), dt / FADE_S);
    this.el.volume = Math.max(0, Math.min(1, this.vol));
    // Faded right out after leaving: the system stops (and tunes in afresh next time).
    if (!tune && this.vol <= 0 && this.tune) { this.tune = null; this.stop(); }
  }

  /** Tunes in to the broadcast as it is now: the right track at the right second. */
  private join(): void {
    if (!this.stations) { void this.load(); return; }
    // This month's songs (holiday songs only in theirs: shared/radioSeason.ts); one playing on as
    // its month ends plays out, as this only asks again when it's over.
    const it = this.tune ? tuneAir(this.tune, seasonal(this.stations, currentSeason().month, awakened()), this.clock.now()) : null;
    if (!it) return;
    const gen = ++this.gen;
    this.item = it;
    this.el.src = srcOf(it);
    this.el.addEventListener('loadedmetadata', () => {
      if (gen !== this.gen) return;
      this.el.currentTime = Math.max(0, Math.min(this.el.duration - 0.25, this.clock.now() - it.start));
      this.el.play().catch(() => { this.item = null; }); // sound held back till the page is used: retry
    }, { once: true });
  }

  private async load(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    try {
      const list = (await (await fetch(`/api/radio?u=${encodeURIComponent(UNIVERSE.id)}`)).json()) as RadioListing;
      await this.clock.sync();
      this.stations = list?.stations && typeof list.stations === 'object' ? list.stations : {};
    } catch { /* offline: no music */ }
    this.loading = false;
  }

  /** Silence at once (and leaving the game). */
  stop(): void {
    this.gen++;
    this.item = null;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
  }
}
