// What a player character can wear and be: body types, heights, tops, bottoms, shoes, hats,
// facial hair, eyewear, chains and watches, each as boxes on the box-built ped (render/pedDress.ts
// draws them). Saved looks store indices into these lists, so add to the end of a list.
//
// A piece is a box on one part of the body, in that part's own life-size meters (+x forward, y up,
// z across): `body` (torso and head, from the ground), `upper` / `fore` (each arm, from its
// shoulder / elbow, hanging down -y), `foreL` (the left forearm only: a watch), `thigh` / `shin`
// (each leg, from its hip / knee). Its tint is a color the look picks ('top', 'bottom', 'shoes',
// 'hat', 'hair', 'skin', 'chest' (whatever covers the chest), 'stubble'), with '-' darker or '+'
// lighter, or a fixed '#hex'.

export type Slot = 'body' | 'upper' | 'fore' | 'foreL' | 'thigh' | 'shin';
export type Piece = [slot: Slot, depth: number, height: number, width: number, x: number, y: number, z: number, tint: string];

export interface BodyType {
  name: string;
  /** Girth (depth and width) of the whole figure. */
  build: number;
  /** Depth and width of the chest, waist and hips against the average. */
  chest: [number, number]; waist: [number, number]; hips: [number, number];
  pieces: Piece[];
}
export interface TopStyle { name: string; chest: string; waist: string; upper: string; fore: string; pieces: Piece[]; chestPieces?: Piece[]; shoulder?: string; front?: Piece[] }
export interface BottomStyle { name: string; hips: string; thigh: string; shin: string; belt: string | null; pieces: Piece[] }
/** `foot`: the shoe's box on the shin (depth, height, width, x, y). */
export interface ShoeStyle { name: string; foot: [number, number, number, number, number]; pieces: Piece[] }
export interface Wearable { name: string; pieces: Piece[] }

/** Both sides of the body: the piece at +z and at -z. */
const pair = (p: Piece): Piece[] => [p, [p[0], p[1], p[2], p[3], p[4], p[5], -p[6], p[7]]];

export const BODY_TYPES: BodyType[] = [
  { name: 'Slim', build: 0.9, chest: [1, 1], waist: [0.95, 0.94], hips: [1, 1], pieces: [] },
  { name: 'Average', build: 1, chest: [1, 1], waist: [1, 1], hips: [1, 1], pieces: [] },
  { name: 'Athletic', build: 1.03, chest: [1.08, 1.1], waist: [0.95, 0.92], hips: [1, 1], pieces: [] },
  { name: 'Heavy', build: 1.08, chest: [1.12, 1.04], waist: [1.32, 1.12], hips: [1.12, 1.05], pieces: [] },
  { name: 'Curvy', build: 0.95, chest: [1, 0.95], waist: [0.92, 0.86], hips: [1.1, 1.18],
    pieces: [['body', 0.08, 0.11, 0.36, 0.15, 1.36, 0, 'chest']] },
];

export const HEIGHTS: { name: string; scale: number }[] = [
  { name: 'Short', scale: 0.93 }, { name: 'Average', scale: 1 }, { name: 'Tall', scale: 1.07 },
];

const WHITE = '#ecebe6', TIE = '#5a1e24', SOLE = '#1a1716';
const cuff: Piece = ['fore', 0.132, 0.045, 0.132, 0, -0.25, 0, 'top-'];
const collar = (tint: string): Piece => ['body', 0.105, 0.044, 0.18, 0.079, 1.518, 0, tint];

