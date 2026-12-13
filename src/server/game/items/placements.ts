// What players have put down in their rooms (docs/GROW.md, Placement; the rules in shared/placing.ts):
// a thing from your bag goes down in a room of yours, a property's or a bought home's, and stays
// there, saved with the room, solid where it's solid, till you pick it back up. Bought things are
// yours for good (docs/INVENTORY.md): picked up, a bought thing is still bought.
import type { Batch } from '../../../shared/grow';
import { ITEMS, itemIndex } from '../../../shared/packs';
import { fits, type Placed, placeSpec, REACH, solidBoxes } from '../../../shared/placing';
import { type C2S, type S2C } from '../../../shared/protocol';
import { roomAt } from '../ai/doors';
import type { Ped, Player } from '../entities';
import type { HousingMarket } from '../housing';
import type { World } from '../world';
import { carried, emptyGrids, find, isGun, newU, stowItem, type Thing, takeOff } from './gear';

type PlaceMsg = Extract<C2S, { t: 'place' }>;
/** A thing put down: whose (owner key), and whether it was bought. */
export type Kept = Placed & { crop?: Batch; owner: string; bought: boolean };
/** Saved: [item id, room, x, y, quarter turns, owner key, bought 1/0, what it stands on (its place in
 *  this list) or -1, optional in-progress batch]. */
export type SavedThing = [string, number, number, number, number, string, number, number, Batch?];

export class Placements {
  private list: Kept[] = [];
  private nextId = 1;
  get placed(): readonly Kept[] { return this.list; }
  onVacate: (owner: string, k: number) => void = () => {};
  /** Homes on the housing market (rooms in bought homes are yours too). */
  housing?: HousingMarket;
  /** Something was put down or picked up: the room saves, the player's bag and save update. */
  onChange: (pl: Player) => void = () => {};

  constructor(private w: World, saved?: SavedThing[]) {
    const ids: number[] = [];
    for (const [id, k, x, y, r, owner, bought, on, crop] of saved ?? []) {
      const i = itemIndex(id);
      ids.push(this.nextId);
      if (!placeSpec(i) || !w.city.interiors[k]) { this.nextId++; continue; }
      this.list.push({ id: this.nextId++, i, k, x, y, r, owner, bought: !!bought, ...(crop ? { crop: { ...crop } } : {}), ...(on >= 0 ? { on: ids[on] } : {}) });
    }
    this.list = this.list.filter((p) => p.on === undefined || this.list.some((q) => q.id === p.on));
    this.solid();
  }

  save(): SavedThing[] {
    const at = new Map(this.list.map((p, n) => [p.id, n]));
    return this.list.map((p) => [ITEMS[p.i].id, p.k, p.x, p.y, p.r, p.owner, p.bought ? 1 : 0, p.on === undefined ? -1 : at.get(p.on) ?? -1, ...(p.crop ? [{ ...p.crop }] as const : [])] as SavedThing);
  }

  /** The rooms `pl` can put things down in (city.interiors indexes): their properties' rooms and
   *  the ground floors of the homes they've bought (not let out) or rent. */
  rooms(pl: Player): number[] {
    const lots = new Set((this.housing?.homesOf(pl.ownerKey) ?? []).map((h) => h.lot));
    const out: number[] = [];
    this.w.city.interiors.forEach((i, k) => {
      if ((i.property && pl.owned.includes(i.place.id)) || (i.generic && lots.has(i.place.lot))) out.push(k);
    });
    return out;
  }

  /** How many things are put down on a lot (its rooms): what's been done to the place (Sellestimate). */
  countOn(lot: number): number {
    let n = 0;
    for (const p of this.list) if (this.w.city.interiors[p.k]?.place.lot === lot) n++;
    return n;
  }

  /** The lots `owner` has put things down on. */
  lotsOf(owner: string): number[] {
    return [...new Set(this.list.filter((p) => p.owner === owner).map((p) => this.w.city.interiors[p.k]?.place.lot ?? -1))].filter((l) => l >= 0);
  }

