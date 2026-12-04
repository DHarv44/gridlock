// Who comes to a zoo (docs/ZOO.md): the engine's rules, the same on the server (which counts them in
// and takes their money, server/game/zoo/zooBook.ts) and in the office (which shows what a ticket
// price would bring). Pure arithmetic.
import type { ZooSpec } from '../packs/zooTypes';
import { standDraw } from './stands';

/** A pen's stock as the book has it; `well`: how its animals are (zoo/wellbeing.ts; 1 if not said). */
export interface PenStock { animal: string; count: number; well?: number }

/** How long a visitor stays (game hours). */
export const STAY_HOURS = 2.5;

/** How many come in a day at a fair ticket price: the walk itself, and each kind of animal's draw,
 *  the first of a kind most, more of them less (√ of how many). Two pens of one kind count as one.
 *  Animals that aren't well draw less: a sorry one barely a third as many. */
export function appeal(spec: ZooSpec, pens: readonly PenStock[]): number {
  const counts = new Map<string, { n: number; well: number }>();
  for (const p of pens) {
    if (p.count <= 0) continue;
    const c = counts.get(p.animal) ?? { n: 0, well: 0 };
    c.well = (c.well * c.n + (p.well ?? 1) * p.count) / (c.n + p.count);
    c.n += p.count;
    counts.set(p.animal, c);
  }
  let n = spec.base;
  for (const [animal, c] of counts) n += (spec.species.find((s) => s.animal === animal)?.draw ?? 0) * Math.sqrt(c.n) * (0.35 + 0.65 * c.well);
  return n;
}

/** What the ticket price does to that: a fair price lets them all come, dearer puts people off
 *  (steeply), cheaper brings a few more, never more than half as many again. */
export function priceFactor(ticket: number, fair: number): number {
  if (ticket <= 0) return 1.5;
  return Math.min(1.5, Math.pow(fair / ticket, 1.4));
}

/** The visitors a day at this ticket price, with these stands up (zoo/stands.ts: the first of each
 *  kind makes it a better day out). */
export const perDay = (spec: ZooSpec, pens: readonly PenStock[], ticket: number, stands: readonly (string | null)[] = []): number =>
  (appeal(spec, pens) + standDraw(spec, stands)) * priceFactor(ticket, spec.ticket.fair);

/** Whether the gates are open at this hour of the day. */
export const isOpen = (spec: ZooSpec, hour: number): boolean => hour >= spec.hours[0] && hour < spec.hours[1];

/** The share of the day's visitors who come in during this hour: none outside the hours, most round
 *  the middle of the day. */
export function hourShare(spec: ZooSpec, hour: number): number {
  if (!isOpen(spec, hour)) return 0;
  const [a, b] = spec.hours, n = b - a;
  const w = (h: number) => Math.sin((Math.PI * (h - a + 0.5)) / n);
  let sum = 0;
  for (let h = a; h < b; h++) sum += w(h);
  return w(hour) / sum;
}

/** What a day's feed costs. */
export function feedBill(spec: ZooSpec, pens: readonly PenStock[]): number {
  let n = 0;
  for (const p of pens) n += (spec.species.find((s) => s.animal === p.animal)?.feed ?? 0) * p.count;
  return n;
}
