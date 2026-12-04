// Vehicle paint palette. Vehicles reference colours by index so snapshots stay small.

export const PALETTE: string[] = [
  '#f2f2ee', // 0 white
  '#16171a', // 1 black
  '#8c9196', // 2 silver
  '#4a4f55', // 3 graphite
  '#7a1414', // 4 dark red
  '#c62a22', // 5 red
  '#1d3557', // 6 navy
  '#2f6fb3', // 7 blue
  '#1f4d34', // 8 forest green
  '#5d7a3a', // 9 olive green
  '#c9a227', // 10 mustard
  '#e3b30c', // 11 taxi yellow
  '#d9661b', // 12 orange
  '#6b3a2a', // 13 brown
  '#b8a88a', // 14 beige
  '#5a2a6e', // 15 purple
  '#0f8c8c', // 16 teal
  '#e04e8c', // 17 pink
  '#2bb34a', // 18 lime green
  '#3c3f2e', // 19 army drab
  '#575b3c', // 20 army olive
  '#d4d0c4', // 21 off-white
  '#272c36', // 22 midnight
  '#9e1b32', // 23 crimson
  // Horses' coats (horses.ts), after the paints: the paint shop doesn't offer them (PAINT_SHOP).
  '#5e3520', // 24 bay
  '#8a4a24', // 25 chestnut
  '#1c1a18', // 26 black
  '#8f8f8a', // 27 grey
  '#e2ded2', // 28 white
  '#c9a05a', // 29 palomino
  '#a88a5e', // 30 buckskin
  '#7a5a52', // 31 roan
];

/** Names shown in the paint shop, by palette index. */
export const PALETTE_NAMES = [
  'White', 'Black', 'Silver', 'Graphite', 'Dark red', 'Red', 'Navy', 'Blue', 'Forest green', 'Olive', 'Mustard',
  'Taxi yellow', 'Orange', 'Brown', 'Beige', 'Purple', 'Teal', 'Pink', 'Lime', 'Army drab', 'Army olive', 'Off-white',
  'Midnight', 'Crimson',
  'Bay', 'Chestnut', 'Black', 'Grey', 'White', 'Palomino', 'Buckskin', 'Roan',
];

/** Horses' coat colours by name (palette indices). */
export const COATS = { bay: 24, chestnut: 25, black: 26, grey: 27, white: 28, palomino: 29, buckskin: 30, roan: 31 };
/** What the paint shop offers: the paints, not the coats. */
export const PAINT_SHOP = PALETTE.map((_, i) => i).filter((i) => i < COATS.bay);

export const CIVIL = [0, 1, 2, 3, 4, 6, 7, 8, 13, 14, 21, 22, 2, 0, 1];
export const BRIGHT = [5, 7, 10, 12, 15, 16, 17, 18, 23, 0, 1, 11];
export const DULL = [2, 3, 13, 14, 21, 9, 0, 6];
