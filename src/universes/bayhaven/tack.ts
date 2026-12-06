// Bayhaven's horse tack and its feed & tack store (nouns: packs/tackTypes.ts; the verbs: server
// systems/tack.ts). Saddles in three kinds, each in the leathers of the trade; bridles and rope
// halters; pads and blankets in their cloths; shoes; feed, treats and a grooming kit. Fitted, each
// shows on the horse (art/ranch_horse.py `tack_<part>`) in its color.
import type { ServiceSpec } from '../../shared/packs/types';
import type { BareRides, HorseGoodSpec, TackColour, TackSpec } from '../../shared/packs/tackTypes';

/** With no tack. Bareback: a slower gallop, the wind gone twice as fast, thrown twice as easily.
 *  By the mane (nothing on its head): a canter at most, slow to answer a turn, and twice as easily
 *  thrown again (both bare: four times a saddled horse's). Any saddle and a bridle beat either. */
export const BARE_RIDES: BareRides = {
  bareback: { speed: 0.9, wind: 2, buck: 2 },
  mane: { speed: 1, wind: 1.25, buck: 2, steer: 0.55, rein: 'canter' },
};

const c = (name: string, hex: string): TackColour => ({ name, hex });
const LEATHER = [c('Saddle tan', '#b07a45'), c('Chestnut', '#7a4528'), c('Dark oil', '#4a2e1c'), c('Black', '#1e1a18'), c('Oxblood', '#5e1e1a'), c('Natural', '#cfa878')];
const BRIDLE = [c('Dark oil', '#4a2e1c'), c('Black', '#1e1a18'), c('Saddle tan', '#b07a45'), c('Chestnut', '#7a4528')];
const ROPE = [c('Red', '#b8322a'), c('Royal blue', '#2a4ab0'), c('Black', '#1e1e22'), c('Hunter green', '#2e5a34'), c('Orange', '#d9661b'), c('Natural', '#d8c9a0')];
const CLOTH = [c('Red', '#a8282a'), c('Navy', '#1e2a4a'), c('Forest green', '#24442c'), c('Turquoise', '#2a8a8a'), c('Cream', '#e2d8c0'), c('Purple', '#4e2a6a'), c('Gray', '#6a6a6e')];

export const TACK: TackSpec[] = [
  // Saddles: a western's deep seat holds you on (comfort); an english is lighter and a touch
  // quicker; a racing saddle is a scrap of leather, fastest flat out and easiest to come off.
  { id: 'western_saddle', name: 'Western saddle', slot: 'saddle', part: 'saddle_western', price: 2200, colours: LEATHER, wornBefore: true,
    ride: { speed: 1, wind: 0.85, buck: 0.4 }, blurb: 'A deep seat and a horn: hard to be thrown from, easy on the horse\'s wind.' },
  { id: 'english_saddle', name: 'English saddle', slot: 'saddle', part: 'saddle_english', price: 1800, colours: LEATHER,
    ride: { speed: 1.04, wind: 0.95, buck: 0.7 }, blurb: 'Close contact and light: a little quicker.' },
  { id: 'racing_saddle', name: 'Racing saddle', slot: 'saddle', part: 'saddle_racing', price: 3200, colours: LEATHER,
    ride: { speed: 1.1, wind: 1, buck: 1.3 }, blurb: 'Next to nothing: fastest flat out, and easiest to come off.' },
  // Head: a bridle to ride, or a rope halter (no bit) that'll get you along up to a canter.
  { id: 'bridle', name: 'Bridle', slot: 'head', part: 'bridle', price: 260, colours: BRIDLE, rein: 'gallop', withHorse: true, wornBefore: true,
    blurb: 'Headstall, bit and reins. You need one to ride flat out.' },
  { id: 'halter', name: 'Rope halter', slot: 'head', part: 'halter', price: 45, colours: ROPE, rein: 'canter',
    blurb: 'No bit: you can ride, but no faster than a canter.' },
  // Under the saddle (or on its own).
  { id: 'saddle_pad', name: 'Saddle pad', slot: 'pad', part: 'pad', price: 120, colours: CLOTH, blurb: 'A square pad in plain cloth.' },
  { id: 'saddle_blanket', name: 'Saddle blanket', slot: 'pad', part: 'blanket', price: 240, colours: CLOTH, blurb: 'A woven wool blanket, banded at the ends.' },
  // Shoes don't show, but a shod horse goes lame later.
  { id: 'horseshoes', name: 'Set of horseshoes', slot: 'shoes', price: 350, lame: 0.6, blurb: 'Steel shoes all round: it keeps going sound when it\'s hurt.' },
];

export const HORSE_GOODS: HorseGoodSpec[] = [
  { id: 'feed', name: 'Sack of feed', price: 60, effect: 'feed', amount: 0.6, blurb: 'Oats and sweet feed: puts it right after a hard day.' },
  { id: 'treats', name: 'Bag of treats', price: 25, effect: 'treat', blurb: 'Apples and peppermints: it keeps its nerve today.' },
  { id: 'grooming_kit', name: 'Grooming kit', price: 180, effect: 'groom', amount: 2, blurb: 'Brushes, comb and hoof pick, yours for good: your horses mend twice as fast.' },
];

// Cobb's Feed & Tack: out by the ranches, its yard for riding up to.
export const SADDLERY: ServiceSpec[] = [
  { id: 'feed_tack', name: 'Cobb\'s Feed & Tack', verb: 'saddlery', zones: ['suburbs', 'residential', 'commercial', 'industrial'], count: 1,
    sign: '#6b4a2a', signText: 'FEED & TACK', late: true, near: 'verb:ranch', counterHours: 'extended', outing: 'errand',
    interior: 'shop', shelves: 'parts', robbery: { till: 700, fightBack: 0.35 },
    saddlery: { tack: TACK.map((t) => t.id), goods: HORSE_GOODS.map((g) => g.id) } },
];