export const TOPS: TopStyle[] = [
  { name: 'T-shirt', chest: 'top', waist: 'top', upper: 'skin', fore: 'skin', pieces: [['upper', 0.145, 0.166, 0.145, 0, -0.066, 0, 'top']] },
  { name: 'Long sleeve', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [cuff] },
  { name: 'Hoodie', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [
    ['body', 0.13, 0.15, 0.36, -0.15, 1.57, 0, 'top-'], cuff], front: [
    ['body', 0.03, 0.13, 0.27, 0.15, 1.0, 0, 'top-'], ...pair(['body', 0.012, 0.11, 0.012, 0.155, 1.43, 0.05, WHITE])] },
  { name: 'Jacket', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [
    ['body', 0.295, 0.08, 0.465, 0, 0.87, 0, 'top'], ['body', 0.08, 0.05, 0.42, -0.06, 1.53, 0, 'top-'], cuff], front: [
    ['body', 0.02, 0.61, 0.13, 0.145, 1.205, 0, WHITE], ...pair(['body', 0.03, 0.20, 0.06, 0.152, 1.406, 0.085, 'top-'])] },
  { name: 'Shirt and tie', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [collar('top+'), cuff], front: [
    ['body', 0.02, 0.04, 0.05, 0.161, 1.489, 0, TIE], ['body', 0.016, 0.36, 0.065, 0.158, 1.29, 0, TIE]] },
  { name: 'Tank top', chest: 'top', waist: 'top', upper: 'skin', fore: 'skin', shoulder: 'skin', pieces: [], chestPieces: [
    // Tile the armholes and neckline into the chest itself so the straps wrap over both shoulders.
    ['body', 0.30, 0.16, 0.54, 0, 1.33, 0, 'top'],
    ...pair(['body', 0.30, 0.10, 0.085, 0, 1.46, 0.2275, 'skin']),
    ['body', 0.30, 0.05, 0.37, 0, 1.435, 0, 'top'],
    ['body', 0.30, 0.05, 0.212, 0, 1.485, 0, 'skin'],
    ...pair(['body', 0.30, 0.05, 0.079, 0, 1.485, 0.1455, 'top'])] },
  { name: 'Bomber', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [
    ['upper', 0.155, 0.3, 0.155, 0, -0.16, 0, 'top'], ['body', 0.3, 0.06, 0.47, 0, 0.9, 0, 'top-'],
    ['body', 0.13, 0.06, 0.3, -0.013, 1.536, 0, 'top-'], ['fore', 0.135, 0.05, 0.135, 0, -0.245, 0, 'top-']],
    front: [['body', 0.008, 0.6, 0.012, 0.152, 1.2, 0, '#b9b4a8']] },
  { name: 'Tracksuit top', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [
    ...pair(['upper', 0.03, 0.328, 0.008, 0, -0.16, 0.067, WHITE]), ...pair(['fore', 0.03, 0.26, 0.008, 0, -0.136, 0.062, WHITE]),
    ['body', 0.1, 0.06, 0.2, 0.06, 1.537, 0, 'top']], front: [['body', 0.008, 0.61, 0.014, 0.152, 1.202, 0, WHITE]] },
  { name: 'Vest', chest: 'top', waist: 'top', upper: WHITE, fore: WHITE, pieces: [collar(WHITE)], front: [
    ['body', 0.02, 0.19, 0.08, 0.152, 1.411, 0, WHITE], ['body', 0.016, 0.22, 0.05, 0.162, 1.395, 0, TIE]] },
];

export const BOTTOMS: BottomStyle[] = [
  { name: 'Jeans', hips: 'bottom', thigh: 'bottom', shin: 'bottom', belt: '#2a2622', pieces: [
    ['shin', 0.17, 0.035, 0.17, 0, -0.345, 0, 'bottom-'], ...pair(['body', 0.01, 0.08, 0.12, -0.145, 0.8, 0.1, 'bottom-'])] },
  { name: 'Suit pants', hips: 'bottom', thigh: 'bottom', shin: 'bottom', belt: SOLE, pieces: [
    ['thigh', 0.006, 0.42, 0.01, 0.087, -0.21, 0, 'bottom+'], ['shin', 0.008, 0.334, 0.01, 0.083, -0.17, 0, 'bottom+']] },
  { name: 'Cargo pants', hips: 'bottom', thigh: 'bottom', shin: 'bottom', belt: '#2a2622', pieces: pair(['thigh', 0.11, 0.13, 0.02, 0, -0.25, 0.09, 'bottom-']) },
  { name: 'Track pants', hips: 'bottom', thigh: 'bottom', shin: 'bottom', belt: 'bottom-', pieces: [
    ...pair(['thigh', 0.03, 0.44, 0.006, 0, -0.22, 0.087, WHITE]), ...pair(['shin', 0.03, 0.35, 0.006, 0, -0.178, 0.082, WHITE])] },
  { name: 'Shorts', hips: 'bottom', thigh: 'skin', shin: 'skin', belt: '#2a2622', pieces: [['thigh', 0.185, 0.258, 0.185, 0, -0.113, 0, 'bottom']] },
  { name: 'Skirt', hips: 'bottom', thigh: 'skin', shin: 'skin', belt: null, pieces: [
    ['body', 0.34, 0.26, 0.5, 0, 0.7, 0, 'bottom'],
    // A matching lining follows each thigh when a long stride takes it past the hanging hem.
    ['thigh', 0.18, 0.29, 0.18, 0, -0.13, 0, 'bottom']] },
];

