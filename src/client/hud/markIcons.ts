// The objective icons: one line glyph per kind of objective (shared/marks.ts), drawn on a 24-unit
// grid as stroked paths, so the badge (hud/objectiveBadge.ts, as SVG) and the ground pad
// (render/objectivePad.ts, on a canvas) show the same thing. And each kind's colour.
import { MarkKind } from '../../shared/marks';

const CIRCLE = (cx: number, cy: number, r: number) => `M${cx + r} ${cy}a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0`;

export const MARK_ICON: Record<MarkKind, string> = {
  [MarkKind.Go]: 'M6.5 21V3.5 M6.5 4.5h11l-2.6 4 2.6 4h-11',
  [MarkKind.Drop]: 'M3.5 7.5 12 3.2l8.5 4.3v9L12 20.8l-8.5-4.3z M3.5 7.5 12 11.8l8.5-4.3 M12 11.8v9 M7.8 5.4l8.4 4.3',
  [MarkKind.Pickup]: 'M12 14V3.5 M7.5 8 12 3.5 16.5 8 M4 13.5v6h16v-6',
  [MarkKind.Park]: 'M8 20.5v-17h5.2a4.6 4.6 0 0 1 0 9.2H8',
  [MarkKind.Vehicle]: 'M3.5 16.5v-4.2L6 7h12l2.5 5.3v4.2z M3.5 12.3h17 M6.5 19.5v-3 M17.5 19.5v-3 M7 14.4h1 M16 14.4h1',
  [MarkKind.Target]: `${CIRCLE(12, 12, 6.5)} M12 2.5v5 M12 16.5v5 M2.5 12h5 M16.5 12h5`,
  [MarkKind.Person]: `${CIRCLE(12, 7.5, 4)} M4.5 21c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7`,
  [MarkKind.Follow]: `M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z ${CIRCLE(12, 12, 3)}`,
  [MarkKind.Area]: `${CIRCLE(12, 12, 9)} ${CIRCLE(12, 12, 2.2)}`,
  [MarkKind.Start]: 'M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6L12 17l-5.38 2.85 1.03-6L3.3 9.6l6-.9z',
};

/** The objective's colour: the house yellow, red for something to kill or wreck. */
export const markColor = (k: MarkKind): string => (k === MarkKind.Target ? '#ff4433' : '#ffd21f');

/** How the ground shows it: a ring to stand in, a pad to leave something on, a bay to park in,
 *  brackets round something that moves. */
export type PadShape = 'ring' | 'pad' | 'bay' | 'brackets' | 'area';

export function padShape(k: MarkKind, bay: boolean): PadShape {
  switch (k) {
    case MarkKind.Drop: return 'pad';
    case MarkKind.Park: return bay ? 'bay' : 'ring';
    case MarkKind.Vehicle: case MarkKind.Target: case MarkKind.Follow: return 'brackets';
    case MarkKind.Area: return 'area';
    default: return 'ring';
  }
}
