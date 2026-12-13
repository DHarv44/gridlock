// Market days on the town squares (world/market.ts): when a square's market opens, its stalls go up
// (solid, the world's 'market' layer of placed boxes) and each is a post on the city's roster
// (serviceRoster.ts addPost) held by a resident from the census, a market trader for the day, who
// walks in and stands behind their table; when it closes the stalls come down and the posts go
// (dropPost: back to what they did before). Inspecting one shows "Name · Market trader".
import { npcObserved } from './streamIn';
import { vacatePost } from './vacatePost';
import { SQUARES } from '../../../shared/packs';
import { Mode } from '../../../shared/protocol';
import type { Player } from '../entities';
import { buyStock } from '../items/shop';
import { MARKET_REACH, marketCounters, marketBoxes, marketOn, marketSquares, marketState, type MarketSquare } from '../../../shared/world/market';
import { stallKeeper } from '../../../shared/world/stalls';
import { setTask } from '../ai/tasks';
import { removePed } from '../factory';
import type { World } from '../world';

const keyOf = (k: number) => `market/${k}`;
/** The trade the stalls' holders take up for the day (professions.ts). */
export const TRADER = 'market_trader';

export class Market {
  private state: string | null = null;
  private rostered = false;
  private at = -1;
  private hiring: { lot: number; key: string; start: number; square: number }[] = [];
  /** Each stall's holder in the world, by `lot/key`. */
  private peds = new Map<string, number>();

  constructor(private w: World) {}

  /** About once a second: the stalls up or down as the hour says, their holders at their tables. */
  update(): void {
    const w = this.w;
    if (w.time - this.at < 1) {
      this.hireNext();
      return;
    }
    this.at = w.time;
    const squares = marketSquares(w.city);
    if (!squares.length) return;
    const state = marketState(w.city, w.gameDay, w.gameMinutes), roster = !!w.services;
    if (state !== this.state || roster !== this.rostered) {
      this.state = state;
      this.rostered = roster;
      this.sync(squares);
    }
    this.hireNext();
    this.stand(squares);
  }

  /** Whether square `square`'s market is up now. */
  open(square: number): boolean { return marketOn(square, this.w.gameDay, this.w.gameMinutes); }

  buy(pl: Player, counter: number, item: string): string | null {
    const w = this.w, p = w.peds.get(pl.pid);
    if (!p || p.dead || p.vehicle || pl.down || pl.mode !== Mode.Foot) return 'Not now.';
    if (!Number.isSafeInteger(counter) || typeof item !== 'string') return 'Invalid market purchase.';
    const c = marketCounters(w.city)[counter];
    if (!c || !this.open(c.square)) return 'The market is closed.';
    if (Math.hypot(p.body.x - c.x, p.body.y - c.y) > MARKET_REACH) return 'Step up to the table.';
    const trader = w.peds.get(this.peds.get(c.lot + '/' + keyOf(c.pitch)) ?? -1);
    if (!trader || trader.dead || trader.down > 0 || trader.vehicle || trader.ai?.task !== 'stand'
      || Math.hypot(trader.body.x - c.x, trader.body.y - c.y) > MARKET_REACH) return 'The trader is away.';
    return buyStock(w, pl, item, c.tag);
  }

  private sync(squares: MarketSquare[]): void {
    const w = this.w, roster = w.services;
    w.statics.placed.set(marketBoxes(w.city, w.gameDay, w.gameMinutes), 'market');
    this.hiring.length = 0;
    if (!roster) return;
    for (const s of squares) {
      const on = this.open(s.square), spec = SQUARES[s.square].market!;
      s.stalls.forEach((_, k) => {
        if (on) {
          if (!roster.posts.has(s.lot + '/' + keyOf(k))) this.hiring.push({ lot: s.lot, key: keyOf(k), start: spec.open * 60, square: s.square });
          return;
        }
        const id = this.peds.get(s.lot + '/' + keyOf(k)), p = id ? w.peds.get(id) : undefined;
        if (p && !p.dead) roster.release(p);
        this.peds.delete(s.lot + '/' + keyOf(k));
        roster.dropPost(s.lot, keyOf(k));
      });
    }
  }

  /** Put the stalls up together, then staff one per simulation tick. A new hire may need
   *  a household, name and schedule, which used to happen for the whole square on one tick. */
  private hireNext(): void {
    const next = this.hiring.shift();
    if (next && this.open(next.square)) this.w.services?.addPost(next.lot, next.key, TRADER, [next.start], true);
  }

  /** On shift and arrived: behind their table. (Out of everyone's sight, nobody's drawn.) */
  private stand(squares: MarketSquare[]): void {
    const w = this.w, roster = w.services;
    if (!roster) return;
    for (const s of squares) {
      if (!this.open(s.square)) continue;
      s.stalls.forEach((stall, k) => {
        const key = s.lot + '/' + keyOf(k), post = roster.posts.get(key);
        if (!post) return;
        const at = stallKeeper(stall), near = w.nearestPlayerDist2(at.x, at.y);
        let id = this.peds.get(key) ?? 0;
        const p = id ? w.peds.get(id) : undefined;
        if (p && !p.dead && roster.current(post) !== p.resident && p.ai?.task === 'stand') { roster.release(p); this.peds.delete(key); return; }
        if (p?.dead) { if (p.deadT < 120 && near <= 300 * 300) return; vacatePost(w, p); id = 0; }
        if (!p || !w.peds.has(id)) id = 0;
        if (p && !p.dead && near > 300 * 300 && !npcObserved(w, p.body.x, p.body.y)) { removePed(w, p); this.peds.delete(key); return; }
        if (id || near > 220 * 220) { if (!id) this.peds.delete(key); return; }
        const np = roster.take(post, at.x, at.y);
        if (!np) return;
        np.ai!.post = { x: at.x, y: at.y, angle: at.angle };
        setTask(np, 'stand');
        this.peds.set(key, np.id);
      });
    }
  }

  /** The holders standing at their tables now (alive, in the world). */
  traders(): number[] {
    return [...this.peds.values()].filter((id) => { const p = this.w.peds.get(id); return !!p && !p.dead; });
  }
}