  /** Picks up everything `owner` put down on a lot's rooms (and whatever stands on those), each thing
   *  for whoever put it down: they've moved out (game/movingOut.ts). */
  clearOn(owner: string, lot: number): { owner: string; t: Thing }[] {
    const gone = new Set(this.list.filter((p) => p.owner === owner && this.w.city.interiors[p.k]?.place.lot === lot).map((p) => p.id));
    for (let more = gone.size > 0; more;) {
      more = false;
      for (const p of this.list) if (p.on !== undefined && gone.has(p.on) && !gone.has(p.id)) { gone.add(p.id); more = true; }
    }
    // Staff can still be on payroll after the last piece of equipment was picked up.
    this.w.city.interiors.forEach((room, k) => {
      if (room.place.lot === lot) this.onVacate(owner, k);
    });
    if (!gone.size) return [];
    const out = this.list.filter((p) => gone.has(p.id)).map((p) => {
      const grids = emptyGrids(p.i);
      return { owner: p.owner, t: { u: newU(), i: p.i, n: 1, ...(p.bought ? { bought: true as const } : {}), ...(grids ? { grids } : {}) } };
    });
    this.list = this.list.filter((p) => !gone.has(p.id));
    this.solid();
    this.sendAll();
    return out;
  }

  /** The player's ped, on foot and alive, and the room they're standing in. */
  private here(pl: Player): { p: Ped; k: number } | string {
    const p = this.w.peds.get(pl.pid);
    if (!p || p.dead || p.vehicle) return 'Not now.';
    const room = roomAt(this.w, p.body.x, p.body.y);
    return { p, k: room ? this.w.city.interiors.indexOf(room) : -1 };
  }

  handle(pl: Player, m: PlaceMsg): string | null {
    const at = this.here(pl);
    if (typeof at === 'string') return at;
    const err = m.op === 'put' ? this.put(pl, at, m) : this.take(pl, at.p, Math.floor(Number(m.id)));
    if (!err) { this.solid(); this.sendAll(); this.onChange(pl); }
    return err;
  }

  private put(pl: Player, { p, k }: { p: Ped; k: number }, m: Extract<PlaceMsg, { op: 'put' }>): string | null {
    const u = Math.floor(Number(m.u)), r = ((Math.floor(Number(m.r)) % 4) + 4) % 4, x = Number(m.x), y = Number(m.y);
    if (k < 0 || Number(m.k) !== k || !this.rooms(pl).includes(k)) return 'You can only put things down in a room of yours.';
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x - p.body.x, y - p.body.y) > REACH + 0.5) return 'Too far away.';
    const f = find(pl.gear, u);
    if (!f || isGun(f.t) || !placeSpec(f.t.i)) return 'That doesn\'t go down anywhere.';
    const i = f.t.i, fit = fits(this.w.city, k, i, r, x, y, this.list);
    if (!fit.ok) return fit.why;
    const t = takeOff(pl.gear, u, 1);
    if (!t || isGun(t)) return 'Not now.';
    this.list.push({ id: this.nextId++, i, k, x: fit.x, y: fit.y, r, owner: pl.ownerKey, bought: !!t.bought, ...(fit.on !== undefined ? { on: fit.on } : {}) });
    return null;
  }

  private take(pl: Player, p: Ped, id: number): string | null {
    const t = this.list.find((q) => q.id === id);
    if (!t) return 'It\'s gone.';
    if (t.owner !== pl.ownerKey) return 'That isn\'t yours.';
    if (Math.hypot(t.x - p.body.x, t.y - p.body.y) > REACH + 0.5) return 'Too far away.';
    if (t.crop) return 'Finish or clear this batch in Grow first.';
    const top = this.list.find((q) => q.on === t.id);
    if (top) return `Take the ${ITEMS[top.i].name.toLowerCase()} off it first.`;
    if (!stowItem(carried(pl.gear), t.i, 1, { bought: t.bought, gear: pl.gear })) return 'No room in your bag.';
    this.list = this.list.filter((q) => q !== t);
    return null;
  }

  /** The solid things, as collision (people walk round them, bullets stop at them). */
  private solid(): void { this.w.statics.placed.set(solidBoxes(this.list)); }

  private view(pl: Player): Placed[] {
    return this.list.map(({ owner, bought: _, crop: _crop, ...p }) => (owner === pl.ownerKey ? { ...p, mine: true } : p));
  }

  sendTo(pl: Player): void { pl.send({ t: 'placed', list: this.view(pl) } satisfies S2C); }

  sendAll(): void { for (const pl of this.w.players.values()) this.sendTo(pl); }
}
