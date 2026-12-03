// What a mission objective asks of you where it is, so the marker can say so: the shape painted on
// the ground there and the icon on the badge that points you to it (client render/objectivePad.ts,
// hud/objectiveBadge.ts). One objective at a time: the place you're going, not every step on the way.
export const MarkKind = {
  /** Just get there. */
  Go: 0,
  /** Leave what you're carrying here (a doorstep, a counter, a drop point). */
  Drop: 1,
  /** Pick something up here. */
  Pickup: 2,
  /** Park the vehicle here (with `bay`: in that bay). */
  Park: 3,
  /** Get in (or take) this vehicle. */
  Vehicle: 4,
  /** Kill or wreck it. */
  Target: 5,
  /** Somebody to see. */
  Person: 6,
  /** Keep up with it. */
  Follow: 7,
  /** Somewhere about here (a turf, a stretch of street). */
  Area: 8,
  /** Where a story mission starts. */
  Start: 9,
} as const;
export type MarkKind = (typeof MarkKind)[keyof typeof MarkKind];

/** An objective point and what it is. `bay`: the spot's footprint, [width, depth, angle] (rad, the
 *  way a vehicle parked in it faces). `hint`: where to do what comes first, without it becoming the
 *  objective (the van's cargo doors, when there's a box to fetch before the doorstep). */
export interface MarkPoint {
  x: number;
  y: number;
  kind?: MarkKind;
  bay?: [number, number, number];
  hint?: { x: number; y: number };
}
