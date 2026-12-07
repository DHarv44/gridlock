// Travelers killing time airside (world/terminalLayout.ts). While someone's near a terminal its gate
// seats and its bar are part taken by people waiting for flights, sat down: its zone's own mix of
// people, the lawful left out. Each stays a while, then gets up, walks to a gate's door and is gone
// (boarding); now and then someone new comes through security and takes a free seat. With nobody
// near, they're all gone and the next visit fills it afresh (it's roofed over till you're in it).
import { PEDS, ZONES } from '../../../shared/packs';
import type { Interior, Spot } from '../../../shared/world/interiors';
import { sitSpots } from '../../../shared/world/seats';
import type { Ped } from '../entities';
import { npcObserved } from './streamIn';
import { removePed, spawnPed } from '../factory';
import { setTask } from '../ai/tasks';
import type { World } from '../world';

/** How near someone must be (m, from the terminal's middle, past half its length) for it to fill. */
const NEAR = 160;
/** The share of the gates' seats and of the bar's taken. */
const GATES = 0.3, BAR = 0.55;
/** How long each sits (s), and at most how often someone new comes through security (s). */
const STAY: [number, number] = [240, 900], ARRIVE = 25;
/** How often it looks (s); close enough to a gate's door (m) to have boarded. */
const LOOK = 1, BOARDED = 1.2;
const WAITING = 'Waiting for a flight', DRINKING = 'Killing time before a flight', BOARDING = 'Going to the gate';

interface Traveller { ped: Ped; seat: Spot; until: number; leaving?: Spot }
interface Terminal {
  room: Interior; mid: { x: number; y: number }; reach: number;
  gates: Spot[]; bar: Spot[]; mix: { arch: number; weight: number }[];
  travellers: Traveller[]; filled: boolean; nextArrive: number;
}

const inside = (r: { x0: number; y0: number; x1: number; y1: number }, s: Spot) => s.x > r.x0 && s.x < r.x1 && s.y > r.y0 && s.y < r.y1;

export class AirportTravellers {
  private terms: Terminal[] = [];
  private lookT = 0;

  constructor(private w: World) {
    for (const room of w.city.interiors) {
      const t = room.terminal;
      if (!t) continue;
      const seats = sitSpots(room).filter((s) => inside(t.airside, s));
      const zone = ZONES[w.city.lots[room.place.lot].zone];
      const mix = (zone?.peds ?? []).map((p) => ({ arch: PEDS.findIndex((a) => a.id === p.id), weight: p.weight }))
        .filter((m) => m.arch >= 0 && PEDS[m.arch].behaviour === 'civilian');
      const r = room.room;
      this.terms.push({
        room, mid: { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }, reach: NEAR + Math.max(r.x1 - r.x0, r.y1 - r.y0) / 2,
        gates: seats.filter((s) => !inside(t.bar, s)), bar: seats.filter((s) => inside(t.bar, s)), mix,
        travellers: [], filled: false, nextArrive: 0,
      });
    }
  }

  update(dt: number): void {
    if (!this.terms.length || (this.lookT -= dt) > 0) return;
    this.lookT = LOOK;
    for (const t of this.terms) this.tick(t);
  }

  private tick(t: Terminal): void {
    const w = this.w;
    let near = false;
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      if (p && Math.hypot(p.body.x - t.mid.x, p.body.y - t.mid.y) < t.reach) { near = true; break; }
    }
    // Anyone hurt, scared off or gone is no longer ours (the town's to clear away).
    t.travellers = t.travellers.filter((tr) => {
      const p = tr.ped, ok = w.peds.has(p.id) && !p.dead && p.down <= 0 && p.ai?.task === 'stand';
      if (!ok && w.peds.has(p.id)) p.persistent = false;
      return ok;
    });
    if (!near) {
      t.travellers = t.travellers.filter(({ ped }) => {
        if (npcObserved(w, ped.body.x, ped.body.y)) return true;
        removePed(w, ped);
        return false;
      });
      t.filled = t.travellers.length > 0;
      return;
    }
    // Up and off to a gate when their time's up; gone through its door.
    t.travellers = t.travellers.filter((tr) => {
      const p = tr.ped;
      if (!tr.leaving && w.time > tr.until && t.room.terminal) {
        tr.leaving = nearest(t.room.terminal.gates, p.body.x, p.body.y);
        if (tr.leaving) { p.sitAt = undefined; p.ai!.post = { x: tr.leaving.x, y: tr.leaving.y, angle: tr.leaving.angle, doing: BOARDING }; }
      }
      if (tr.leaving && Math.hypot(p.body.x - tr.leaving.x, p.body.y - tr.leaving.y) < BOARDED) { removePed(w, p); return false; }
      return true;
    });
    // The first look fills it (unseen, under its roof); after, one through security at a time.
    const want = (seats: Spot[], share: number) => Math.round(seats.length * share) - t.travellers.filter((tr) => !tr.leaving && seats.includes(tr.seat)).length;
    if (!t.filled) {
      for (const [seats, share] of [[t.gates, GATES], [t.bar, BAR]] as const) {
        for (let n = want(seats, share); n > 0; n--) this.seat(t, seats, true);
      }
      t.filled = true;
      t.nextArrive = w.time + ARRIVE;
    } else if (w.time >= t.nextArrive) {
      t.nextArrive = w.time + ARRIVE * (0.5 + w.rng.next());
      const bar = want(t.bar, BAR), gates = want(t.gates, GATES);
      if (bar > 0 || gates > 0) this.seat(t, bar >= gates ? t.bar : t.gates, false);
    }
  }

  /** Someone at a free seat of `seats`: sat there already, or coming through security to it. */
  private seat(t: Terminal, seats: Spot[], there: boolean): void {
    const w = this.w, entry = t.room.terminal?.entry;
    const taken = new Set(t.travellers.map((tr) => tr.seat));
    const free = seats.filter((s) => {
      if (taken.has(s)) return false;
      let clear = true;
      w.pedsNear(s.x, s.y, 0.5, () => { clear = false; });
      return clear;
    });
    if (!free.length || !t.mix.length || (!there && !entry)) return;
    const seat = free[Math.floor(w.rng.next() * free.length)];
    const total = t.mix.reduce((s, m) => s + m.weight, 0);
    let r = w.rng.next() * total, arch = t.mix[0].arch;
    for (const m of t.mix) { if ((r -= m.weight) < 0) { arch = m.arch; break; } }
    const from = there ? seat : entry!;
    const p = spawnPed(w, arch, from.x, from.y, from.angle);
    p.persistent = true;
    setTask(p, 'stand');
    p.ai!.post = { x: seat.x, y: seat.y, angle: seat.angle, pose: 'sit', doing: t.bar.includes(seat) ? DRINKING : WAITING };
    t.travellers.push({ ped: p, seat, until: w.time + STAY[0] + w.rng.next() * (STAY[1] - STAY[0]) });
  }
}

function nearest(spots: Spot[], x: number, y: number): Spot | undefined {
  let best: Spot | undefined, bd = Infinity;
  for (const s of spots) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