export const SHOE_STYLES: ShoeStyle[] = [
  { name: 'Sneakers', foot: [0.254, 0.08, 0.166, 0.04, -0.395], pieces: [['shin', 0.26, 0.03, 0.17, 0.04, -0.43, 0, WHITE], ['shin', 0.08, 0.02, 0.08, 0.09, -0.35, 0, WHITE]] },
  { name: 'High tops', foot: [0.254, 0.08, 0.166, 0.04, -0.395], pieces: [['shin', 0.26, 0.03, 0.17, 0.04, -0.43, 0, WHITE], ['shin', 0.181, 0.1, 0.181, 0, -0.33, 0, 'shoes']] },
  { name: 'Boots', foot: [0.26, 0.1, 0.17, 0.04, -0.395], pieces: [['shin', 0.175, 0.16, 0.175, 0, -0.3, 0, 'shoes'], ['shin', 0.27, 0.03, 0.18, 0.04, -0.435, 0, SOLE]] },
  { name: 'Dress shoes', foot: [0.26, 0.07, 0.145, 0.045, -0.405], pieces: [['shin', 0.265, 0.02, 0.15, 0.045, -0.44, 0, SOLE]] },
];

export const HATS: Wearable[] = [
  { name: 'No hat', pieces: [] },
  { name: 'Cap', pieces: [['body', 0.28, 0.09, 0.26, 0, 1.88, 0, 'hat'], ['body', 0.13, 0.025, 0.24, 0.18, 1.845, 0, 'hat-']] },
  { name: 'Cap, backwards', pieces: [['body', 0.28, 0.09, 0.26, 0, 1.88, 0, 'hat'], ['body', 0.12, 0.025, 0.22, -0.18, 1.85, 0, 'hat-']] },
  { name: 'Beanie', pieces: [['body', 0.27, 0.12, 0.25, -0.005, 1.89, 0, 'hat'], ['body', 0.294, 0.05, 0.26, -0.005, 1.84, 0, 'hat-']] },
  { name: 'Fedora', pieces: [['body', 0.37, 0.022, 0.35, 0, 1.86, 0, 'hat'], ['body', 0.25, 0.12, 0.23, 0, 1.93, 0, 'hat'],
    ['body', 0.255, 0.03, 0.235, 0, 1.885, 0, SOLE], ['body', 0.2, 0.02, 0.04, 0, 1.995, 0, 'hat-']] },
  { name: 'Bucket hat', pieces: [['body', 0.26, 0.1, 0.24, 0, 1.9, 0, 'hat'], ['body', 0.35, 0.03, 0.33, 0, 1.845, 0, 'hat-']] },
];

const moustache: Piece = ['body', 0.018, 0.024, 0.085, 0.143, 1.682, 0, 'hair'];
export const FACIAL_HAIR: Wearable[] = [
  { name: 'Clean shaven', pieces: [] },
  { name: 'Stubble', pieces: [['body', 0.008, 0.075, 0.2, 0.137, 1.625, 0, 'stubble'], ['body', 0.008, 0.02, 0.08, 0.137, 1.68, 0, 'stubble'],
    ...pair(['body', 0.12, 0.08, 0.006, 0.072, 1.63, 0.117, 'stubble'])] },
  { name: 'Moustache', pieces: [moustache] },
  { name: 'Goatee', pieces: [moustache, ['body', 0.018, 0.06, 0.07, 0.143, 1.618, 0, 'hair'], ...pair(['body', 0.018, 0.05, 0.015, 0.143, 1.65, 0.035, 'hair'])] },
  { name: 'Chin strap', pieces: [['body', 0.012, 0.03, 0.22, 0.138, 1.595, 0, 'hair'], ...pair(['body', 0.13, 0.12, 0.008, 0.067, 1.67, 0.117, 'hair'])] },
  { name: 'Short beard', pieces: [['body', 0.02, 0.1, 0.22, 0.142, 1.625, 0, 'hair'], moustache,
    ...pair(['body', 0.14, 0.13, 0.012, 0.062, 1.66, 0.118, 'hair']), ['body', 0.12, 0.02, 0.22, 0.08, 1.58, 0, 'hair']] },
  { name: 'Full beard', pieces: [['body', 0.03, 0.16, 0.235, 0.145, 1.6, 0, 'hair'], moustache,
    ...pair(['body', 0.16, 0.17, 0.014, 0.06, 1.665, 0.119, 'hair']), ['body', 0.14, 0.03, 0.235, 0.08, 1.53, 0, 'hair']] },
];

