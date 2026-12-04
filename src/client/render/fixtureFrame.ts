// A fixture's own frame for dressing it (render/fixtureStock.ts): `u` along its length, `v` in from
// its front edge (the side people use). The frame itself is shared (world/fixtureFrame.ts), since a
// desk's chair, which people sit on, comes from it too.
import type { Rect } from '../../shared/math';

export { type Frame, frameOf, sideToward, uNearest } from '../../shared/world/fixtureFrame';

/** A box of contents: rect over the map, from `y` up `h`. */
export type Add = (r: Rect, y: number, h: number, color: string) => void;
