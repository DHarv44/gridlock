// A dancer plays to whoever's making it rain on her (systems/makeItRain.ts): she comes over to the
// edge of the stage nearest them (off her pole too) and dances facing them, turning as they move,
// and goes back to her spot a few seconds after the last bills land. Not while she's giving a lap
// dance (systems/lapDances.ts), whose spot is already in front of someone.
import { roomAt } from '../ai/doors';
import type { Ped } from '../entities';
import type { World } from '../world';

type Post = NonNullable<NonNullable<Ped['ai']>['post']>;
interface Play { dancer: Ped; fan: Ped; home: Post; post: Post; until: number }

/** Seconds she keeps playing to them after a throw. */
const STAY = 7;
/** How far in from the stage's edge she dances (m), and the furthest from her own spot she comes. */
const INSET = 0.5, REACH = 2.2;
/** They've walked off: she goes back. */
const GONE = 8;

const plays = new WeakMap<World, Play[]>();

/** Bills from `fan` landed on `dancer`: she plays to them (or keeps on, a little longer). */
export function playTo(w: World, dancer: Ped, fan: Ped): void {
  const list = plays.get(w) ?? [];
  plays.set(w, list);
  const on = list.find((p) => p.dancer === dancer);
  if (on) { on.fan = fan; on.until = w.time + STAY; return; }
  const home = dancer.ai?.post;
  if (!home || (home.pose !== 'dance' && home.pose !== 'pole')) return;
  if (dancer.ai!.task !== 'stand' && dancer.ai!.task !== 'guard') return;
  const spot = edgeToward(w, home, fan);
  const post: Post = { x: spot.x, y: spot.y, angle: Math.atan2(fan.body.y - spot.y, fan.body.x - spot.x), pose: 'lap', doing: 'Dancing for a customer' };
  dancer.ai!.post = post;
  list.push({ dancer, fan, home, post, until: w.time + STAY });
}

/** The point on her stage nearest them (kept a little in from its edge, and not too far from her spot). */
function edgeToward(w: World, home: Post, fan: Ped): { x: number; y: number } {
  const room = roomAt(w, home.x, home.y);
  const stage = room?.props.find((p) => p.kind === 'stage' && home.x >= p.rect.x0 && home.x <= p.rect.x1 && home.y >= p.rect.y0 && home.y <= p.rect.y1)?.rect;
  if (!stage) return { x: home.x, y: home.y };
  const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  let x = clamp(fan.body.x, stage.x0 + INSET, stage.x1 - INSET), y = clamp(fan.body.y, stage.y0 + INSET, stage.y1 - INSET);
  const d = Math.hypot(x - home.x, y - home.y);
  if (d > REACH) { x = home.x + ((x - home.x) * REACH) / d; y = home.y + ((y - home.y) * REACH) / d; }
  return { x, y };
}

/** Each tick: keep facing them; back to her spot when it's over, they've gone, or she's been scared off. */
export function updateRainPlay(w: World): void {
  const list = plays.get(w);
  if (!list?.length) return;
  plays.set(w, list.filter((p) => {
    const d = p.dancer, f = p.fan;
    const mine = d.ai?.post === p.post;
    const over = !w.peds.has(d.id) || d.dead || !mine || w.time > p.until || !w.peds.has(f.id) || f.dead ||
      f.vehicle || Math.hypot(f.body.x - d.body.x, f.body.y - d.body.y) > GONE;
    if (over) { if (mine) d.ai!.post = p.home; return false; }
    p.post.angle = Math.atan2(f.body.y - p.post.y, f.body.x - p.post.x);
    return true;
  }));
}
