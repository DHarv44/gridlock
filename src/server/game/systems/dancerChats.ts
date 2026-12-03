// Dancers between dances: now and then one waiting her turn in the wings (systems/stageRota.ts), or
// else one who steps down off the stage, goes over to talk, to a customer sat round the stage or to
// a player in the club. She stands with them a while, facing them, then goes back. To a player she
// says hello as she gets there (her archetype's `talker` lines, as face to face: systems/faceTalk.ts).
// Like the customers' lap dances (systems/lapDances.ts), it happens in clubs someone's in to see it,
// and one dancer always stays up on the stage.
import { CALLS } from '../../../shared/packs';
import type { Interior } from '../../../shared/world/interiors';
import { roomAt } from '../ai/doors';
import type { Ped, Player } from '../entities';
import { talk } from '../missions/talk';
import type { World } from '../world';
import type { LapDances } from './lapDances';
import { waiting } from './stageRota';

type Post = NonNullable<NonNullable<Ped['ai']>['post']>;
interface Chat { dancer: Ped; home: Post; post: Post; with: Ped; pl?: Player; room: Interior; until: number; there: boolean; said?: boolean }

/** How often each club with someone in it looks at a dancer going over (s), and the odds. */
const LOOK_S = 7, ODDS = 0.3;
/** The odds it's you she comes to, when you're there to come to. */
const YOU = 0.4;
/** How long she stays (s). */
const STAY: [number, number] = [10, 18];
/** A player she's been over to doesn't get another visit for this long (s). */
const GAP = 75;
/** Where she stands: beside a seated customer (m to the side, m forward), or this far from you. */
const SIDE = 0.65, AHEAD = 0.3, NEAR = 0.9;
/** You've moved this far from her spot: she follows (in the club) or gives up (out of it). */
const FOLLOW = 1.8;
/** What they're doing, for the inspect panel (game/activity.ts). */
const GOING = 'Going over to a customer', CHATTING = 'Chatting with a customer', HEARING = 'Chatting with a dancer';

export class DancerChats {
  private chats: Chat[] = [];
  private lookT = 0;
  private lastVisit = new WeakMap<Player, number>();

  constructor(private w: World, private laps: LapDances) {}

