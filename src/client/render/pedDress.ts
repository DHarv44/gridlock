// What a ped is wearing and built like, and the boxes that draws: the body, each leg's thigh and
// shin, each arm's upper and forearm (pedMesh.ts merges and poses them). Player characters wear
// their chosen look from the wardrobe (shared/packs/wardrobe.ts); everyone else a plain outfit in
// their archetype's colours.
import * as THREE from 'three';
import { hash32 } from '../../shared/math';
import { CHARACTER_LOOKS, type CharLook, HAIR, PEDS, SHOES } from '../../shared/packs';
import { visibleHair, WOMENS_HAIR } from '../../shared/packs/hairstyles';
import { BODY_TYPES, BOTTOMS, type BodyType, type BottomStyle, CHAINS, EYEWEAR, FACIAL_HAIR, HATS, HEIGHTS, type Piece, type ShoeStyle,
  SHOE_STYLES, type Slot, TOPS, type TopStyle, WATCHES } from '../../shared/packs/wardrobe';
import { FORE, UPPER } from './armIk';
import { type Form, formGeometry } from './pedForms';

/** Hip to knee, in the model's own (life-size) metres. */
export const KNEE = 0.42;

export interface Dress {
  skin: string; hair: string; hairStyle: number;
  top: TopStyle; bottom: BottomStyle; shoes: ShoeStyle; hat: Piece[]; extras: Piece[];
  /** Colours by tint name (top, bottom, shoes, hat). */
  colours: Record<string, string>;
  body: BodyType; height: number;
  /** A string naming all of it (geometry is cached under it). */
  key: string;
}

// The plain outfit everyone in the street wears (their archetype's colours), and a dancer's.
const PLAIN_TOP: TopStyle = { name: '_plain', chest: 'top', waist: 'top', upper: 'top', fore: 'top', pieces: [] };
const PLAIN_BOTTOM: BottomStyle = { name: '_plain', hips: 'bottom', thigh: 'bottom', shin: 'bottom', belt: '#2a2622', pieces: [] };
const PLAIN_SHOES: ShoeStyle = { name: '_plain', foot: [0.25, 0.09, 0.16, 0.04, 0.04 - (0.86 - KNEE)], pieces: [] };
const PLAIN_CAP: Piece[] = [['body', 0.3, 0.09, 0.27, 0, 1.88, 0, 'hat'], ['body', 0.12, 0.03, 0.25, 0.17, 1.84, 0, 'hat']];
// A bikini stands proud of the chest and waist all round, so it shows from above.
const BARE_TOP: TopStyle = { name: '_bare', chest: 'skin', waist: 'skin', upper: 'skin', fore: 'skin', pieces: [['body', 0.34, 0.13, 0.58, 0, 1.36, 0, 'top']] };
const BARE_BOTTOM: BottomStyle = { name: '_bare', hips: 'skin', thigh: 'skin', shin: 'skin', belt: null, pieces: [['body', 0.31, 0.15, 0.5, 0, 0.85, 0, 'bottom']] };
const AVERAGE = BODY_TYPES[1] ?? { name: '', build: 1, chest: [1, 1], waist: [1, 1], hips: [1, 1], pieces: [] };

const at = <T>(list: T[], i: number): T => list[Math.max(0, Math.min(list.length - 1, i))];

