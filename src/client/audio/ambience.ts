// Background sound on foot: a few quiet recordings the universe names (ZoneSpec.ambience by zone,
// Universe.ambience for what's round you), blended by the zones about you (sampled in a ring, so a
// border crossfades as you walk over it), day against night, how near open water is, how many people
// are about and how high you stand. Indoors it's muffled; in a vehicle it fades out (the engine and
// the radio have it). Sparse on purpose: the mix is capped, and everything sits under the game.
import { UNIVERSE, ZONES } from '../../shared/packs';
import type { CityMap } from '../../shared/world/city';
import { isWayStrip } from '../../shared/world/levels';
import type { EntityStore } from '../net/entities';

/** The beds' loudness against the game's other sounds (0..1 bed gains are scaled by it). */
const LEVEL = 0.16;
/** The most the beds may add up to before LEVEL: several at once never make a wall of sound. */
const MAX_SUM = 1.1;
/** How far round you zones are sampled (m). */
const RING = 40;
/** Open water heard up to this far (m), at full within WATER_FULL. */
const WATER_RANGE = 70, WATER_FULL = 12;
/** People on foot within CROWD_R m: CROWD_FROM of them before there's a murmur, CROWD_FULL for all of it. */
const CROWD_R = 24, CROWD_FROM = 3, CROWD_FULL = 12;
/** Height over the street (m) where the wind up high starts, and where it's full. */
const HIGH_FROM = 6, HIGH_FULL = 20;
/** Indoors the beds are this much of themselves. */
const INDOORS = 0.3;
/** Seconds between readings of what's round you (the mix fades smoothly between them). */
const EVERY = 0.25;

const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);
const WATER_STEPS = [6, 14, 24, 36, 50, 70];

/** Where you're listening from: over the map (x, y), height over the street (z), the floor you're on
 *  (world/levels.ts: 0 the street, a way's strip a viaduct, else upstairs) and whether on foot. */
export interface Ear { x: number; y: number; z: number; f: number; onFoot: boolean }

export class Ambience {
  private wait = 0;
  private mix = new Map<string, number>();

  constructor(private map: CityMap) {}

  /** Every frame: the gain for each bed (Sound.ambience fades to them). `night` 0..1. */
  update(dt: number, ear: Ear | null, night: number, store: EntityStore): Map<string, number> {
    this.wait -= dt;
    if (this.wait > 0) return this.mix;
    this.wait = EVERY;
    const mix = new Map<string, number>();
    if (ear?.onFoot) {
      this.zones(mix, ear, night);
      const amb = UNIVERSE.ambience;
      if (amb?.water) add(mix, amb.water.sound, amb.water.gain * this.waterNear(ear));
      if (amb?.crowd) add(mix, amb.crowd.sound, amb.crowd.gain * crowd(store, ear));
      if (amb?.high) add(mix, amb.high.sound, amb.high.gain * clamp01((ear.z - HIGH_FROM) / (HIGH_FULL - HIGH_FROM)));
      let sum = 0;
      for (const g of mix.values()) sum += g;
      const k = LEVEL * (sum > MAX_SUM ? MAX_SUM / sum : 1) * (this.indoors(ear) ? INDOORS : 1);
      for (const [n, g] of mix) mix.set(n, g * k);
    }
    // Beds no longer wanted stay in the map at 0, so they fade out rather than stop.
    for (const n of this.mix.keys()) if (!mix.has(n)) mix.set(n, 0);
    this.mix = mix;
    return mix;
  }

  /** The zones round you, each a share of the mix (where you stand counts double), day to night. */
  private zones(mix: Map<string, number>, ear: Ear, night: number): void {
    const seen: { z: number; w: number }[] = [{ z: this.map.zoneAt(ear.x, ear.y), w: 2 }];
    for (const [dx, dy] of DIRS) seen.push({ z: this.map.zoneAt(ear.x + dx * RING, ear.y + dy * RING), w: 1 });
    const total = seen.reduce((s, p) => s + (ZONES[p.z]?.ambience ? p.w : 0), 0);
    if (!total) return;
    for (const { z, w } of seen) {
      const a = ZONES[z]?.ambience;
      if (!a) continue;
      const share = w / total;
      for (const [n, g] of Object.entries(a.day)) add(mix, n, g * share * (1 - night));
      for (const [n, g] of Object.entries(a.night ?? a.day)) add(mix, n, g * share * night);
    }
  }

  /** Upstairs, or in a walk-in room on the ground floor. */
  private indoors(ear: Ear): boolean {
    if (ear.f > 0 && !isWayStrip(ear.f)) return true;
    return this.map.city.interiors.some(({ room: r }) => ear.x > r.x0 && ear.x < r.x1 && ear.y > r.y0 && ear.y < r.y1);
  }

  /** 1 at the water's edge, fading to 0 WATER_RANGE m off. */
  private waterNear(ear: Ear): number {
    if (this.map.isWater(ear.x, ear.y)) return 1;
    for (const d of WATER_STEPS) {
      for (const [dx, dy] of DIRS) {
        if (this.map.isWater(ear.x + dx * d, ear.y + dy * d)) return clamp01(1 - (d - WATER_FULL) / (WATER_RANGE - WATER_FULL));
      }
    }
    return 0;
  }
}

/** How much of a crowd is round you: people on foot (alive) close by. */
function crowd(store: EntityStore, ear: Ear): number {
  let n = 0;
  for (const e of store.all.values()) {
    if (e.kind !== 0 || e.data[6] & 1) continue;
    if (Math.abs(e.x - ear.x) < CROWD_R && Math.abs(e.y - ear.y) < CROWD_R && Math.hypot(e.x - ear.x, e.y - ear.y) < CROWD_R) n++;
  }
  return clamp01((n - CROWD_FROM) / (CROWD_FULL - CROWD_FROM));
}

const add = (m: Map<string, number>, n: string, g: number) => { if (g > 0) m.set(n, (m.get(n) ?? 0) + g); };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
