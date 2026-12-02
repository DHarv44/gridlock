// Card pictures for the mechanic's showroom (hud/mechanicShop.ts): a line drawing of each part, and
// a spanner for the whole job, as SVG images.
import type { PartName } from '../../shared/sim/parts';

const INK = '#d9dee4', ACCENT = '#f0a830';

const DRAW: Record<PartName | 'all', string> = {
  // A block with its cylinder heads, a pulley at the front and the manifold out the side.
  engine: `<rect x="22" y="34" width="52" height="34" rx="3"/><rect x="28" y="24" width="40" height="10" rx="2"/>
    <circle cx="16" cy="51" r="7"/><path d="M74 42h10v18H74M34 68v8M62 68v8"/><path stroke="${ACCENT}" d="M36 24v-6M48 24v-6M60 24v-6"/>`,
  // Core and fins between two tanks, the hoses at the corners.
  radiator: `<rect x="20" y="18" width="56" height="64" rx="3"/><path d="M20 28h56M20 72h56"/>
    <path stroke="${ACCENT}" d="M30 32v36M38 32v36M46 32v36M54 32v36M62 32v36"/><path d="M76 22h8M12 78h8"/>`,
  // A drilled disc with the caliper over its edge.
  brakes: `<circle cx="48" cy="50" r="30"/><circle cx="48" cy="50" r="9"/>
    <path d="M48 26v2M30 38l2 1M66 38l-2 1M30 62l2-1M66 62l-2-1M48 74v-2"/>
    <path stroke="${ACCENT}" d="M70 28c10 8 12 30 2 42l-8-6c6-8 5-22-1-30z"/>`,
  // A wheel: rim, hub and three spokes.
  steering: `<circle cx="48" cy="50" r="30"/><circle cx="48" cy="50" r="7"/>
    <path stroke="${ACCENT}" d="M41 50H18M55 50h23M48 57v23"/>`,
  // A tyre with its tread blocks round a rim.
  tyres: `<circle cx="48" cy="50" r="32"/><circle cx="48" cy="50" r="17"/><circle cx="48" cy="50" r="5"/>
    <path stroke="${ACCENT}" d="M48 18v6M48 76v6M16 50h6M74 50h6M25 27l4 4M67 69l4 4M25 73l4-4M67 31l4-4"/>`,
  // A spanner across the card.
  all: `<path stroke="${ACCENT}" d="M28 76l30-30"/><path d="M58 46a14 14 0 1 0 6-22l-6 10-8-2-2-8 10-6a14 14 0 0 0-22 6"/>
    <path d="M28 76l-6 6M22 70l6 6"/>`,
};

/** Each part's picture (and 'all'), as an image URL. */
export const PART_ICONS: Record<PartName | 'all', string> = Object.fromEntries(
  Object.entries(DRAW).map(([k, body]) => [k, `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 100"><g fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`)}`]),
) as Record<PartName | 'all', string>;
