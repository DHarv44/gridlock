// Crews: players in a room banding together. Every other player in the room is in your phone's
// contacts; from there you ask one to join your crew, and they say yes or no on their phone. A crew
// is named for nobody: it's the players in it (its id is the first one's). Saying yes to another
// crew leaves yours; a crew down to one player is no crew. Nothing is saved: it lasts the session.
import type { S2C } from '../../../shared/protocol';
import type { Player } from '../entities';
import type { World } from '../world';

/** How long an ask stands, and how soon the same player can ask the same player again (ms). */
const ASK_LASTS = 120_000, ASK_AGAIN = 15_000;

export class Crews {
  /** Player id → crew id (absent: in no crew). */
  private crewOf = new Map<number, number>();
  /** Asked player id → (asking player id → when it was asked). */
  private asks = new Map<number, Map<number, number>>();

  constructor(private w: World) {}

  /** Whether two players are in the same crew. */
  together(a: Player, b: Player): boolean {
    const c = this.crewOf.get(a.id);
    return c !== undefined && c === this.crewOf.get(b.id);
  }

  handle(pl: Player, op: string, id: number): void {
    const other = this.w.players.get(id);
    if (op === 'leave') { this.leave(pl, true); this.sendAll(); return; }
    if (!other || other === pl) return;
    if (op === 'invite') this.invite(pl, other);
    else if (op === 'accept') this.accept(pl, other);
    else if (op === 'decline') this.decline(pl, other);
  }

  private invite(pl: Player, to: Player): void {
    const w = this.w;
    if (this.together(pl, to)) { w.notify('info', `${to.name} is already in your crew.`, pl); return; }
    const theirs = this.asks.get(to.id) ?? new Map<number, number>();
    const now = Date.now(), at = theirs.get(pl.id);
    if (at !== undefined && now - at < ASK_AGAIN) { w.notify('info', `You've just asked ${to.name}.`, pl); return; }
    theirs.set(pl.id, now);
    this.asks.set(to.id, theirs);
    w.notify('info', `Asked ${to.name} to join your crew.`, pl);
    to.send({ t: 'crewAsk', from: pl.id, name: pl.name } satisfies S2C);
    this.send(to);
  }

  private accept(pl: Player, from: Player): void {
    const w = this.w;
    if (!this.take(pl, from)) { w.notify('info', `${from.name}'s offer has run out.`, pl); this.send(pl); return; }
    if (this.together(pl, from)) { this.send(pl); return; }
    const crew = this.crewOf.get(from.id) ?? from.id;
    this.crewOf.set(from.id, crew);
    this.leave(pl, false);
    this.crewOf.set(pl.id, crew);
    for (const m of this.members(crew)) w.notify('info', m === pl ? `You're in ${from.name}'s crew.` : `${pl.name} joined your crew.`, m);
    this.sendAll();
  }

  private decline(pl: Player, from: Player): void {
    if (this.take(pl, from)) this.w.notify('info', `${pl.name} turned down your crew.`, from);
    this.send(pl);
  }

  /** Removes the ask `from` made of `pl`; whether it was there and still standing. */
  private take(pl: Player, from: Player): boolean {
    const theirs = this.asks.get(pl.id), at = theirs?.get(from.id);
    theirs?.delete(from.id);
    return at !== undefined && Date.now() - at < ASK_LASTS;
  }

  /** Out of their crew (`say`: told so, and the rest told they've gone); one left is no crew. */
  private leave(pl: Player, say: boolean): void {
    const crew = this.crewOf.get(pl.id);
    if (crew === undefined) return;
    this.crewOf.delete(pl.id);
    const rest = this.members(crew);
    if (say) {
      this.w.notify('info', 'You left the crew.', pl);
      for (const m of rest) this.w.notify('info', `${pl.name} left your crew.`, m);
    }
    if (rest.length === 1) this.crewOf.delete(rest[0].id);
  }

  private members(crew: number): Player[] {
    return [...this.w.players.values()].filter((p) => this.crewOf.get(p.id) === crew);
  }

  /** A player joined the room: everyone's contacts gain them. */
  joined(): void { this.sendAll(); }

  /** A player left the room (call before they're taken out of it). */
  gone(pl: Player): void {
    const crew = this.crewOf.get(pl.id);
    if (crew !== undefined) for (const m of this.members(crew)) if (m !== pl) this.w.notify('info', `${pl.name} left your crew.`, m);
    this.leave(pl, false);
    this.asks.delete(pl.id);
    for (const theirs of this.asks.values()) theirs.delete(pl.id);
  }

  /** Everyone's contacts (after the room's players change). */
  sendAll(): void { for (const p of this.w.players.values()) this.send(p); }

  private send(pl: Player): void {
    const asked = this.asks.get(pl.id), now = Date.now();
    const list = [...this.w.players.values()].filter((o) => o !== pl).map((o): [number, string, string, number, number] => {
      const at = asked?.get(o.id);
      return [o.id, o.name, o.color, this.together(pl, o) ? 1 : 0, at !== undefined && now - at < ASK_LASTS ? 1 : 0];
    });
    pl.send({ t: 'crew', list } satisfies S2C);
  }
}