  update(dt: number): void {
    const w = this.w;
    for (const c of this.chats) if (this.over(c)) this.end(c); else this.keep(c);
    this.chats = this.chats.filter((c) => c.until >= 0);
    if ((this.lookT -= dt) > 0) return;
    this.lookT = LOOK_S;
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      const room = p && !p.vehicle && !p.dead ? roomAt(w, p.body.x, p.body.y) : undefined;
      if (!room || this.chats.some((c) => c.room === room) || !w.rng.chance(ODDS)) continue;
      // One waiting for her turn on stage, or else one up there, if she isn't the last.
      const off = waiting(w, room).filter((q) => !this.laps.busy(q)), ready = this.ready(room);
      const pool = off.length ? off : ready.length >= 2 ? ready : [];
      if (!pool.length) continue;
      const dancer = w.rng.pick(pool);
      const you = !this.laps.busy(p!) && w.time >= (this.lastVisit.get(pl) ?? -Infinity) + GAP;
      if (you && w.rng.chance(YOU)) { this.start(dancer, p!, room, pl); continue; }
      const seated = this.inRoom(room, (q) => q.ai?.post?.pose === 'sit' && !q.ai.post.doing && !this.laps.busy(q));
      if (seated.length) this.start(dancer, w.rng.pick(seated), room);
    }
  }

  /** Whether a ped is in a chat with a dancer now. */
  busy(p: Ped): boolean { return this.chats.some((c) => c.dancer === p || c.with === p); }

  /** Dancers at their spots on the stage, free to step down. */
  private ready(room: Interior): Ped[] {
    return this.inRoom(room, (q) => {
      const post = q.ai?.post;
      return !!post && (post.pose === 'dance' || post.pose === 'pole') && (q.ai!.task === 'stand' || q.ai!.task === 'guard') &&
        Math.hypot(q.body.x - post.x, q.body.y - post.y) < 0.6 && !this.laps.busy(q);
    });
  }

  private inRoom(room: Interior, keep: (q: Ped) => boolean): Ped[] {
    const r = room.room, out: Ped[] = [];
    for (const q of this.w.peds.values()) {
      if (q.dead || q.player || !q.ai || q.vehicle || q.body.x < r.x0 || q.body.x > r.x1 || q.body.y < r.y0 || q.body.y > r.y1) continue;
      if (keep(q)) out.push(q);
    }
    return out;
  }

  private start(dancer: Ped, other: Ped, room: Interior, pl?: Player): void {
    const home = dancer.ai!.post!;
    const post: Post = { ...this.spot(dancer, other, !!pl), doing: GOING, exact: true };
    dancer.ai!.post = post;
    if (!pl && other.ai?.post && !other.ai.post.doing) other.ai.post.doing = HEARING;
    if (pl) this.lastVisit.set(pl, this.w.time);
    this.chats.push({ dancer, home, post, with: other, pl, room, until: this.w.time + this.w.rng.range(STAY[0], STAY[1]), there: false });
  }

  /** Beside a seated customer, at the front; a player, just short of them on her side. */
  private spot(dancer: Ped, other: Ped, you: boolean): { x: number; y: number; angle: number } {
    let x: number, y: number;
    if (you) {
      const dx = dancer.body.x - other.body.x, dy = dancer.body.y - other.body.y, d = Math.hypot(dx, dy) || 1;
      x = other.body.x + (dx / d) * NEAR; y = other.body.y + (dy / d) * NEAR;
    } else {
      const a = other.ai?.post?.angle ?? other.sitAt?.angle ?? other.body.angle;
      // The side nearer her, so she doesn't walk round them.
      const s = Math.sin(a) * (dancer.body.x - other.body.x) - Math.cos(a) * (dancer.body.y - other.body.y) > 0 ? 1 : -1;
      x = other.body.x + Math.cos(a) * AHEAD + Math.sin(a) * SIDE * s;
      y = other.body.y + Math.sin(a) * AHEAD - Math.cos(a) * SIDE * s;
    }
    return { x, y, angle: Math.atan2(other.body.y - y, other.body.x - x) };
  }

  /** Time's up, either of them hurt or gone, she's been scared off or sent elsewhere, they've left. */
  private over(c: Chat): boolean {
    const w = this.w, d = c.dancer, o = c.with;
    if (!w.peds.has(d.id) || !w.peds.has(o.id) || d.dead || o.dead || d.down > 0 || o.down > 0 || o.vehicle) return true;
    if (d.ai?.post !== c.post || w.time > c.until) return true;
    // Talking with you face to face (E) is still talking; anything else is being scared off.
    if (d.ai.task !== 'stand' && d.ai.task !== 'guard' && d.ai.task !== 'chat') return true;
    if (c.pl) return roomAt(w, o.body.x, o.body.y) !== c.room;
    return o.ai?.task !== 'stand' && o.ai?.task !== 'guard';
  }

  /** On her way, there (says hello to a player), facing them; after a player who's moved off. */
  private keep(c: Chat): void {
    const d = c.dancer, o = c.with, w = this.w;
    if (c.pl && Math.hypot(o.body.x - c.post.x, o.body.y - c.post.y) > FOLLOW) {
      Object.assign(c.post, this.spot(d, o, true));
      c.there = false;
      c.post.doing = GOING;
    }
    c.post.angle = Math.atan2(o.body.y - c.post.y, o.body.x - c.post.x);
    if (c.there || Math.hypot(d.body.x - c.post.x, d.body.y - c.post.y) > 0.7) return;
    c.there = true;
    c.post.doing = CHATTING;
    const who = d.spec.talker;
    if (c.pl && !c.said && who && CALLS[who]?.greet && w.time > (c.pl.talkT ?? -Infinity)) {
      c.said = true;
      c.pl.talkT = w.time + 2;
      talk(w, c.pl, 'face', [[who, 'greet']], d.id);
    }
  }

  private end(c: Chat): void {
    const d = c.dancer, o = c.with;
    if (d.ai?.post === c.post) d.ai.post = c.home;
    if (o.ai?.post?.doing === HEARING) delete o.ai.post.doing;
    c.until = -1;
  }
}
