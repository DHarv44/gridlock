// Horse tack and a feed & tack store's goods (nouns; the verbs are server systems/tack.ts). Tack is
// optional gear: a horse stands, grazes and can be led bare; what's fitted to it shows on its model
// and goes wherever it goes, stolen or not. A player owns spare tack for good and swaps it.

/** Where a piece goes on the horse: one of each at a time. */
export type TackSlot = 'saddle' | 'head' | 'pad' | 'shoes';

export interface TackColour { name: string; hex: string }

export interface TackSpec {
  id: string;
  name: string;
  slot: TackSlot;
  price: number;
  /** The horse model's part that shows it (art/ranch_horse.py `tack_<part>`), tinted its colour. */
  part?: string;
  /** The colours it comes in (the first the default); none: it comes as it is. */
  colours?: TackColour[];
  /** A saddle: its gallop's top speed and the wind it spends (× the horse's), and how readily its
   *  rider's thrown when the horse rears (× the breed's buck). Bareback: shared/tack.ts BAREBACK. */
  ride?: TackRide;
  /** A head piece: how far it lets you ride (none on the head: you lead it on foot). */
  rein?: 'canter' | 'gallop';
  /** Shoes: the share of its health it goes lame at (× the breed's `lame`). */
  lame?: number;
  /** Fitted to a horse bought at a ranch (a plain bridle, so you can ride it home). */
  withHorse?: boolean;
  /** Put on a player's horse saved before tack was gear (it rode saddled and bridled then), so
   *  nobody's horse comes out worse (shared/tack.ts wornBefore). */
  wornBefore?: boolean;
  /** One line on what it does, shown in the store. */
  blurb?: string;
}

export interface TackRide { speed: number; wind: number; buck: number }

/** A feed & tack store's other goods: `feed` (heals the horse with you by `amount` of its health),
 *  `treat` (it keeps its nerve for a game day), `groom` (a grooming kit, kept for good: your horses
 *  heal `amount` times as fast). */
export interface HorseGoodSpec {
  id: string;
  name: string;
  price: number;
  effect: 'feed' | 'treat' | 'groom';
  amount?: number;
  blurb?: string;
}
