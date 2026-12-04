// What a zoo's office shows (protocol S2C 'zoo', sent by server/game/zoo/zooBook.ts): who owns it,
// the gate, the till and the books, and what's in each pen.
import type { ZooStaff } from './staff';
import type { ZooStands } from './stands';
import type { ZooPen } from './wellbeing';

/** A day's books: visitors through the gate, what they paid there and at the stands, what the feed
 *  and the wages cost. */
export interface ZooDay { visitors: number; takings: number; feed: number; wages?: number; stands?: number }

export interface ZooView {
  /** The owner's name (null: for sale), and whether it's you. */
  owner: string | null;
  mine: boolean;
  ticket: number;
  open: boolean;
  /** Visitors in the grounds now. */
  inside: number;
  /** What's waiting in the till (the owner's only). */
  till: number;
  today: ZooDay;
  yesterday: ZooDay | null;
  /** Each pen's animals and habitat, in the grounds' order. */
  pens: ZooPen[];
  /** Who's on, by job (zoo/staff.ts), and how well the keepers can look after the animals (0..1). */
  staff: ZooStaff;
  care: number;
  /** What's up in each of the promenade's stand slots (zoo/stands.ts). */
  stands: ZooStands;
}
