// Lap dances (a club's PropertySpec `lapDance`): buy one at the bar and one of the dancers leaves
// the stage, comes over, dances in front of you for the club's time and goes back to her spot. She
// does the same for the customers sat round the stage, now and then, while someone's in to see it.
// A dance ends early if either of you is hurt, she's scared off, or you walk away.
import { PROPERTIES } from '../../../shared/packs';
import type { Interior } from '../../../shared/world/interiors';
import { roomAt } from '../ai/doors';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { sendFriends } from './cardInvites';
import { spentOn } from './dancerNumbers';
import { waiting } from './stageRota';

/** How far in front of her customer she dances (m): close, without the two bodies overlapping. */
const IN_FRONT = 0.7;
/** You've walked off if you're this far from her spot (m). */
const LEAVE = 2.5;
/** How often each club with someone in it looks at starting a dance for a customer (s), and the odds. */
const LOOK_S = 6;
const ODDS = 0.35;
/** At most this many dancers off the stage at once in a club. */
const MAX_PER_CLUB = 2;
/** What a customer sat having one is doing. */
const GETTING = 'Getting a lap dance';

type Post = NonNullable<NonNullable<Ped['ai']>['post']>;
interface Lap { dancer: Ped; home: Post; customer: Ped; until: number; room: Interior }

export class LapDances {
  private laps: Lap[] = [];
  private lookT = 0;

  constructor(private w: World) {}

  /** The player buys a dance at the bar of property `placeId`. Returns an error, or null. */
  buy(pl: Player, placeId: number): string | null {
    const w = this.w, place = w.city.properties[placeId], spec = place && PROPERTIES[place.spec]?.lapDance;
    const p = w.peds.get(pl.pid);
    if (!place || !spec || !p || p.dead || p.vehicle) return 'Not here.';
    const room = roomAt(w, p.body.x, p.body.y);
    if (!room || room.place !== place) return 'Not here.';
    if (this.laps.some((l) => l.customer === p)) return "You've already got one.";
    const dancer = this.free(room);
    if (!dancer) return 'Every girl is busy. Try again in a minute.';
    if (pl.cash + pl.bank < spec.price) return `A dance is $${spec.price}.`;
    const fromCash = Math.min(pl.cash, spec.price);
    pl.cash -= fromCash; pl.bank -= spec.price - fromCash;
    dancer.cash += spec.price;
    spentOn(w, pl, dancer, spec.price);
    this.start(dancer, p, room, spec.seconds);
    return null;
  }

  update(dt: number): void {
    const w = this.w;
    for (const l of this.laps) {
      const d = l.dancer, c = l.customer, post = d.ai?.post;
      // Over: time's up, either of you hurt or gone, she's been scared off her spot, you've walked off.
      const gone = !w.peds.has(d.id) || !w.peds.has(c.id) || d.dead || c.dead || d.down > 0 || c.down > 0 || c.vehicle;
      const scared = d.ai && d.ai.task !== 'stand' && d.ai.task !== 'guard';
      const left = post && Math.hypot(c.body.x - post.x, c.body.y - post.y) > LEAVE;
      if (!gone && !scared && !left && w.time < l.until) continue;
      if (d.ai && d.ai.post === post) d.ai.post = l.home;
      if (c.ai?.post?.doing === GETTING) delete c.ai.post.doing;
      // A player's dance seen through: she weighs up giving them her number (systems/dancerNumbers.ts).
      if (!gone && !scared && !left && c.player && spentOn(w, c.player, d, 0, true)) sendFriends(c.player);
      l.until = -1;
    }
    this.laps = this.laps.filter((l) => l.until >= 0);
    if ((this.lookT -= dt) > 0) return;
    this.lookT = LOOK_S;
    // The customers' dances, in clubs someone's in to see them.
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      const room = p && !p.vehicle ? roomAt(w, p.body.x, p.body.y) : undefined;
      const spec = room?.property ? PROPERTIES[room.place.spec]?.lapDance : undefined;
      if (!room || !spec || !w.rng.chance(ODDS)) continue;
      // One customer's dance at a time, and never the last girl off the stage.
      if (this.laps.some((l) => l.room === room && !l.customer.player)) continue;
      const seated = this.inRoom(room, (q) => q.ai?.post?.pose === 'sit' && !q.ai.post.doing && !this.laps.some((l) => l.customer === q));
      const dancer = seated.length ? this.free(room, 2) : undefined;
      if (dancer) this.start(dancer, w.rng.pick(seated), room, spec.seconds * w.rng.range(0.6, 1));
    }
  }

  /** Whether a ped is giving or getting a dance now. */
  busy(p: Ped): boolean { return this.laps.some((l) => l.dancer === p || l.customer === p); }

  /** A dancer free to come over: one waiting for her turn on stage (systems/stageRota.ts), or else
   *  one dancing at her spot, with `least` of them there to choose from (so one stays up there). */
  private free(room: Interior, least = 1): Ped | undefined {
    if (this.laps.filter((l) => l.room === room).length >= MAX_PER_CLUB) return undefined;
    const off = waiting(this.w, room).find((q) => !this.laps.some((l) => l.dancer === q));
    if (off) return off;
    const ready = this.inRoom(room, (q) => {
      const post = q.ai?.post;
      return !!post && (post.pose === 'dance' || post.pose === 'pole') && (q.ai!.task === 'stand' || q.ai!.task === 'guard') &&
        Math.hypot(q.body.x - post.x, q.body.y - post.y) < 0.6 && !this.laps.some((l) => l.dancer === q);
    });
    if (ready.length < least) return undefined;
    // Off the stage floor before the poles: a pole doesn't stand empty while there's a choice.
    return ready.find((q) => q.ai!.post!.pose === 'dance') ?? ready[0];
  }

  private inRoom(room: Interior, keep: (q: Ped) => boolean): Ped[] {
    const r = room.room, out: Ped[] = [];
    for (const q of this.w.peds.values()) {
      if (q.dead || q.player || !q.ai || q.vehicle || q.body.x < r.x0 || q.body.x > r.x1 || q.body.y < r.y0 || q.body.y > r.y1) continue;
      if (keep(q)) out.push(q);
    }
    return out;
  }

  /** Sends her over: her spot for now is just in front of them, facing them, dancing for them. */
  private start(dancer: Ped, customer: Ped, room: Interior, seconds: number): void {
    const home = dancer.ai!.post!;
    // In front of them: the way a seated customer faces, or a player's own facing.
    const facing = customer.ai?.post?.angle ?? customer.sitAt?.angle ?? customer.body.angle;
    const x = customer.body.x + Math.cos(facing) * IN_FRONT, y = customer.body.y + Math.sin(facing) * IN_FRONT;
    dancer.ai!.post = { x, y, angle: Math.atan2(customer.body.y - y, customer.body.x - x), pose: 'lap' };
    // A customer sat at their spot is getting it (the inspect panel says so: game/activity.ts).
    if (customer.ai?.post && !customer.ai.post.doing) customer.ai.post.doing = GETTING;
    this.laps.push({ dancer, home, customer, until: this.w.time + seconds, room });
  }
}
