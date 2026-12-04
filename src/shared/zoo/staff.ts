// A zoo's staff (docs/ZOO.md slice 3): the engine's rules for the pack's jobs (packs/zooTypes.ts
// ZooJob), run by the server's book (game/zoo/zooNight.ts) and previewed in the office
// (hud/zooStaffPanel.ts). Keepers' care is shared across every animal in the zoo: short of them,
// every pen fares worse (wellbeing.ts). Vets treat the sick at night. Wages are paid at midnight.
import type { ZooJob, ZooSpec } from '../packs/zooTypes';

/** How many are on for each job (job id → head count). */
export type ZooStaff = Record<string, number>;

/** The staff a zoo has when it's bought. */
export const startStaff = (spec: ZooSpec): ZooStaff => Object.fromEntries(spec.staff.map((j) => [j.id, j.start]));

const total = (spec: ZooSpec, staff: ZooStaff, does: ZooJob['does'], f: (j: ZooJob) => number) =>
  spec.staff.reduce((n, j) => n + (j.does === does ? (staff[j.id] ?? 0) * f(j) : 0), 0);

/** How many animals the keepers can look after. */
export const careFor = (spec: ZooSpec, staff: ZooStaff): number => total(spec, staff, 'care', (j) => j.per);

/** How well the animals are looked after (0..1): 1 with keepers enough for them all. */
export function care(spec: ZooSpec, staff: ZooStaff, animals: number): number {
  if (animals <= 0) return 1;
  return Math.min(1, careFor(spec, staff) / animals);
}

/** What short-handed keeping does to a pen's animals: a zoo with none left barely keeps them alive. */
export const careHit = (c: number): number => (c >= 1 ? 1 : 0.4 + 0.6 * c);

/** How many sick animals the vets can treat in a night. */
export const curesFor = (spec: ZooSpec, staff: ZooStaff): number => total(spec, staff, 'cure', (j) => j.per);

/** How many guards are on. */
export const guardsOn = (spec: ZooSpec, staff: ZooStaff): number => total(spec, staff, 'guard', () => 1);

/** A day's wages. */
export const wageBill = (spec: ZooSpec, staff: ZooStaff): number => spec.staff.reduce((n, j) => n + (staff[j.id] ?? 0) * j.wage, 0);

/** The chance (a night) that a healthy animal falls sick: the less well, the likelier. */
export const sickChance = (well: number): number => 0.02 + 0.22 * Math.max(0, 1 - well);

/** The chance (a night) that a sick animal nobody treats dies. */
export const SICK_DIES = 0.3;

/** How well a pen's animals must fare to stay put: below this, they may get out. */
export const RESTLESS = 0.6;

/** The chance (an hour) that one of a pen's animals gets out: none while they fare well enough, more
 *  the worse they fare, each guard on halving it again. */
export const escapeChance = (well: number, guards: number): number =>
  well >= RESTLESS ? 0 : (0.3 * (RESTLESS - well)) / RESTLESS / (1 + guards);
