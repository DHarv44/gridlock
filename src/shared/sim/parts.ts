// A wheeled vehicle's mechanical parts, each from 0 (gone) to 1 (as new), besides its engine (its
// health, Vehicle.hp: what smokes, burns and blows). Hits wear them (server combat/parts.ts), they
// change how it drives (sim/physics.ts stepVehicle), a mechanic fixes them (systems/mechanic.ts),
// duct tape and a toolkit patch them up so far. The same on the server and in the driver's
// prediction, so the driver is sent theirs (YouState.vparts).

export interface Parts {
  /** Damaged, it leaks: the engine heats up as you drive, then overheats (systems/overheat.ts). */
  radiator: number;
  brakes: number;
  /** Bent, the car pulls to one side. */
  steering: number;
  /** Front-left, front-right, rear-left, rear-right (left is the car's own left). 0 is flat; both
   *  rears flat, it runs on its rims. */
  tyres: [number, number, number, number];
}

/** What a mechanic can fix, by name: the engine and each part (the tires all together). */
export const PART_NAMES = ['engine', 'radiator', 'brakes', 'steering', 'tyres'] as const;
export type PartName = (typeof PART_NAMES)[number];

export const freshParts = (): Parts => ({ radiator: 1, brakes: 1, steering: 1, tyres: [1, 1, 1, 1] });

/** For the wire and saves: [radiator, brakes, steering, fl, fr, rl, rr] in hundredths. */
export const packParts = (p: Parts): number[] =>
  [p.radiator, p.brakes, p.steering, ...p.tyres].map((n) => Math.round(Math.max(0, Math.min(1, n)) * 100));

/** Back from packParts (anything missing or odd reads as new). */
export function unpackParts(a: unknown): Parts {
  const n = (i: number) => { const v = Array.isArray(a) ? Number(a[i]) : NaN; return Number.isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : 1; };
  return { radiator: n(0), brakes: n(1), steering: n(2), tyres: [n(3), n(4), n(5), n(6)] };
}

/** Nothing wrong with any of them. */
export const allFresh = (p: Parts): boolean => p.radiator >= 1 && p.brakes >= 1 && p.steering >= 1 && p.tyres.every((t) => t >= 1);

/** Both rear tires flat: on its rims. */
export const onRims = (p: Parts): boolean => p.tyres[2] <= 0 && p.tyres[3] <= 0;

/** How sound the tires are taken together (0..1): the mechanic's tire condition. */
export const tyreCondition = (p: Parts): number => p.tyres.reduce((a, t) => a + t, 0) / 4;
