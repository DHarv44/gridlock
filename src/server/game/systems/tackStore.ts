// A feed & tack store's counter (verb `saddlery`, ServiceSpec.saddlery) and a ranch's tack room:
// buying tack (put straight on the horse you've brought, or into your tack room), fitting and
// taking off what you own, and the goods: feed, treats, a grooming kit. What's on a horse is the
// horse's; take it off one you've stolen and it's yours.
import { HORSE_GOODS, SERVICES, TACK } from '../../../shared/packs';
import type { TackSlot } from '../../../shared/packs/tackTypes';
import { type Fitted, howItRides, tackCode, tackName, tackSpec } from '../../../shared/tack';
import type { Place } from '../../../shared/world/cityTypes';
import type { Ped, Player, Vehicle } from '../entities';
import type { World } from '../world';
import { gameDay, tacked } from './tack';

/** How far from the counter's place (m) the horse you've brought can stand. */
const BROUGHT = 30;

/** The horse you've brought: the one you're riding, leading, or yours standing by. */
export function horseWithYou(w: World, pl: Player, p: Ped, place: Place): Vehicle | undefined {
  if (p.vehicle) {
    const v = w.vehicles.get(p.vehicle);
    return v && p.seat === 0 && tacked(v) ? v : undefined;
  }
  const near = (v: Vehicle) => [place, place.pad].some((s) => s && Math.hypot(v.body.x - s.x, v.body.y - s.y) < BROUGHT);
  for (const v of w.vehicles.values()) if (v.ledBy === pl.id && tacked(v) && near(v)) return v;
  const mine = pl.mount ? w.vehicles.get(pl.mount) : undefined;
  return mine && tacked(mine) && !mine.wrecked && !mine.seats[0] && near(mine) ? mine : undefined;
}

/** Where tack can be swapped: a feed & tack store, or a ranch's tack room. */
const swapsHere = (place: Place): boolean => !!SERVICES[place.spec].saddlery || SERVICES[place.spec].verb === 'ranch';

/** Puts `f` on the horse, what was in its slot into the tack room. */
function fit(pl: Player, v: Vehicle, f: Fitted): void {
  const slot = tackSpec(f.id)!.slot;
  const old = v.tack?.[slot];
  if (old) (pl.tackRoom ??= []).push(old);
  v.tack = { ...(v.tack ?? {}), [slot]: f };
}

type Pay = (n: number) => boolean;

/** Counter business: `kind` 'tack' (id "tackId:colour"), 'fit' (id: a tack room index), 'unfit'
 *  (id: a slot) or 'goods' (id: a HORSE_GOODS id). An error, or null. */
export function tackCounter(w: World, pl: Player, p: Ped, place: Place, kind: string, id: string, pay: Pay): string | null {
  const shop = SERVICES[place.spec].saddlery;
  const horse = horseWithYou(w, pl, p, place);
  switch (kind) {
    case 'tack': {
      const [tid, c] = id.split(':');
      const spec = tackSpec(tid);
      const colour = Number(c ?? 0);
      if (!spec || !shop?.tack.includes(tid)) return 'Not sold here.';
      if (!Number.isInteger(colour) || colour < 0 || colour >= Math.max(1, spec.colours?.length ?? 0)) return 'Not in that color.';
      if (!pay(spec.price)) return 'Not enough money.';
      const f = { id: tid, colour };
      if (horse) fit(pl, horse, f); else (pl.tackRoom ??= []).push(f);
      w.notify('money', `${tackName(f)} · -$${spec.price}${horse ? ', fitted' : ', in your tack room'}`, pl);
      return null;
    }
    case 'fit': {
      if (!swapsHere(place)) return 'Nowhere to fit it here.';
      if (!horse) return 'Bring your horse.';
      const k = Number(id), f = pl.tackRoom?.[k];
      if (!f || !tackSpec(f.id)) return 'You don\'t have that.';
      pl.tackRoom!.splice(k, 1);
      fit(pl, horse, f);
      w.notify('info', `${tackName(f)} on.`, pl);
      return null;
    }
    case 'unfit': {
      if (!swapsHere(place)) return 'Nowhere to put it here.';
      const slot = id as TackSlot;
      const f = horse?.tack?.[slot];
      if (!horse || !f) return 'Nothing on it there.';
      delete horse.tack![slot];
      (pl.tackRoom ??= []).push(f);
      w.notify('info', `${tackName(f)} off, into your tack room.`, pl);
      return null;
    }
    case 'goods': {
      const good = HORSE_GOODS.find((g) => g.id === id);
      if (!good || !shop?.goods.includes(id)) return 'Not sold here.';
      if (good.effect === 'groom') {
        if (pl.groomKit) return 'You have one.';
        if (!pay(good.price)) return 'Not enough money.';
        pl.groomKit = true;
      } else {
        if (!horse) return 'Bring your horse.';
        if (good.effect === 'feed' && horse.hp >= horse.spec.hp) return 'It\'s not hungry.';
        if (!pay(good.price)) return 'Not enough money.';
        if (good.effect === 'feed') horse.hp = Math.min(horse.spec.hp, horse.hp + horse.spec.hp * (good.amount ?? 1));
        else horse.calmUntil = w.time + gameDay();
      }
      w.notify('money', `${good.name} · -$${good.price}`, pl);
      return null;
    }
  }
  return 'Unknown purchase.';
}

/** For the snapshot's YouState: your mount's gallop pace, how sharply it turns, and whether a halter
 *  (or the mane) holds it to a canter (prediction), and the tack on the horse you've got with you
 *  (the store's menu), -1 for none. */
export function tackYou(w: World, pl: Player, p: Ped | undefined): { mp?: number; ms?: number; hk?: number; reined?: boolean } {
  if (!TACK.length || !p) return {};
  const v = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
  const ridden = v && p.seat === 0 && tacked(v) ? v : undefined;
  let horse = ridden;
  if (!horse && !p.vehicle) {
    for (const o of w.vehicles.values()) if (o.ledBy === pl.id) horse = o;
    const mine = pl.mount ? w.vehicles.get(pl.mount) : undefined;
    if (!horse && mine && tacked(mine) && !mine.seats[0] && Math.hypot(mine.body.x - p.body.x, mine.body.y - p.body.y) < BROUGHT) horse = mine;
  }
  const r = ridden ? howItRides(ridden.tack) : undefined;
  return { hk: horse ? tackCode(horse.tack) : -1, ...(r && r.speed !== 1 ? { mp: r.speed } : {}), ...(r && r.steer !== 1 ? { ms: r.steer } : {}),
    ...(r && r.reins !== 'gallop' ? { reined: true } : {}) };
}

/** A horse sold at a ranch comes with what's meant to come with it (a plain bridle). */
export function startingTack(v: Vehicle): void {
  if (!tacked(v) || v.tack) return;
  for (const t of TACK) if (t.withHorse) v.tack = { ...(v.tack ?? {}), [t.slot]: { id: t.id, colour: 0 } };
}
