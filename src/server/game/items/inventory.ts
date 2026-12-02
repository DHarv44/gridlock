// The bag (packs ITEMS): what players carry besides guns and cash. Items are bought over counters,
// picked up off the street, taken off bodies, out of parked cars' trunks, tills, safes and vaults;
// used, dropped, handed over or sold to other players, stashed at your property, fenced. A death
// leaves everything on the body; a bust loses the contraband. Each player is sent their bag
// whenever it or what's around them (a stash, a trunk, someone to trade with) changes.
import { ITEMS, RULES, vehicleIndex } from '../../../shared/packs';
import { type BagView, type BuyKind, type C2S, Mode, PK, type S2C } from '../../../shared/protocol';
import type { Ped, Pickup, Player } from '../entities';
import type { World } from '../world';
import { put, putStack, roomFor, rowsOf, take, weightOf } from './bag';
import { openTrunk, trunkAt, useItem } from './itemUse';
import { drop, roll } from './loot';
import { buyItem, fenceItem } from './shop';
import { Stashes } from './stashes';
import { nearPlayers, Trades } from './trade';

type ItemMsg = Extract<C2S, { t: 'item' }>;

/** Street finds are rare: at most RULES.streetItems near a player, a new one no sooner than every
 *  STREET_EVERY seconds, gone after STREET_LIFE (so driving about doesn't leave a trail of them). */
const LOOK_EVERY = 0.5, STREET_EVERY = 30, STREET_LIFE = 120;

export class Inventory {
  readonly stashes: Stashes;
  readonly trades: Trades;
  /** A bag changed: the room saves the character. */
  onChange: (pl: Player) => void = () => {};
  /** The last view each player was sent (JSON), so it's resent only when it changes. */
  private sent = new Map<number, string>();
  private nextLook = 0;
  private nextStreet = 0;
  private fullT = new Map<number, number>();

  constructor(private w: World, saved?: ConstructorParameters<typeof Stashes>[1]) {
    this.stashes = new Stashes(w, saved);
    this.trades = new Trades(w, (pl) => this.changed(pl));
    w.onBody = (v, x, y, dropped) => this.body(v, x, y, dropped);
    w.onBusted = (pl) => this.busted(pl);
    w.onLoot = (source, x, y) => { drop(w, x, y, roll(w.rng, source)); };
  }

  private changed(pl: Player): void {
    this.sent.delete(pl.id);
    this.onChange(pl);
  }

  private ped(pl: Player): Ped | undefined {
    const p = this.w.peds.get(pl.pid);
    return p && !p.dead && pl.mode < Mode.Dead ? p : undefined;
  }

  handle(pl: Player, m: ItemMsg): void {
    const w = this.w, p = this.ped(pl);
    if (!p) return;
    const slot = Math.floor(Number(m.slot)), n = Math.max(1, Math.floor(Number(m.n) || 1));
    let said: string | null = null;
    switch (m.op) {
      case 'use': said = useItem(w, pl, p, slot); break;
      case 'drop': {
        const s = take(pl.bag, slot, n);
        if (s) drop(w, p.body.x, p.body.y, [s]);
        break;
      }
      case 'give': said = this.trades.give(pl, slot, n, Number(m.to)); break;
      case 'offer': said = this.trades.offer(pl, slot, n, Number(m.to), Math.floor(Number(m.price))); break;
      case 'accept': case 'decline': said = this.trades.answer(pl, m.op === 'accept'); break;
      case 'stash': case 'unstash': said = this.stash(pl, p, m.op === 'stash', slot, n); break;
      case 'trunk': {
        const v = trunkAt(w, pl, p);
        said = v && v.id === Number(m.vid) ? openTrunk(w, pl, p, v) : 'Not at its trunk.';
        break;
      }
    }
    if (said) w.notify('info', said, pl);
    this.changed(pl);
  }

  /** Into the stash of yours you're at, or back out. */
  private stash(pl: Player, p: Ped, into: boolean, slot: number, n: number): string | null {
    const spot = this.stashes.at(pl, p);
    if (!spot) return 'Not at a place of yours.';
    const box = this.stashes.get(spot.key);
    const [from, to, cap] = into ? [pl.bag, box, RULES.stashCapacity] : [box, pl.bag, RULES.bagCapacity];
    const s = from[slot];
    if (!s) return null;
    const k = Math.min(n, s.n, roomFor(to, s.i, cap));
    if (k < 1) return into ? 'The stash is full.' : 'No room in your bag.';
    const moved = take(from, slot, k)!;
    putStack(to, moved, cap);
    return null;
  }

  /** `item` / `goods` / `fence` over a counter (the 'buy' message). Error or null. */
  buy(pl: Player, kind: BuyKind, id: string, place: number): string | null {
    const err = kind === 'fence' ? fenceItem(this.w, pl, Math.floor(Number(id)), place) : buyItem(this.w, pl, id, kind === 'goods', place);
    if (!err) this.changed(pl);
    return err;
  }

  /** What `pl`'s phone shows. */
  view(pl: Player): BagView {
    const w = this.w, p = this.ped(pl);
    const carOf = (vin: string) => { const r = w.registry.find(vin); return r ? vehicleIndex(r.model) : undefined; };
    const spot = p ? this.stashes.at(pl, p) : null;
    const box = spot ? this.stashes.get(spot.key) : null;
    const trunk = p ? trunkAt(w, pl, p) : null;
    return {
      items: rowsOf(pl.bag, carOf), kg: round(weightOf(pl.bag)), cap: RULES.bagCapacity,
      stash: spot && box ? { name: spot.name, items: rowsOf(box, carOf), kg: round(weightOf(box)), cap: RULES.stashCapacity } : null,
      trunk: trunk ? { vid: trunk.id, name: trunk.spec.name } : null,
      near: nearPlayers(w, pl).map((o) => [o.id, o.name]),
      offer: this.trades.offerTo(pl),
      grave: this.grave(pl),
    };
  }

