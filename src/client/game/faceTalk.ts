// Talking to people face to face (server: systems/faceTalk.ts, systems/meet.ts): on foot, the
// nearest person you're close to and facing, when they're nearer than any vehicle, is who E talks
// to: anyone at all, though at a shut door you're facing only someone with lines of their own (their
// archetype's `talker`). Their bubbles are drawn over them (hud/talk.ts), their card too (hud/meetCard.ts).
import { CALLERS, CALLS, FACTIONS, PEDS, UNIVERSE } from '../../shared/packs';
import { EK, PF } from '../../shared/protocol';
import type { Talk } from '../hud/talk';
import type { EntityStore, ViewEntity } from '../net/entities';
import { awakened } from './season';
import { isFoe } from './foes';

/** A little inside the server's reach (TALK_REACH), so a press it accepts. */
const REACH = 2.6;
/** A little inside how far a bundle of bills is thrown (server systems/makeItRain.ts). */
const RAIN_REACH = 4.6;
/** Facing someone: within about 65° of straight at them (the cosine). */
const FACING = 0.42;

const talkerOf = (e: ViewEntity): string | undefined => {
  const t = PEDS[e.data[2]]?.talker;
  return t && CALLS[t] ? t : undefined;
};

export class FaceTalk {
  /** Who E would talk to now, or null. */
  private target: ViewEntity | null = null;
  /** Your head's height (bubbles over whoever you're talking with sit at it). */
  private h = 2.9;

  constructor(private store: EntityStore, talk: Talk) {
    talk.locate = (id) => {
      const e = this.store.all.get(id);
      return e ? { x: e.x, h: this.h, y: e.y } : null;
    };
    talk.pedColor = (id) => {
      const e = this.store.all.get(id);
      const f = e && FACTIONS.find((x) => x.id === PEDS[e.data[2]]?.faction);
      return f?.color ?? '#5a6470';
    };
  }

  /** Every HUD tick: who's near enough to talk to (or, a dancer, to make it rain on). Returns the
   *  prompt, or null. `h`: your head. */
  find(own: { pid: number; vid: number; x: number; y: number }, h: number, facing: number, door: boolean): string | null {
    this.h = h;
    this.target = null;
    if (own.vid) return null;
    const fx = Math.cos(facing), fy = Math.sin(facing);
    let best: ViewEntity | null = null, bd = RAIN_REACH, car = Infinity;
    for (const e of this.store.all.values()) {
      const d = Math.hypot(e.x - own.x, e.y - own.y);
      if (e.kind === EK.Veh) { car = Math.min(car, d); continue; }
      if (e.kind !== EK.Ped || e.id === own.pid || d >= bd || e.data[8]) continue;
      const arch = PEDS[e.data[2]];
      // A robot on its side you can help up; anyone else down, not.
      if (e.data[6] & (PF.dead | PF.player | (arch?.rover ? 0 : PF.down))) continue;
      // Nobody aiming at you or fighting you is up for a chat.
      if (e.data[6] & PF.aim || isFoe(e.id)) continue;
      if (arch?.rain) { best = e; bd = d; continue; }
      // Anyone else you talk to close up and facing them (right on top of them, whichever way);
      // at a door you're facing, the door comes first unless they've something to say.
      if (d >= REACH || (d > 0.9 && ((e.x - own.x) * fx + (e.y - own.y) * fy) / d < FACING)) continue;
      if (door && !talkerOf(e) && !arch?.serves && !arch?.rover && arch?.id !== UNIVERSE.salvageStory?.keeper) continue;
      best = e; bd = d;
    }
    // A car nearer is what the action gets you into; but not over a robot you're facing on its side
    // (often knocked over by that car).
    const tipped = !!best && !!PEDS[best.data[2]]?.rover && !!(best.data[6] & PF.down);
    if (!best || (car < bd && !tipped)) return null;
    this.target = best;
    const rain = PEDS[best.data[2]]?.rain;
    if (rain) return `Make it rain · $${rain}`;
    const keeper = UNIVERSE.salvageStory?.keeper;
    if (keeper && PEDS[best.data[2]]?.id === keeper) {
      const name = PEDS[best.data[2]].name;
      return awakened() ? 'Give parcel or talk · ' + name : 'Talk · ' + name;
    }
    if (PEDS[best.data[2]]?.serves) return `Talk · ${PEDS[best.data[2]].name}`;
    if (PEDS[best.data[2]]?.rover) return `${tipped ? 'Help up' : 'Talk'} · ${best.npcName ?? PEDS[best.data[2]].name}`;
    const who = CALLERS.find((c) => c.id === talkerOf(best));
    const name = who?.name ?? best.npcName?.split(' · ')[0];
    return name ? `Talk · ${name}` : 'Talk';
  }

  /** Nobody to talk to this tick (aiming, at a door or counter, not on foot): E mustn't reach
   *  whoever was found last. */
  clear(): null {
    this.target = null;
    return null;
  }

  /** E pressed: the ped to talk to, if there is one. */
  get ped(): number { return this.target?.id ?? 0; }

  /** E pressed at someone who serves their place (a salesman): where they're stood, to find it. */
  get serves(): { x: number; y: number } | null {
    const t = this.target;
    return t && PEDS[t.data[2]]?.serves ? { x: t.x, y: t.y } : null;
  }

  /** E pressed at a dancer: make it rain rather than talk. */
  get rain(): boolean { return !!this.target && !!PEDS[this.target.data[2]]?.rain; }
}
