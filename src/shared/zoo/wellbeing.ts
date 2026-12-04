// How a zoo's animals fare in their pen (docs/ZOO.md slice 2): the engine's rule, run by the server's
// book (game/zoo/zooBook.ts) and shown in the office with its reasons (hud/zooAnimals.ts). A pen
// that suits its animals keeps them well, and well animals draw the crowds (attendance.ts).
import type { ZooSpec, ZooSpecies } from '../packs/zooTypes';
import type { PenStock } from './attendance';
import { careHit, RESTLESS } from './staff';

/** A pen as the book keeps it: its stock and its habitat (the ground's id, a pool, a shelter, a glass
 *  front), its floor area (m²), how well its animals are (0..1), and how many of them are sick. */
export interface ZooPen extends PenStock { ground: string; pool: boolean; shelter: boolean; glass: boolean; area: number; well: number; sick: number }

export const speciesOf = (spec: ZooSpec, animal: string): ZooSpecies | undefined => spec.species.find((s) => s.animal === animal);

/** What an animal sold back fetches: this share of its price. */
export const RESALE_SHARE = 0.5;

/** How crowded a pen can get before nobody will put more in: twice the room they want. */
export const MOST_CROWDED = 2;

/** How well a pen's animals are (1 an empty pen), and what's wrong with it, worst first. `care`: how
 *  well the zoo's keepers can look after its animals (zoo/staff.ts; 1 with enough of them). */
export function wellbeing(spec: ZooSpec, pen: Omit<ZooPen, 'well'>, care = 1): { well: number; notes: string[] } {
  const sp = speciesOf(spec, pen.animal);
  if (!sp || pen.count <= 0) return { well: 1, notes: [] };
  const w = sp.wants, notes: [number, string][] = [];
  let well = 1;
  const hit = (k: number, note: string) => { well *= k; notes.push([k, note]); };
  const gi = w.grounds.indexOf(pen.ground), best = spec.grounds.find((g) => g.id === w.grounds[0])?.name ?? w.grounds[0];
  if (gi < 0) hit(0.55, `Wrong ground: likes ${best.toLowerCase()}`);
  else if (gi > 0) hit(0.88, `Would rather have ${best.toLowerCase()}`);
  if (w.pool && !pen.pool) hit(0.7, 'Wants a pool');
  if (w.shelter && !pen.shelter) hit(0.78, 'Wants a shelter');
  const crowd = (pen.count * w.room) / Math.max(1, pen.area);
  if (crowd > 1) hit(Math.max(0.3, 1 / Math.pow(crowd, 0.8)), 'Too crowded');
  if (pen.count < w.herd[0]) hit(0.75, `Lonely: likes ${w.herd[0]} to ${w.herd[1]} together`);
  else if (pen.count > w.herd[1]) hit(0.88, `Too many together: likes ${w.herd[0]} to ${w.herd[1]}`);
  if (care < 1) hit(careHit(care), 'Not enough keepers');
  if (pen.sick > 0) hit(1 - (0.5 * Math.min(pen.sick, pen.count)) / pen.count, `${pen.sick} sick`);
  if (well < RESTLESS) notes.push([0, 'Restless: they may get out']);
  return { well, notes: notes.sort((a, b) => a[0] - b[0]).map(([, n]) => n) };
}

/** The most of a kind a pen will take. */
export const mostIn = (sp: ZooSpecies, area: number): number => Math.max(1, Math.floor((area * MOST_CROWDED) / sp.wants.room));
