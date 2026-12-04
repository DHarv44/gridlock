// Moving out: a tenancy's over (moved out, evicted: rentals.ts), or a home or property was sold to
// the market or another player (housing.ts sell, sellow.ts transfer). Bought is owned
// (docs/INVENTORY.md): what the player kept there, in its stash and set down in its rooms, goes into
// their safe deposit box, opened at any bank (items/stashes.ts), never left where they can't get at
// it. And the word for a player who's away waits for them: a note or a text when they next join.
import type { SavedProfile } from '../persist';
import type { Player } from './entities';
import type { HousingMarket } from './housing';
import type { Thing } from './items/gear';
import type { Placements } from './items/placements';
import type { Stashes } from './items/stashes';
import { textTo } from './missions/cell';
import type { World } from './world';

export class MovingOut {
  /** Someone's deposit box or room changed: their bag view and save, and the room's save. */
  onChange: (key: string) => void = () => {};

  constructor(private w: World, private stashes: Stashes, private placements: Placements,
    private housing: HousingMarket | undefined, private profiles: () => Record<string, SavedProfile>) {}

  private online(key: string): Player | undefined { for (const pl of this.w.players.values()) if (pl.ownerKey === key) return pl; return undefined; }

  /** Tells a player something now, or when they next join. */
  tell(key: string, note: string): void {
    const pl = this.online(key);
    if (pl) this.w.notify('info', note, pl);
    else { const p = this.profiles()[key]; if (p) (p.notes ??= []).push(note); }
  }

  /** Texts a player now, or when they next join. */
  text(key: string, from: string, body: string): void {
    const pl = this.online(key);
    if (pl) textTo(pl, from, body);
    else { const p = this.profiles()[key]; if (p) (p.texts ??= []).push([from, body]); }
  }

  /** Texts that waited for them, as they join (room.ts join tells them the notes). */
  deliver(pl: Player, p: SavedProfile | undefined): void {
    for (const [from, body] of p?.texts ?? []) textTo(pl, from, body);
    if (p) delete p.texts;
  }

  /** `key` no longer lives at or owns a place: its stash (`stash`) and what they set down on its lot
   *  go into their deposit box. Things others stood on theirs go into those players' boxes. */
  vacate(key: string, stash: string, lot: number, where: string): void {
    const boxes = new Map<string, Thing[]>();
    const add = (owner: string, t: Thing) => (boxes.get(owner) ?? boxes.set(owner, []).get(owner)!).push(t);
    for (const t of this.stashes.takeAll(stash)) add(key, t);
    // Another home of theirs in the same building shares its rooms: those things stay.
    if (!(this.housing?.homesOf(key) ?? []).some((h) => h.lot === lot)) for (const { owner, t } of this.placements.clearOn(key, lot)) add(owner, t);
    for (const [owner, things] of boxes) {
      this.stashes.deposit(owner, things);
      const n = things.length, s = n === 1 ? '' : 's';
      const are = n === 1 ? 'is' : 'are';
      this.tell(owner, owner === key
        ? `You're out of ${where}: ${n} thing${s} you kept there ${are} in your safe deposit box, at any bank.`
        : `${n} thing${s} you'd set down at someone else's place ${are} in your safe deposit box, at any bank.`);
      this.onChange(owner);
    }
  }
}
