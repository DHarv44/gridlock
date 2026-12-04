// Who comes to a zoo (docs/ZOO.md): the engine's rules, the same on the server (which counts them in
// and takes their money, server/game/zoo/zooBook.ts) and in the office (which shows what a ticket
// price would bring). Pure arithmetic.
import type { ZooSpec } from '../packs/zooTypes';

/** A pen's stock as the book has it. */
export interface PenStock { animal: string; count: number }

/** How long a visitor stays (game hours). */
export const STAY_HOURS = 2.5;

/** How many come in a day at a fair ticket price: the walk itself, and each kind of animal's draw,
 *  the first of a kind most, more of them less (√ of how many). Two pens of one kind count as one. */
export function appeal(spec: ZooSpec, pens: readonly PenStock[]): number {
  const counts = new Map<string, number>();
  for (const p of pens) if (p.count > 0) counts.set(p.animal, (counts.get(p.animal) ?? 0) + p.count);
  let n = spec.base;
  for (const [animal, count] of counts) n += (spec.species.find((s) => s.animal === animal)?.draw ?? 0) * Math.sqrt(count);
  return n;
}

/** What the ticket price does to that: a fair price lets them all come, dearer puts people off
 *  (steeply), cheaper brings a few more, never more than half as many again. */
export function priceFactor(ticket: number, fair: number): number {
  if (ticket <= 0) return 1.5;
  return Math.min(1.5, Math.pow(fair / ticket, 1.4));
}

/** The visitors a day at this ticket price. */
export const perDay = (spec: ZooSpec, pens: readonly PenStock[], ticket: number): number =>
  appeal(spec, pens) * priceFactor(ticket, spec.ticket.fair);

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
