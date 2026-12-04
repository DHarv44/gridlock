// The arcades' cabinets (world/tables.ts spots whose game is 'arcade', each running one of
// shared/arcade's games). A coin buys a play: the server hands back the game's seed and remembers the
// play; when it's over your score comes back with it. A score the game couldn't have made in the time
// it ran isn't taken. Each cabinet keeps its high-score table for the whole server (three-letter
// initials, best ten), saved with the room; a new top score pays the cabinet's second stake and is
// news on everyone's phone. The arcade's owner takes half the coins (into its safe).
import { TABLES } from '../../../shared/packs';
import { arcadeGame } from '../../../shared/arcade';
import { type ArcadeRow, BOARD_ROWS, cleanInitials, placeOf, seedRows } from '../../../shared/arcade/types';
import type { S2C } from '../../../shared/protocol';
import type { TableSpot } from '../../../shared/world/tables';
import { textTo } from '../missions/cell';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from './barSeats';

/** How near a cabinet you play it (m). */
const REACH = 2.4;
/** The owner's share of the coins. */
const OWNER_SHARE = 0.5;
/** Slack on a score's time check (points), for the last moments before the score was sent. */
const SLACK = 1500;
/** How long a two-player cabinet waits for a second player after the first coin (ms). */
const JOIN_MS = 9000;

export interface SavedBoard { table: number; game: string; rows: ArcadeRow[] }
export type ArcadeOp = { op: string; table?: number; n?: number; m?: number; s?: string };

interface Play { table: number; id: number; at: number }

export class Arcades {
  private boards = new Map<number, ArcadeRow[]>();
  private plays = new Map<string, Play>();
  /** Two-player cabinets with a coin in, waiting a moment for a second player. */
  private waits = new Map<number, { pl: Player; play: Play; seed: number; until: number }>();
  /** Two-player games going on, by cabinet: the first player and the one who joined. */
  private pairs = new Map<number, Player[]>();
  private seq = 1;

  constructor(private w: World, private save: (pl: Player) => void, private owners: Map<number, string>,
    private till: (propId: number, dollars: number) => void, saved: SavedBoard[] = []) {
    for (const b of saved) {
      // A cabinet that's been given another game since starts its table afresh.
      const spot = w.city.tables[b.table];
      if (spot && TABLES[spot.spec]?.cabinet === b.game) this.boards.set(b.table, b.rows.slice(0, BOARD_ROWS));
    }
  }

  wants = (m: { op: string }): boolean => m.op.startsWith('arc');

  /** A cabinet's table: what's been played, else what it came with. */
  board(spot: TableSpot): ArcadeRow[] {
    const had = this.boards.get(spot.id);
    if (had) return had;
    const g = arcadeGame(TABLES[spot.spec].cabinet);
    return g ? seedRows(g) : [];
  }

  private near(pl: Player, spot: TableSpot): boolean {
    const p = this.w.peds.get(pl.pid);
    return !!p && !p.dead && !p.vehicle && Math.hypot(p.body.x - spot.at.x, p.body.y - spot.at.y) <= REACH;
  }