export function dressOf(id: number, arch: number, playerColor: string | null, chosen?: CharLook): Dress {
  const h = hash32(id);
  const pick = (arr: string[], salt: number) => arr[(hash32(h + salt) >>> 0) % arr.length];
  if (chosen) {
    const L = CHARACTER_LOOKS, c = chosen;
    const extras = [...at(FACIAL_HAIR, c.beard).pieces, ...at(EYEWEAR, c.eyewear).pieces, ...at(CHAINS, c.chain).pieces, ...at(WATCHES, c.watch).pieces];
    return finish({
      skin: L.skin[c.skin], hair: L.hair[c.hair], hairStyle: c.hairStyle,
      top: at(TOPS, c.top), bottom: at(BOTTOMS, c.bottom), shoes: at(SHOE_STYLES, c.shoes), hat: at(HATS, c.hat).pieces, extras,
      colours: { top: L.topColor[c.topColor], bottom: L.bottomColor[c.bottomColor], shoes: L.shoesColor[c.shoesColor], hat: L.hatColor[c.hatColor] },
      body: at(BODY_TYPES, c.body), height: at(HEIGHTS, c.height).scale, key: `p${Object.values(c).join('.')}`,
    });
  }
  const spec = PEDS[arch], look = spec.look;
  const skin = pick(look.skin, 1), bare = look.outfit === 'bare';
  // A bare outfit's bikini stands out against the skin (gold on tan, white on pale reads as nothing on).
  const cloth = (arr: string[], salt: number) => bare ? apart(arr, hash32(h + salt) >>> 0, skin) : pick(arr, salt);
  const top = playerColor ?? cloth(look.top, 2), bottom = cloth(look.bottom, 3);
  const hat = look.hat && (hash32(h + 4) % 100) / 100 < (look.hatChance ?? 0) ? pick(look.hat, 5) : '';
  // Only ever a woman (a stripper, ped pack `gender`): one of the women's styles.
  const hairStyle = spec.gender === 'female' ? WOMENS_HAIR[(hash32(h + 8) >>> 0) % WOMENS_HAIR.length] : hash32(h + 8) % 3 === 0 ? 1 : 0;
  const shoes = bare ? top : pick(SHOES, 7);
  return finish({
    skin, hair: pick(HAIR, 6), hairStyle, top: bare ? BARE_TOP : PLAIN_TOP, bottom: bare ? BARE_BOTTOM : PLAIN_BOTTOM, shoes: PLAIN_SHOES,
    hat: hat ? PLAIN_CAP : [], extras: [], colours: { top, bottom, shoes, hat }, body: AVERAGE, height: 1,
    key: `n${skin}${top}${bottom}${shoes}${hat}${hairStyle}${bare}`,
  });
}

const finish = (d: Omit<Dress, 'key'> & { key: string }): Dress => ({ ...d, key: `${d.key}:${d.hair}` });

/** The first colour of `arr` from `start` far enough from `skin` to tell apart (RGB distance). */
function apart(arr: string[], start: number, skin: string): string {
  const s = new THREE.Color(skin), c = new THREE.Color();
  for (let i = 0; i < arr.length; i++) {
    const hex = arr[(start + i) % arr.length];
    c.set(hex);
    if (Math.hypot(c.r - s.r, c.g - s.g, c.b - s.b) > 0.35) return hex;
  }
  return arr[start % arr.length];
}

/** A tint (wardrobe.ts) as a colour. */
function tint(d: Dress, t: string): string {
  if (t.startsWith('#')) return t;
  const shade = t.endsWith('-') ? -1 : t.endsWith('+') ? 1 : 0, name = shade ? t.slice(0, -1) : t;
  let hex = name === 'skin' ? d.skin : name === 'hair' ? d.hair : name === 'chest' ? tint(d, d.top.chest) : d.colours[name] ?? '#808080';
  if (name === 'stubble') hex = '#' + new THREE.Color(d.hair).lerp(new THREE.Color(d.skin), 0.5).getHexString();
  if (!shade) return hex;
  const c = new THREE.Color(hex);
  return '#' + (shade < 0 ? c.multiplyScalar(0.72) : c.lerp(new THREE.Color('#ffffff'), 0.22)).getHexString();
}

/** The pieces that take a shaped form (pedForms.ts) rather than a plain box. */
const FORMS = new WeakMap<Piece, Form>();

/** A box piece: in life-size metres, scaled by `s` (the ped's draw scale), vertex-coloured. A head,
 *  torso, limb, hand, shoe or hair piece is its form (pedForms.ts) stretched to the same box. */
