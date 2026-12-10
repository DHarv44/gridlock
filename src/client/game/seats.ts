// Seats you can take (server: systems/seating.ts): on foot by a free chair, stool, desk chair, couch
// or booth in a walk-in place (any floor), or a park or zoo bench, E sits you down; sitting, E gets you up.
import { EK, PF } from '../../shared/protocol';
import type { City } from '../../shared/world/cityTypes';
import type { Interior } from '../../shared/world/interiors';
import { roomsNear } from '../roomIndex';
import { outdoorSeatsNear, type SeatRoom, seatRoomAt, spotsIn } from '../../shared/world/seats';
import type { EntityStore } from '../net/entities';
import { useSeatCity } from '../render/pedPoses';

/** A little inside the server's reach (SIT_REACH), so a press it accepts. */
const REACH = 1.2;
/** Someone this near a seat has it (the server's TAKEN). */
const TAKEN = 0.45;

export class SeatPrompt {
  /** What E does now: sit, stand, or nothing. */
  verb: 'sit' | 'stand' | null = null;
  private room: SeatRoom | undefined;

  constructor(private city: City, private store: EntityStore) { useSeatCity(city); }

  /** Where you're sat (as the server has you, facing the seat's way), or null on your feet. */
  seated(pid: number): { x: number; y: number; angle: number; room?: Interior } | null {
    const me = this.store.all.get(pid);
    if (!me || !(me.data[6] & PF.sit)) return null;
    const room = this.roomAt(me.x, me.y);
    return { x: me.x, y: me.y, angle: me.angle, ...(room ? { room } : {}) };
  }

  /** The walk-in room (ground floor) a point's in, if any. */
  roomAt(x: number, y: number): Interior | undefined {
    const all = this.city.interiors;
    for (const k of roomsNear(all, x, y)) {
      const q = all[k].room;
      if (x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1) return all[k];
    }
    return undefined;
  }

  /** Every HUD tick on foot: the prompt for sitting down or getting up, or null. */
  find(own: { pid: number; x: number; y: number }): string | null {
    this.verb = null;
    const me = this.store.all.get(own.pid);
    if (me && me.data[6] & PF.sit) { this.verb = 'stand'; return 'Stand up'; }
    const r = this.room?.room;
    if (!r || own.x <= r.x0 || own.x >= r.x1 || own.y <= r.y0 || own.y >= r.y1) this.room = seatRoomAt(this.city, own.x, own.y);
    // In the room (any floor); out of doors, the park and zoo benches (world/parkLayout.ts).
    const spots = this.room ? spotsIn(this.room) : outdoorSeatsNear(this.city, own.x, own.y, REACH);
    for (const s of spots) {
      if (Math.hypot(s.x - own.x, s.y - own.y) > REACH) continue;
      let taken = false;
      for (const e of this.store.all.values()) {
        if (e.kind === EK.Ped && e.id !== own.pid && !(e.data[6] & PF.dead) && Math.hypot(e.x - s.x, e.y - s.y) < TAKEN) { taken = true; break; }
      }
      if (!taken) { this.verb = 'sit'; return 'Sit'; }
    }
    return null;
  }
}
