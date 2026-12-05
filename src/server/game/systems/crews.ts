// Crews: players in a room banding together. Every other player in the room is in your phone's
// contacts; from there you ask one to join your crew, and they say yes or no on their phone. A crew
// is named for nobody: it's the players in it. Saying yes to another crew leaves yours; a crew down
// to one player is no crew. Crews are kept by who the players are (their save key, a character or a
// guest's name), not their seat in the room, and saved with the room: leaving the room or the
// server restarting doesn't break one up, and crewmates who aren't here show on the phone as away.
import type { S2C } from '../../../shared/protocol';
import type { Player } from '../entities';
import type { World } from '../world';

/** How long an ask stands, and how soon the same player can ask the same player again (ms). */
const ASK_LASTS = 120_000, ASK_AGAIN = 15_000;

/** Saved: [member's key, crew id, member's name]. */
export type SavedCrew = [string, string, string];

/** A contacts row: [player id (negative: a crewmate who's away), name, color, in your crew, asked you]. */
type Row = [number, string, string, number, number];
const AWAY = '#8a8f98';

export class Crews {
  /** Member's key → crew id (absent: in no crew). */
  private crewOf = new Map<string, string>();
  /** Member's key → the name they last played under (for when they're away). */
  private names = new Map<string, string>();
  /** Asked player id → (asking player id → when it was asked). Asks aren't saved. */
  private asks = new Map<number, Map<number, number>>();
  private nextId = 1;
  /** Membership changed (the room saves). */
  onChange: () => void = () => {};

  constructor(private w: World, saved: SavedCrew[] = []) {
    for (const [key, crew, name] of saved) {
      if (typeof key !== 'string' || typeof crew !== 'string') continue;
      this.crewOf.set(key, crew);
      this.names.set(key, String(name ?? ''));
      this.nextId = Math.max(this.nextId, Number(crew.slice(1)) + 1 || 0);
    }
    // A crew saved with one member (shouldn't happen) is no crew.
    for (const crew of new Set(this.crewOf.values())) this.prune(crew);
  }

  save(): SavedCrew[] { return [...this.crewOf].map(([key, crew]) => [key, crew, this.names.get(key) ?? '']); }

  /** Whether two players are in the same crew. */
  together(a: Player, b: Player): boolean {
    const c = this.crewOf.get(a.ownerKey);
    return c !== undefined && c === this.crewOf.get(b.ownerKey);
  }

  handle(pl: Player, op: string, id: number): void {
    const other = this.w.players.get(id);
    if (op === 'leave') { this.leave(pl); this.sendAll(); this.onChange(); return; }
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
    let crew = this.crewOf.get(from.ownerKey);
    if (crew === undefined) { crew = `c${this.nextId++}`; this.crewOf.set(from.ownerKey, crew); }
    this.names.set(from.ownerKey, from.name);
    this.quit(pl);
    this.crewOf.set(pl.ownerKey, crew);
    this.names.set(pl.ownerKey, pl.name);
    for (const m of this.here(crew)) w.notify('info', m === pl ? `You're in ${from.name}'s crew.` : `${pl.name} joined your crew.`, m);
    this.sendAll();
    this.onChange();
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

  /** A character started over (server/startOver.ts): out of their crew, quietly. */
  release(key: string): void {
    const crew = this.crewOf.get(key);
    if (crew === undefined) return;
    this.crewOf.delete(key);
    this.names.delete(key);
    this.prune(crew);
    this.onChange();
  }

  /** Leaves their crew on purpose: they're told, and so are the crewmates who are here. */
  private leave(pl: Player): void {
    const crew = this.crewOf.get(pl.ownerKey);
    if (crew === undefined) return;
    this.w.notify('info', 'You left the crew.', pl);
    for (const m of this.here(crew)) if (m !== pl) this.w.notify('info', `${pl.name} left your crew.`, m);
    this.quit(pl);
  }

  /** Out of their crew, quietly (joining another). */
  private quit(pl: Player): void {
    const crew = this.crewOf.get(pl.ownerKey);
    if (crew === undefined) return;
    this.crewOf.delete(pl.ownerKey);
    this.names.delete(pl.ownerKey);
    this.prune(crew);
  }

  /** One member left is no crew. */
  private prune(crew: string): void {
    const keys = this.keys(crew);
    if (keys.length === 1) { this.crewOf.delete(keys[0]); this.names.delete(keys[0]); }
  }

  private keys(crew: string): string[] { return [...this.crewOf].filter(([, c]) => c === crew).map(([k]) => k); }

  /** A player's crewmates who are in the room (none if they're in no crew). */
  mates(pl: Player): Player[] {
    const crew = this.crewOf.get(pl.ownerKey);
    return crew === undefined ? [] : this.here(crew).filter((p) => p !== pl);
  }

  /** The crew's members who are in the room. */
  private here(crew: string): Player[] {
    return [...this.w.players.values()].filter((p) => this.crewOf.get(p.ownerKey) === crew);
  }

  /** A player joined the room: everyone's contacts gain them (and a crewmate's back). */
  joined(pl: Player): void {
    if (this.crewOf.has(pl.ownerKey) && this.names.get(pl.ownerKey) !== pl.name) { this.names.set(pl.ownerKey, pl.name); this.onChange(); }
    this.sendAll();
  }

  /** A player left the room (call before they're taken out of it): their asks go, their crew stays. */
  gone(pl: Player): void {
    this.asks.delete(pl.id);
    for (const theirs of this.asks.values()) theirs.delete(pl.id);
  }

  /** Everyone's contacts (after the room's players change). */
  sendAll(): void { for (const p of this.w.players.values()) this.send(p); }

  private send(pl: Player): void {
    const asked = this.asks.get(pl.id), now = Date.now();
    const list: Row[] = [...this.w.players.values()].filter((o) => o !== pl).map((o): Row => {
      const at = asked?.get(o.id);
      return [o.id, o.name, o.color, this.together(pl, o) ? 1 : 0, at !== undefined && now - at < ASK_LASTS ? 1 : 0];
    });
    const crew = this.crewOf.get(pl.ownerKey);
    if (crew !== undefined) {
      const inRoom = new Set([...this.w.players.values()].map((p) => p.ownerKey));
      this.keys(crew).filter((k) => !inRoom.has(k)).forEach((k, i) => list.push([-1 - i, this.names.get(k) || 'Crewmate', AWAY, 1, 0]));
    }
    pl.send({ t: 'crew', list } satisfies S2C);
  }
}