  private arcadeOf(spot: TableSpot): { id: number; name: string } | null {
    const it = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior];
    return it ? { id: it.place.id, name: it.place.name.split(',')[0] } : null;
  }

  handle(pl: Player, msg: ArcadeOp): void {
    const say = (t: string, kind: 'warn' | 'money' = 'warn') => this.w.notify(kind, t, pl);
    const spot = this.w.city.tables[Number(msg.table)];
    const spec = spot && TABLES[spot.spec];
    const game = arcadeGame(spec?.cabinet);
    if (!spot || spec?.game !== 'arcade' || !game) return;
    if (msg.op === 'arcCoin' || msg.op === 'arcJoin') {
      if (!this.near(pl, spot)) { say('Walk up to the machine first.'); return; }
      const open = this.waits.get(spot.id);
      if (msg.op === 'arcJoin' && (!open || open.pl === pl || Date.now() > open.until)) { say('Too late: that game\'s started.'); return; }
      if (msg.op === 'arcCoin' && (open || this.pairs.has(spot.id))) { say('Someone\'s playing this one.'); return; }
      const cost = spec.stakes[0];
      if (pl.cash + pl.bank < cost) { say(`It takes $${cost}. You haven't got it.`); return; }
      take(pl, cost);
      this.save(pl);
      this.owe(spot, cost * OWNER_SHARE);
      const play: Play = { table: spot.id, id: this.seq++, at: Date.now() };
      this.plays.set(pl.ownerKey, play);
      if (open) {
        // The second player's in: both start the same game, side by side.
        this.waits.delete(spot.id);
        this.pairs.set(spot.id, [open.pl, pl]);
        open.play.at = Date.now();
        open.pl.send({ t: 'arcPlay', table: spot.id, play: open.play.id, seed: open.seed, pair: true, side: 0 } satisfies S2C);
        pl.send({ t: 'arcPlay', table: spot.id, play: play.id, seed: open.seed, pair: true, side: 1 } satisfies S2C);
        this.broadcast({ t: 'arcOpen', table: spot.id, open: false });
        return;
      }
      // (Not the world's own dice: a play mustn't change what happens in the street.)
      const seed = Math.floor(Math.random() * 0x7fffffff);
      if (game.players === 2) {
        // A few seconds for someone beside you to join in.
        this.waits.set(spot.id, { pl, play, seed, until: Date.now() + JOIN_MS });
        pl.send({ t: 'arcPlay', table: spot.id, play: play.id, seed, wait: true } satisfies S2C);
        this.broadcast({ t: 'arcOpen', table: spot.id, open: true });
        return;
      }
      pl.send({ t: 'arcPlay', table: spot.id, play: play.id, seed } satisfies S2C);
    } else if (msg.op === 'arcGo') {
      // Nobody joined (or the player didn't wait): one player.
      const open = this.waits.get(spot.id);
      if (!open || open.pl !== pl) return;
      this.waits.delete(spot.id);
      open.play.at = Date.now();
      pl.send({ t: 'arcPlay', table: spot.id, play: open.play.id, seed: open.seed, pair: false, side: 0 } satisfies S2C);
      this.broadcast({ t: 'arcOpen', table: spot.id, open: false });
    } else if (msg.op === 'arcIn') {
      // A two-player game's inputs, on to the other player.
      const pair = this.pairs.get(spot.id), other = pair?.find((p) => p !== pl);
      if (!pair?.includes(pl) || !other || typeof msg.s !== 'string' || msg.s.length > 120) return;
      other.send({ t: 'arcIn', table: spot.id, n: Math.floor(Number(msg.n)), s: msg.s } satisfies S2C);
    } else if (msg.op === 'arcLeave') {
      this.leaveTable(pl, spot.id);
    } else if (msg.op === 'arcScore') {
      const play = this.plays.get(pl.ownerKey);
      if (!play || play.id !== Number(msg.n) || play.table !== spot.id) return;
      this.plays.delete(pl.ownerKey);
      this.leaveTable(pl, spot.id);
      const score = Math.floor(Number(msg.m));
      if (!Number.isFinite(score) || score <= 0) return;
      const secs = (Date.now() - play.at) / 1000;
      if (score > game.maxPerSec * secs + SLACK) { say('TILT. The machine didn\'t take that score.'); return; }
      this.enter(pl, spot, score, cleanInitials(msg.s ?? '') || initialsOf(pl.name));
    }
  }

  /** A finished game's score onto the cabinet's table, if it makes it. */
  private enter(pl: Player, spot: TableSpot, score: number, initials: string): void {
    const rows = [...this.board(spot)];
    const at = placeOf(rows, score);
    if (at < 0) return;
    const top = rows[0]?.s ?? 0;
    rows.splice(at, 0, { n: initials, s: score, by: pl.name });
    this.boards.set(spot.id, rows.slice(0, BOARD_ROWS));
    const spec = TABLES[spot.spec], name = arcadeGame(spec.cabinet)?.name ?? spec.name;
    if (at === 0 && score > top) {
      const prize = spec.stakes[1];
      if (prize > 0) {
        pl.cash += prize;
        this.save(pl);
        this.w.notify('money', `New top score on ${name}! The arcade pays $${prize}.`, pl);
      }
      const place = this.arcadeOf(spot)?.name ?? 'the arcade';
      for (const p of this.w.players.values()) {
        textTo(p, place, `${p === pl ? 'You' : pl.name} just set a new top score on ${name}: ${initials.trim()} ${score.toLocaleString('en-US')}.`);
      }
    } else this.w.notify('money', `${name}: your ${score.toLocaleString('en-US')} is number ${at + 1} on the table.`, pl);
    this.send(spot.id);
  }

  /** A player walking away from a cabinet (or the server): their two-player partner plays on alone. */
  private leaveTable(pl: Player, table: number): void {
    const open = this.waits.get(table);
    if (open?.pl === pl) { this.waits.delete(table); this.broadcast({ t: 'arcOpen', table, open: false }); }
    const pair = this.pairs.get(table);
    if (!pair?.includes(pl)) return;
    this.pairs.delete(table);
    for (const p of pair) if (p !== pl) p.send({ t: 'arcIn', table, n: 0, s: '', gone: true } satisfies S2C);
  }

  leave(pl: Player): void {
    for (const [table, w] of [...this.waits]) if (w.pl === pl) this.leaveTable(pl, table);
    for (const [table, pair] of [...this.pairs]) if (pair.includes(pl)) this.leaveTable(pl, table);
  }

  private broadcast(m: S2C): void { for (const pl of this.w.players.values()) pl.send(m); }

  private send(table: number): void {
    const spot = this.w.city.tables[table];
    if (!spot) return;
    const m: S2C = { t: 'arcade', table, rows: this.board(spot) };
    for (const pl of this.w.players.values()) pl.send(m);
  }

  /** A player joining: every table that's been played. */
  sendTo(pl: Player): void {
    for (const [table, rows] of this.boards) pl.send({ t: 'arcade', table, rows } satisfies S2C);
  }

  /** The owner's share of a coin, into the arcade's safe a whole dollar at a time. */
  private owe(spot: TableSpot, dollars: number): void {
    const it = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior];
    if (!it?.property || !this.owners.has(it.place.id)) return;
    const due = (this.owed.get(it.place.id) ?? 0) + dollars, whole = Math.floor(due);
    if (whole > 0) this.till(it.place.id, whole);
    this.owed.set(it.place.id, due - whole);
  }
  private owed = new Map<number, number>();

  saved(): SavedBoard[] {
    return [...this.boards].map(([table, rows]) => ({ table, game: TABLES[this.w.city.tables[table].spec].cabinet ?? '', rows }));
  }
}

/** Initials from a name, when none were put in: its first three letters. */
const initialsOf = (name: string) => cleanInitials(name.replace(/[^A-Za-z0-9]/g, '')) || 'AAA';
