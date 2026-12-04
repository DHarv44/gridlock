// The bars' keno screens (world/tables.ts spots whose game is 'keno'; the rules, games/keno.ts). Each
// screen draws on its own clock, every so often (TableSpec.keno.every), whether anyone's playing or
// not: the same twenty numbers for everyone in the bar. Walk up and buy a ticket: one to ten spots,
// a bet a draw, a run of draws, all paid for up front. It plays the draws that follow, paying out
// each one as it's drawn, wherever you are by then; one ticket on a screen at a time. Everyone is
// told when a screen draws (and how every screen stands when they join).
import { TABLES } from '../../../shared/packs';
import { kenoCaught, kenoDraw, kenoPay, kenoSpots, type KenoSpec } from '../../../shared/games/keno';
import type { KenoView, S2C } from '../../../shared/protocol';
import type { TableSpot } from '../../../shared/world/tables';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from './barSeats';

const REACH = 3.2;
/** How long a draw takes to come out on the screen (s): twenty balls (client game/kenoState.ts BALL_MS). */
const REVEAL_S = 20 * 0.45 + 0.5;

interface Ticket { spots: number[]; bet: number; draws: number; left: number; won: number; last?: { game: number; caught: number; paid: number } }
interface Screen { spot: TableSpot; spec: KenoSpec; game: number; drawn: number[]; at: number; tickets: Map<number, Ticket> }

export type KenoOp = { op: string; table?: number; k?: number[]; n?: number; m?: number };

export class KenoScreens {
  private screens = new Map<number, Screen>();
  /** Winnings waiting for the draw to finish coming out on the screens. */
  private owed: { id: number; due: number; paid: number; text: string }[] = [];

  constructor(private w: World, private save: (pl: Player) => void) {
    // Every screen starts somewhere in its cycle, so the bars don't all draw at once.
    for (const spot of w.city.tables) {
      const spec = TABLES[spot.spec];
      if (spec.game !== 'keno' || !spec.keno) continue;
      const first = kenoDraw(() => w.rng.next());
      this.screens.set(spot.id, { spot, spec: spec.keno, game: 1 + Math.floor(w.rng.next() * 9000), drawn: first, at: w.time - w.rng.next() * spec.keno.every, tickets: new Map() });
    }
  }

  /** Is this message a keno screen's? */
  wants = (m: { op: string }): boolean => m.op.startsWith('kn');

  /** At the screen, or anywhere in the bar it's in. */
  private near(pl: Player, spot: TableSpot): boolean {
    const p = this.w.peds.get(pl.pid);
    if (!p || p.dead || p.vehicle) return false;
    const room = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior]?.room;
    if (room && p.body.x > room.x0 && p.body.x < room.x1 && p.body.y > room.y0 && p.body.y < room.y1) return true;
    return Math.hypot(p.body.x - spot.at.x, p.body.y - spot.at.y) <= REACH;
  }

  handle(pl: Player, msg: KenoOp): void {
    const say = (t: string, kind: 'warn' | 'money' = 'warn') => this.w.notify(kind, t, pl);
    const s = this.screens.get(Number(msg.table));
    if (!s || msg.op !== 'knBuy') return;
    if (!this.near(pl, s.spot)) { say('Walk up to the keno screen first.'); return; }
    const had = s.tickets.get(pl.id);
    if (had && had.left > 0) { say(`Your ticket's still got ${had.left} draw${had.left === 1 ? '' : 's'} to go.`); return; }
    const spots = kenoSpots(msg.k), bet = Number(msg.n), draws = Number(msg.m);
    if (!spots) { say('Mark one to ten numbers.'); return; }
    if (!s.spec.bets.includes(bet) || !s.spec.draws.includes(draws)) return;
    const cost = bet * draws;
    if (pl.cash + pl.bank < cost) { say(`That ticket's $${cost}. You haven't got it.`); return; }
    take(pl, cost);
    this.save(pl);
    s.tickets.set(pl.id, { spots, bet, draws, left: draws, won: 0 });
    say(`Keno: ${spots.length} spot${spots.length === 1 ? '' : 's'}, $${bet} a draw for ${draws} draw${draws === 1 ? '' : 's'}. $${cost}.`, 'money');
    this.sendOne(pl, s);
  }

  update(): void {
    for (const s of this.screens.values()) {
      if (this.w.time - s.at < s.spec.every) continue;
      s.at = this.w.time;
      s.game++;
      s.drawn = kenoDraw(() => this.w.rng.next());
      for (const [id, t] of s.tickets) {
        const pl = this.w.players.get(id);
        if (!pl) { s.tickets.delete(id); continue; }
        if (t.left <= 0) continue;
        t.left--;
        const caught = kenoCaught(t.spots, s.drawn), paid = kenoPay(s.spec, t.spots.length, caught, t.bet);
        t.last = { game: s.game, caught, paid };
        t.won += paid;
        // Paid once the balls are all out on the screen (not before the last one's shown).
        if (paid > 0) this.owed.push({ id, due: this.w.time + REVEAL_S, paid, text: `Keno game ${s.game}: caught ${caught} of ${t.spots.length}. You win $${paid.toLocaleString('en-US')}.` });
      }
      this.sendAll(s);
    }
    for (const o of [...this.owed]) {
      if (this.w.time < o.due) continue;
      this.owed.splice(this.owed.indexOf(o), 1);
      const pl = this.w.players.get(o.id);
      if (!pl) continue;
      this.w.earn(pl, o.paid);
      this.w.notify('money', o.text, pl);
      this.save(pl);
    }
  }

  private view(s: Screen, pl: Player): KenoView {
    const t = s.tickets.get(pl.id);
    return {
      game: s.game, drawn: s.drawn, next: Math.max(0, s.spec.every - (this.w.time - s.at)),
      ticket: t ? { spots: t.spots, bet: t.bet, draws: t.draws, left: t.left, won: t.won, ...(t.last ? { last: t.last } : {}) } : null,
    };
  }

  private sendOne(pl: Player, s: Screen): void { pl.send({ t: 'keno', table: s.spot.id, v: this.view(s, pl) } satisfies S2C); }
  private sendAll(s: Screen): void { for (const pl of this.w.players.values()) this.sendOne(pl, s); }

  /** Every screen, to someone just in. */
  sendTo(pl: Player): void { for (const s of this.screens.values()) this.sendOne(pl, s); }
}
