// What a generated room's layout works in (world/interiors.ts builds one per room): the room's
// local frame, `a` across the frontage from the left and `d` in from the front wall, and how to put
// walls, furniture and spots in it. Layouts live one per file (shopLayout.ts, dinerLayout.ts...).
import type { FloorUse, PropKind, Spot } from './interiors';

/** A side of a piece, in the local frame: its low or high `a` edge, its front (`d0`) or back (`d1`). */
export type Side = 'a0' | 'a1' | 'd0' | 'd1';

export interface LayoutCtx {
  /** Inside faces: across the frontage (a) and from the front wall in (d); the wall thickness and
   *  the building's full depth. */
  ia0: number; ia1: number; iD: number; T: number; Dr: number;
  /** Where the back room's partition stands (iD when there's none). */
  back: number;
  property: boolean;
  /** The world angle facing into the building (+d). */
  inward: number;
  /** The world angle of a direction in the frame (the frame is mirrored for some fronts, so +a
   *  isn't always a quarter turn from +d). */
  toward: (da: number, dd: number) => number;
  /** The street door's middle (a) and its width. */
  doorA: number; gap: number;
  /** `glass`: glazed from a sill up (an airport's wall onto the apron), solid all the same. */
  wall: (a0: number, a1: number, d0: number, d1: number, h?: number, glass?: boolean) => void;
  /** A piece of furniture; `back` says which side a long seat's (or a machine's) back is on, `color`
   *  its own, `on` the height of the counter it stands on. */
  prop: (kind: PropKind, a0: number, a1: number, d0: number, d1: number, h: number, more?: { back?: Side; color?: string; on?: number }) => void;
  at: (a: number, d: number, face: number) => Spot;
  /** The back corner stairs to the roof will take (world/roofStairs.ts), when the building has them:
   *  its side, and how far across (a) and up from the back (d) it reaches. */
  roofStair?: { side: Side; w: number; d: number };
  /** Marks a floor area for its use (render/floorZones.ts floors it to suit). */
  zone: (use: FloorUse, a0: number, a1: number, d0: number, d1: number) => void;
}

/** Where a layout's people stand. `bench`: a gun shop's workbench, where you work on your guns
 *  (hud/gunsmith.ts). */
export interface LayoutSpots { counter: Spot; clerk: Spot; desk?: Spot; bench?: Spot }

/** World angles in the frame: facing +a, -a, +d (in) and -d (out to the street). */
export const faces = (c: LayoutCtx) => ({ a1: c.toward(1, 0), a0: c.toward(-1, 0), in: c.toward(0, 1), out: c.toward(0, -1) });