export function box(p: Piece, s: number, color: string): THREE.BufferGeometry {
  const [, d, h, w, x, y, z] = p;
  const f = FORMS.get(p), unit = f ? formGeometry(f) : null;
  const g = unit ? unit.clone().scale(d * s, h * s, w * s).translate(x * s, y * s, z * s)
    : new THREE.BoxGeometry(d * s, h * s, w * s).translate(x * s, y * s, z * s).toNonIndexed();
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** A body piece reshaped to the body type: deeper and wider at the chest, waist or hips. */
function shaped(p: Piece, b: BodyType): Piece {
  if (p[0] !== 'body') return p;
  const y = p[5], f = y >= 1.53 ? null : y >= 1.24 ? b.chest : y >= 0.93 ? b.waist : y >= 0.6 ? b.hips : null;
  return f ? [p[0], p[1] * f[0], p[2], p[3] * f[1], p[4] * f[0], y, p[6] * f[1], p[7]] : p;
}

/** Every box of the dressed figure, slot by slot, with its colour. */
export function piecesOf(d: Dress): Record<Slot, [Piece, string][]> {
  const { top, bottom, shoes } = d;
  const out: Record<Slot, [Piece, string][]> = { body: [], upper: [], fore: [], foreL: [], thigh: [], shin: [] };
  const add = (p: Piece, form?: Form) => {
    const q = shaped(p, d.body);
    if (form) FORMS.set(q, form);
    out[p[0]].push([q, tint(d, p[7])]);
  };
  add(['body', 0.3, 0.26, 0.54, 0, 1.38, 0, top.chest], 'chest');  // chest / shoulders
  add(['body', 0.27, 0.38, 0.44, 0, 1.06, 0, top.waist], 'waist'); // waist
  add(['body', 0.29, 0.07, 0.46, 0, 0.86, 0, bottom.belt ?? bottom.hips], 'hips'); // belt
  add(['body', 0.28, 0.12, 0.44, 0, 0.84, 0, bottom.hips], 'hips'); // hips
  add(['body', 0.11, 0.08, 0.13, 0, 1.55, 0, 'skin'], 'neck');     // neck
  add(['body', 0.25, 0.27, 0.23, 0.01, 1.72, 0, 'skin'], 'head');  // head
  add(['body', 0.011, 0.027, 0.032, 0.138, 1.745, -0.056, '#29221f']); // eyes
  add(['body', 0.011, 0.027, 0.032, 0.138, 1.745, 0.056, '#29221f']);
  add(['body', 0.038, 0.043, 0.033, 0.149, 1.705, 0, 'skin']);     // nose
  add(['body', 0.011, 0.012, 0.052, 0.138, 1.66, 0, '#' + new THREE.Color(d.skin).multiplyScalar(0.48).getHexString()]); // mouth
  for (const p of visibleHair(d.hairStyle, d.hat.length > 0)) add(['body', ...p, 'hair'], 'soft');
  add(['thigh', 0.17, KNEE + 0.02, 0.17, 0, -KNEE / 2, 0, bottom.thigh], 'limb');
  add(['shin', 0.16, 0.78 - KNEE, 0.16, 0, -(0.78 - KNEE) / 2, 0, bottom.shin], 'limb');
  const [fd, fh, fw, fx, fy] = shoes.foot;
  add(['shin', fd, fh, fw, fx, fy, 0, 'shoes'], 'shoe');
  add(['upper', 0.13, UPPER + 0.02, 0.13, 0, -UPPER / 2, 0, top.upper], 'limb');
  add(['fore', 0.12, FORE - 0.06, 0.12, 0, -(FORE - 0.06) / 2, 0, top.fore], 'limb');
  add(['fore', 0.11, 0.13, 0.11, 0, -FORE, 0, 'skin'], 'hand');   // hand
  for (const p of [...d.body.pieces, ...top.pieces, ...bottom.pieces, ...shoes.pieces, ...d.hat, ...d.extras]) add(p);
  return out;
}
