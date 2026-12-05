// A zoo's animals in the world, kept to its book (game/zoo/zooBook.ts): each pen's head count of its
// species, one registry slot each ('zoo:<grounds>:<pen>:<n>', so a save keeps them where they were).
// Like the city's other fixed vehicles (systems/population.ts), they're unloaded when nobody's near
// and stocked while nobody's looking; but an animal the owner has just bought is brought in at once,
// and one no longer in the book (sold, or the pen given another kind) is taken away. In a zoo nobody
// owns, a dead animal is replaced in time; in an owned one it's gone, and the book's count with it.
import { vehicleIndex } from '../../../shared/packs';
import { dist2 } from '../../../shared/math';
import type { Pen } from '../../../shared/world/grounds';
import type { Vehicle } from '../entities';
import { removeVehicle, spawnVehicle } from '../factory';
import { LOAD_IN } from '../systems/streamIn';
import type { World } from '../world';

/** How long before a zoo nobody owns gets a dead animal replaced (s). */
const REPLACE_S = 150;
/** Brought in from this near (m): out past what's sent, by as far as a fast car comes in the second
 *  between two looks (systems/streamIn.ts); taken away past GONE. */
const NEAR = LOAD_IN + 15, GONE = 300;

/** One animal's place: where it's put in, the slot, the vehicle there now. */
interface Slot { key: string; x: number; y: number; angle: number; leash: number; animal: string; veh: number; readyAt: number; now: boolean }

export class ZooStock {
  private slots = new Map<string, Slot>();

  constructor(private w: World) {}

  /** Where animal `n` of `count` stands in when brought in: spread down the ground it roams. */
  private placeOf(pen: Pen, n: number, count: number) {
    const r = pen.roam, wide = r.x1 - r.x0 >= r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    const span = Math.max(1, (wide ? r.x1 - r.x0 : r.y1 - r.y0) - 4), step = Math.min(6, span / Math.max(1, count));
    const off = (n - (count - 1) / 2) * step, side = n % 2 ? 3 : -3;
    return { x: cx + (wide ? off : side), y: cy + (wide ? side : off), angle: n * 1.7, leash: Math.hypot(r.x1 - r.x0, r.y1 - r.y0) + 1 };
  }

  /** Makes pen `p` of grounds `k` hold `count` of `animal`: new slots for more, the extras taken
   *  away. `now`: bring the new ones in straight away (bought), not only while nobody's looking. */
  set(k: number, p: number, pen: Pen, animal: string, count: number, now: boolean): void {
    const pre = `zoo:${k}:${p}:`, at = (key: string) => Number(key.slice(pre.length));
    // The pen's animals now (a death leaves a gap, so they needn't run 0, 1, 2…): the wrong kind
    // out, then the extras, the last in first.
    const have = [...this.slots.keys()].filter((key) => key.startsWith(pre)).sort((a, b) => at(a) - at(b));
    for (const key of have) if (this.slots.get(key)!.animal !== animal) this.drop(key);
    const kept = have.filter((key) => this.slots.has(key));
    while (kept.length > count) this.drop(kept.pop()!);
    // More, in the lowest places free.
    for (let n = 0; kept.length < count; n++) {
      const key = pre + n;
      if (this.slots.has(key)) continue;
      this.slots.set(key, { key, ...this.placeOf(pen, n, count), animal, veh: 0, readyAt: 0, now });
      kept.push(key);
    }
    // Saved animals in no place now (sold while unloaded, or left from a save) are taken away.
    for (let n = 0; n < 200; n++) {
      const key = pre + n;
      if (!this.slots.has(key) && this.w.registry.atSlot(key)) this.drop(key);
    }
  }

  /** One of pen `p`'s live animals (grounds `k`), let go of: its place in the pen is gone, the animal
   *  isn't (it got out, game/zoo/zooEscape.ts). Undefined if none of them is in the world. */
  loose(k: number, p: number): Vehicle | undefined {
    const pre = `zoo:${k}:${p}:`;
    for (const s of this.slots.values()) {
      const v = s.key.startsWith(pre) && s.veh ? this.w.vehicles.get(s.veh) : undefined;
      if (!v || v.wrecked || v.seats.some((x) => x)) continue;
      this.w.registry.leaveSlot(v);
      this.slots.delete(s.key);
      return v;
    }
    return undefined;
  }

  /** Takes slot `key`'s animal away, live or saved. */
  private drop(key: string): void {
    const s = this.slots.get(key);
    const v = s?.veh ? this.w.vehicles.get(s.veh) : undefined;
    if (v && !v.seats.some((x) => x)) removeVehicle(this.w, v);
    else if (v) this.w.registry.leaveSlot(v);
    const saved = this.w.registry.atSlot(key);
    if (saved) removeVehicle(this.w, this.w.registry.show(saved));
    this.slots.delete(key);
  }

  /** Each second or so: animals in and out as players come and go. `died`: an owned zoo's animal
   *  has died in pen `p` of grounds `k` (its place is let go; the book takes it off). */
  update(owned: (k: number) => boolean, died: (k: number, p: number) => void): void {
    const w = this.w;
    for (const s of this.slots.values()) {
      const [, ks, ps] = s.key.split(':'), k = Number(ks), p = Number(ps);
      const near = w.nearestPlayerDist2(s.x, s.y);
      let v: Vehicle | undefined = s.veh ? w.vehicles.get(s.veh) : undefined;
      if (v?.wrecked) {
        // Dead: an owned zoo's loss (the body's left where it fell); otherwise one comes in later.
        w.registry.leaveSlot(v);
        s.veh = 0; v = undefined;
        if (owned(k)) { this.slots.delete(s.key); died(k, p); continue; }
        s.readyAt = w.time + REPLACE_S;
      }
      if (v && dist2(v.body.x, v.body.y, s.x, s.y) > s.leash ** 2) { w.registry.leaveSlot(v); s.veh = 0; s.readyAt = w.time + REPLACE_S; continue; }
      if (!v) s.veh = 0;
      if (v && near > GONE * GONE && !v.seats.some((x) => x)) { removeVehicle(w, v, true); s.veh = 0; continue; }
      if (s.veh) continue;
      const saved = w.registry.atSlot(s.key);
      if (saved && near < NEAR * NEAR) { const r = w.registry.show(saved); r.spot = -2; s.veh = r.id; s.now = false; continue; }
      if (near < NEAR * NEAR && (s.now || near > 60 * 60) && w.time >= s.readyAt) {
        let blocked = false;
        w.vehiclesNear(s.x, s.y, 3, () => { blocked = true; });
        if (blocked && !s.now) continue;
        const nv = spawnVehicle(w, vehicleIndex(s.animal), s.x, s.y, s.angle, -1, { slot: s.key });
        nv.spot = -2;
        s.veh = nv.id;
        s.now = false;
      }
    }
  }
}
