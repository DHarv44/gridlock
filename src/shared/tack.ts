// A horse's fitted tack (packs TACK), the verbs both ends share: how it rides (top speed, wind,
// how readily it throws you, how fast it'll go at all) and the code a snapshot carries so the
// client draws it. Pure; the server's fitting and selling is systems/tack.ts.
import { BARE_RIDES, TACK } from './packs';
import type { TackRide, TackSlot, TackSpec } from './packs/tackTypes';

/** One piece on a horse or in a tack room: a TACK id and the index of its color. */
export interface Fitted { id: string; colour: number }
export type HorseTack = Partial<Record<TackSlot, Fitted>>;

export const tackSpec = (id: string): TackSpec | undefined => TACK.find((t) => t.id === id);

/** What an owned horse wore before tack was gear (the pack's `wornBefore` pieces, first color), so
 *  it rides as it did; undefined where the pack has none. */
export function wornBefore(): HorseTack | undefined {
  const out: HorseTack = {};
  for (const t of TACK) if (t.wornBefore && !out[t.slot]) out[t.slot] = { id: t.id, colour: 0 };
  return Object.keys(out).length ? out : undefined;
}

/** How it rides with what it has on. `reins`: how fast you can ride it; `steer`: how sharply it
 *  answers a turn; `mane`: nothing on its head, so you ride it by the mane. */
export interface HowItRides extends TackRide { steer: number; reins: 'canter' | 'gallop'; lame: number; mane: boolean }

export function howItRides(tack: HorseTack | undefined): HowItRides {
  const seat = (tack?.saddle && tackSpec(tack.saddle.id)?.ride) || BARE_RIDES.bareback;
  const head = tack?.head && tackSpec(tack.head.id)?.rein;
  const shoes = tack?.shoes && tackSpec(tack.shoes.id)?.lame;
  // Nothing on its head: by the mane, on top of the saddle (or bareback).
  const m = head ? undefined : BARE_RIDES.mane;
  return {
    speed: seat.speed * (m?.speed ?? 1), wind: seat.wind * (m?.wind ?? 1), buck: seat.buck * (m?.buck ?? 1),
    steer: (seat.steer ?? 1) * (m?.steer ?? 1), reins: head ?? m!.rein, lame: shoes ?? 1, mane: !head,
  };
}

const SLOTS = ['saddle', 'head', 'pad'] as const;

/** The code a snapshot sends: 9 bits a slot (TACK index + 1, color), then a bit for shoes. */
export function tackCode(tack: HorseTack | undefined): number {
  if (!tack) return 0;
  let code = 0;
  SLOTS.forEach((slot, k) => {
    const f = tack[slot];
    const i = f ? TACK.findIndex((t) => t.id === f.id) : -1;
    if (i >= 0) code |= (((i + 1) & 31) | ((f!.colour & 15) << 5)) << (9 * k);
  });
  if (tack.shoes) code |= SHOD;
  return code;
}

/** What a code shows: per slot the TACK entry, its color's index and hex. */
export function tackShown(code: number): { slot: TackSlot; spec: TackSpec; colour: number; hex: string }[] {
  const out: { slot: TackSlot; spec: TackSpec; colour: number; hex: string }[] = [];
  SLOTS.forEach((slot, k) => {
    const bits = (code >>> (9 * k)) & 511;
    const spec = TACK[(bits & 31) - 1];
    if (!spec) return;
    const colours = spec.colours ?? [];
    const colour = (bits >> 5) % Math.max(1, colours.length);
    out.push({ slot, spec, colour, hex: colours[colour]?.hex ?? '#6b4a2a' });
  });
  return out;
}

/** The code's shoes bit. */
export const SHOD = 1 << 27;

/** A piece's name with its color ("Western saddle, oxblood"). */
export function tackName(f: Fitted): string {
  const spec = tackSpec(f.id);
  if (!spec) return f.id;
  const colour = spec.colours?.[f.colour]?.name;
  return colour ? `${spec.name}, ${colour.toLowerCase()}` : spec.name;
}