/** Frames round both eyes (rims, or solid lenses), the bridge and the arms back to the ears. */
function specs(frame: string, lens: string | null, tall = 0.044): Piece[] {
  const y = 1.746, rims: Piece[] = lens
    ? pair(['body', 0.012, tall, 0.064, 0.146, y, 0.056, lens])
    : [...pair(['body', 0.012, 0.009, 0.066, 0.146, y + tall / 2, 0.056, frame]), ...pair(['body', 0.012, 0.009, 0.066, 0.146, y - tall / 2, 0.056, frame]),
      ...pair(['body', 0.012, tall, 0.008, 0.146, y, 0.088, frame]), ...pair(['body', 0.012, tall, 0.008, 0.146, y, 0.024, frame])];
  return [...rims, ['body', 0.012, 0.008, 0.03, 0.146, y + 0.008, 0, frame], ...pair(['body', 0.14, 0.008, 0.008, 0.075, y + 0.018, 0.118, frame])];
}
export const EYEWEAR: Wearable[] = [
  { name: 'None', pieces: [] },
  { name: 'Glasses', pieces: specs('#1d1b1a', null) },
  { name: 'Sunglasses', pieces: specs('#14161a', '#0c0e11') },
  { name: 'Aviators', pieces: [...specs('#c9a24a', '#4a3a22', 0.05), ...pair(['body', 0.012, 0.007, 0.066, 0.149, 1.773, 0.056, '#c9a24a'])] },
  { name: 'Wraparounds', pieces: [['body', 0.014, 0.04, 0.2, 0.147, 1.748, 0, '#14161a'], ...pair(['body', 0.14, 0.01, 0.008, 0.075, 1.762, 0.118, '#14161a'])] },
];

function chain(metal: string, pendant: boolean): Piece[] {
  return [['body', 0.014, 0.012, 0.154, -0.12, 1.517, 0, metal],
    ...pair(['body', 0.274, 0.012, 0.014, 0.012, 1.517, 0.07, metal]),
    ...pair(['body', 0.012, 0.029, 0.014, 0.153, 1.496, 0.07, metal]),
    ...pair(['body', 0.012, 0.012, 0.05, 0.153, 1.481, 0.052, metal]),
    ...pair(['body', 0.012, 0.023, 0.014, 0.153, 1.469, 0.033, metal]),
    ['body', 0.012, 0.012, 0.078, 0.153, 1.456, 0, metal],
    ...(pendant ? [['body', 0.014, 0.035, 0.028, 0.158, 1.437, 0, metal] as Piece] : [])];
}
export const CHAINS: Wearable[] = [
  { name: 'None', pieces: [] },
  { name: 'Gold chain', pieces: chain('#d4af37', false) },
  { name: 'Silver chain', pieces: chain('#c8ccd0', false) },
  { name: 'Gold pendant', pieces: chain('#d4af37', true) },
];

const watch = (band: string, face: string): Piece[] => [['foreL', 0.139, 0.035, 0.139, 0, -0.285, 0, band], ['foreL', 0.045, 0.034, 0.02, 0, -0.285, -0.076, face]];
export const WATCHES: Wearable[] = [
  { name: 'None', pieces: [] },
  { name: 'Steel watch', pieces: watch('#9aa0a6', '#1c2430') },
  { name: 'Gold watch', pieces: watch('#d4af37', '#f2ead6') },
  { name: 'Black watch', pieces: watch('#1a1a1c', '#2a2e33') },
];