  /** Where the latest of `pl`'s things that fell off them when they died lies, if any's left. */
  private grave(pl: Player): [number, number] | null {
    let last: Pickup | undefined;
    for (const pk of this.w.pickups.values()) if (pk.grave === pl.ownerKey && (!last || pk.id > last.id)) last = pk;
    return last ? [Math.round(last.x * 10) / 10, Math.round(last.y * 10) / 10] : null;
  }

  /** Sends the view if it changed since last time (`force`: anyway). */
  send(pl: Player, force = false): void {
    const json = JSON.stringify({ t: 'bag', ...this.view(pl) } satisfies S2C);
    if (!force && this.sent.get(pl.id) === json) return;
    this.sent.set(pl.id, json);
    pl.sendRaw(json);
  }

  forget(pl: Player): void { this.sent.delete(pl.id); this.fullT.delete(pl.id); }

  update(): void {
    const w = this.w;
    this.pickups();
    this.trades.update();
    if (w.time >= this.nextLook) {
      this.nextLook = w.time + LOOK_EVERY;
      for (const pl of w.players.values()) this.send(pl);
    }
    if (w.time >= this.nextStreet) { this.nextStreet = w.time + STREET_EVERY; this.street(); }
  }

  /** Walking over an item puts it in your bag, as much as fits. */
  private pickups(): void {
    const w = this.w;
    for (const pl of w.players.values()) {
      const p = this.ped(pl);
      if (!p || p.vehicle) continue;
      for (const pk of w.pickups.values()) {
        if (pk.type !== PK.item || Math.abs(pk.x - p.body.x) > 1.4 || Math.abs(pk.y - p.body.y) > 1.4) continue;
        const got = put(pl.bag, pk.weapon, pk.value, RULES.bagCapacity, pk.vin);
        if (!got) {
          if (w.time >= (this.fullT.get(pl.id) ?? 0)) { this.fullT.set(pl.id, w.time + 6); w.notify('warn', 'Your bag\'s full.', pl); }
          continue;
        }
        w.notify('info', `Picked up ${ITEMS[pk.weapon].name}${got > 1 ? ' ×' + got : ''}`, pl);
        pk.value -= got;
        if (pk.value <= 0) w.pickups.delete(pk.id);
        this.changed(pl);
      }
    }
  }

  /** A few things lying about near each player: on the pavement somewhere down the street. */
  private street(): void {
    const w = this.w;
    if (!ITEMS.some((it) => it.found?.street)) return;
    for (const pl of w.players.values()) {
      const p = this.ped(pl);
      if (!p) continue;
      const at = w.pedPos(p);
      let near = 0;
      for (const pk of w.pickups.values()) if (pk.street && Math.hypot(pk.x - at.x, pk.y - at.y) < 140) near++;
      if (near >= RULES.streetItems) continue;
      const a = w.rng.next() * Math.PI * 2, d = 35 + w.rng.next() * 75;
      const { seg, t } = w.map.nearestSegment(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d);
      const off = (seg.width / 2 + 1.6) * (w.rng.next() < 0.5 ? -1 : 1);
      const spot = seg.axis === 'h' ? { x: seg.x0 + t, y: seg.y0 + off } : { x: seg.x0 + off, y: seg.y0 + t };
      if (seg.bridge || w.map.isWater(spot.x, spot.y) || w.statics.resolveCircle({ ...spot }, 0.4)) continue;
      for (const id of drop(w, spot.x, spot.y, roll(w.rng, 'street'), STREET_LIFE)) w.pickups.get(id)!.street = true;
    }
  }

  /** What falls out of someone who dies: a player's whole bag; a stranger's pockets (and, if they
   *  drive, sometimes their car's key). */
  private body(v: Ped, x: number, y: number, dropped: number[]): void {
    const w = this.w, pl = v.player;
    if (pl) {
      // What they'd bought stays with them; what they'd picked up is left (with the cash and found
      // guns), lying there longer, marked on their map.
      const left = pl.bag.filter((s) => !s.bought);
      const ids = [...dropped, ...drop(w, x, y, left, RULES.graveLife)];
      for (const id of ids) { const pk = w.pickups.get(id); if (pk) Object.assign(pk, { grave: pl.ownerKey, life: RULES.graveLife }); }
      pl.bag = pl.bag.filter((s) => s.bought);
      this.changed(pl);
      return;
    }
    const finds = roll(w.rng, 'body');
    const key = ITEMS.findIndex((it) => it.key);
    const car = key >= 0 && v.resident ? [...w.registry.owned('house:' + v.resident.household) ?? []][0] : undefined;
    if (car && w.rng.next() < RULES.carKeyChance) finds.push({ i: key, n: 1, vin: car.vin });
    if (finds.length) drop(w, x, y, finds);
  }

  /** Busted: the police keep what you shouldn't have had. */
  private busted(pl: Player): void {
    const taken = pl.bag.filter((s) => ITEMS[s.i].contraband);
    if (!taken.length) return;
    pl.bag = pl.bag.filter((s) => !ITEMS[s.i].contraband);
    this.w.notify('warn', `Confiscated: ${[...new Set(taken.map((s) => ITEMS[s.i].name))].join(', ')}.`, pl);
    this.changed(pl);
  }
}

const round = (kg: number) => Math.round(kg * 10) / 10;
