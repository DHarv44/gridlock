// A venue's sound system (a strip club or bar: packs PropertySpec `music`): it plays a local music
// station, one broadcasting from the venue's part of town (packs STUDIOS' zones; talk stations never),
// out of the stations its spec names if it names any, on the broadcast clock like the car radio
// (audio/radio.ts), so it's the same song a car outside is playing. Heard inside its room, fading in
// at the door and out as you leave.
import { PROPERTIES, RADIO, STUDIOS, UNIVERSE, ZONES } from '../../shared/packs';
import { onAir, type RadioListing, type StationList } from '../../shared/radioSchedule';
import type { CityMap } from '../../shared/world/city';
import type { Interior } from '../../shared/world/interiors';
import { RadioClock } from './radioClock';
import { type Item, itemOf, srcOf } from './radioItems';

/** How loud the sound system is (before the music volume), and how quickly it fades (s). */
const LEVEL = 0.75;
const FADE_S = 0.6;

/** The station a venue plays: of the stations its spec names (else every music station), one
 *  broadcasting from its zone, else any of them; picked by the place's id so each venue keeps its own. */
export function venueStation(map: CityMap, room: Interior): string | null {
  const named = PROPERTIES[room.place.spec]?.music;
  const zone = ZONES[map.zoneAt(room.place.x, room.place.y)]?.id;
  const music = RADIO.filter((s) => !s.talk);
  const chosen = Array.isArray(named) ? music.filter((s) => named.includes(s.id)) : [];
  const allowed = chosen.length ? chosen : music;
  const local = allowed.filter((s) => STUDIOS.some((t) => t.stations.includes(s.id) && !!zone && t.zones.includes(zone)));
  const pool = local.length ? local : allowed;
  return pool.length ? pool[room.place.id % pool.length].id : null;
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
  private station: string | null = null;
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

  /** Every frame: the station of the venue you're in (null: none), the music volume (0..1), and
   *  `quiet` while your phone's music plays over it. */
  update(dt: number, station: string | null, level: number, quiet: boolean): void {
    if (this.muted) return;
    if (station && station !== this.station) { this.station = station; this.item = null; this.join(); }
    // Still loading the listing, a track that wouldn't load, sound not allowed yet: try again.
    if (station && !this.item && (this.retryT -= dt) <= 0) { this.retryT = 1; this.join(); }
    const want = station && !quiet ? LEVEL * level : 0;
    this.vol += Math.sign(want - this.vol) * Math.min(Math.abs(want - this.vol), dt / FADE_S);
    this.el.volume = Math.max(0, Math.min(1, this.vol));
    // Faded right out after leaving: the system stops (and tunes in afresh next time).
    if (!station && this.vol <= 0 && this.station) { this.station = null; this.stop(); }
  }

  /** Tunes in to the broadcast as it is now: the right track at the right second. */
  private join(): void {
    if (!this.stations) { void this.load(); return; }
    const id = this.station, list = id ? this.stations[id] : undefined;
    const air = id && list ? onAir(id, list, this.clock.now()) : null;
    if (!id || !air) return;
    const it = itemOf(id, air), gen = ++this.gen;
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
      this.stations = list.stations;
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
