// Pool, darts and shuffleboard in the bars (world/tables.ts spots whose TableSpec game is one of them): one
// match to a table. Pool and shuffleboard are two sides: sit down and you're waiting; take on one of
// the regulars (a ped who comes over to play), or wait for another player to walk up and challenge
// you. Darts is one to six: the first to step up picks the game and its rules; other players step up
// and regulars are called over until the host starts it (on your own, it's practice, for nothing).
// Each side puts the stake in and the winner takes the pot. Walk away mid-match and your seat's held
// on the turn clock (barClock.ts); forfeit and it's lost (at darts the rest play on without you). The
// rules are shared (games/poolGames.ts, games/dartsGame.ts, games/shuffleRules.ts), the pool table's
// physics too: the server plays each shot out, and every screen replays it (client hud/poolCanvas.ts).
import { TABLES } from '../../../shared/packs';
import type { TableSpot } from '../../../shared/world/tables';
import type { S2C } from '../../../shared/protocol';
import type { Player } from '../entities';
import { isPoolKind } from '../../../shared/games/poolGames';
import type { PoolKind } from '../../../shared/games/poolRules';
import { DARTS_RULES, isDartsMode, MAX_DARTS_PLAYERS } from '../../../shared/games/dartsGame';
import { type DartsFormat, formatOf, ONE_LEG } from '../../../shared/games/dartsMatch';
import { DARTS_OPTS, type DartsMode, type DartsOpt } from '../../../shared/games/dartsTypes';
import { gainSkill, XP } from './barSkill';
import type { World } from '../world';
import { type BarGame, type BarMatch, type BarSide, newGame, playerMove, stepAi, winnerOf } from './barPlay';
import { dartsDrop, dartsVariant } from './barDarts';
import { barView, callRegular, isPlayer, pruneSides, regularsGo, take } from './barSeats';
import { shuffleHand } from './barShuffle';
import { comeBack, holding, stepAway, tickClock } from './barClock';

const REACH = 3.2;
export const BAR_GAMES = new Set(['pool', 'darts', 'shuffleboard']);
const $ = (n: number) => `$${n.toLocaleString('en-US')}`;
/** What the first to sit down chose: the pool game; the darts game and its rules (none sent: its usual ones). */
interface Choice { variant: PoolKind; mode: DartsMode; opts?: DartsOpt[]; format: DartsFormat }

export class BarGames {
  private matches = new Map<number, BarMatch>();

  constructor(private w: World, private save: (pl: Player) => void) {}

  /** Is this message for a bar game? By the table it names: a seat held at the pool table stays
   *  held while you sit down to cards in the same bar. One naming none (an older client): the bar
   *  match you're in, unless you've stepped away from it (then only sitting back down or forfeiting). */
  wants(pl: Player, m: { op: string; table?: number }): boolean {
    const spot = m.table === undefined ? undefined : this.w.city.tables[Number(m.table)];
    if (spot) return BAR_GAMES.has(TABLES[spot.spec].game);
    const mine = m.op === 'sit' ? undefined : this.matchOf(pl);
    return !!mine && (!mine.sides.find((s) => s.pl === pl.id)?.away || m.op === 'back' || m.op === 'forfeit');
  }

  inUse = (table: number): boolean => this.matches.has(table);

  private matchOf(pl: Player): BarMatch | undefined {
    for (const m of this.matches.values()) if (m.sides.some((s) => s.pl === pl.id)) return m;
    return undefined;
  }

  handle(pl: Player, msg: { op: string; table?: number; n?: number; m?: number; k?: number[]; s?: string; f?: number[] }): void {
    const say = (t: string) => this.w.notify('warn', t, pl);
    const mine = this.matchOf(pl);
    if (msg.op === 'sit') {
      const opts = msg.k?.map((i) => DARTS_OPTS[i]).filter((o): o is DartsOpt => !!o), mode = isDartsMode(msg.s) ? msg.s : '501';
      const err = this.sit(pl, Number(msg.table), Number(msg.n ?? 0), { variant: isPoolKind(msg.s) ? msg.s : '8ball', mode, opts, format: DARTS_RULES[mode].legs ? formatOf(msg.f) : ONE_LEG });
      if (err) say(err);
      return;
    }
    if (!mine) return;
    const seat = mine.sides.findIndex((s) => s.pl === pl.id), side = mine.sides[seat], p = this.w.peds.get(pl.pid);
    // Getting up mid-match steps away (the seat's held); forfeiting's leaving for good.
    if (msg.op === 'leave') { if (!stepAway(this.w, mine, seat)) this.leave(pl); return; }
    if (msg.op === 'forfeit') { this.leave(pl); return; }
    if (msg.op === 'back') { if (p && !p.dead && !p.vehicle && this.near(p, mine.spot)) comeBack(mine, seat); else say('Get closer.'); return; }
    if (side.away) return;
    if (msg.op === 'regular') { const err = this.playRegular(pl, mine); if (err) say(err); return; }
    if (msg.op === 'start') { const err = this.startDarts(pl, mine); if (err) say(err); return; }
    if (msg.op === 'again') { const err = this.again(mine, seat); if (err) say(err); return; }
    if (msg.op === 'hand') { shuffleHand(mine, seat, msg); return; }
    const err = playerMove(this.w, mine, seat, msg);
    if (err) say(err); else side.missed = 0;
    mine.dirty = true;
  }

  /** Near enough to play: by the table, or anywhere in the bar it's in (the tables are open whenever
   *  the bar is: the counter's hours are the bar staff's, not the pool table's). */
  private near(p: { body: { x: number; y: number } }, spot: TableSpot, slack = 0): boolean {
    const room = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior]?.room;
    if (room && p.body.x > room.x0 - slack && p.body.x < room.x1 + slack && p.body.y > room.y0 - slack && p.body.y < room.y1 + slack) return true;
    return Math.min(...[spot.at, ...spot.seats].map((s) => Math.hypot(p.body.x - s.x, p.body.y - s.y))) <= REACH + slack;
  }

  /** Can `pl` play at this table now: nobody there, one player waiting for a challenger, or (darts) a
   *  game still gathering players with room for one more. */
  private open(id: number, pl: Player): boolean {
    const m = this.matches.get(id);
    if (!m) return true;
    if (m.sides.some((s) => s.pl === pl.id) || !m.waiting || !m.sides.some(isPlayer)) return false;
    return m.game === 'darts' ? m.sides.length < MAX_DARTS_PLAYERS : m.sides.length === 1;
  }

  /** The table to play at: the one asked for, or (it's taken) another of the same game in the same
   *  room, someone waiting for a challenger first, then a free one. */
  private pick(id: number, pl: Player): number {
    if (this.open(id, pl)) return id;
    const spot = this.w.city.tables[id];
    if (spot.interior === undefined) return id;
    const game = TABLES[spot.spec].game;
    const others = this.w.city.tables.filter((t) => t.id !== id && t.interior === spot.interior && TABLES[t.spec].game === game && this.open(t.id, pl));
    return (others.find((t) => this.matches.has(t.id)) ?? others[0])?.id ?? id;
  }

  /** Sit down (or step up): the game and its rules are the first one's to choose; the rest play them. */
  private sit(pl: Player, asked: number, stake: number, choice: Choice): string | null {
    const w = this.w, p = w.peds.get(pl.pid);
    if (!w.city.tables[asked] || !p || p.dead || p.vehicle) return null;
    if (!this.near(p, w.city.tables[asked])) return 'Get closer.';
    // A match held at another bar game is given up for this one, and you're told so.
    const held = this.matchOf(pl);
    if (held) this.leave(pl, holding(held) && held.spot.id !== asked ? `You forfeit your ${held.game} match to play here.` : undefined);
    const id = this.pick(asked, pl), spot = w.city.tables[id];
    const spec = TABLES[spot.spec], game = spec.game as BarGame;
    const m = this.matches.get(id);
    if (m) {
      if (!this.open(id, pl)) return game === 'darts' ? 'Someone\'s on the oche. Wait for the game to finish.' : game === 'shuffleboard' ? 'The shuffleboard\'s in use. Wait for the game to finish.' : 'Every table here is in use. Wait for a game to finish.';
      if (pl.cash + pl.bank < m.stake) return `It's ${$(m.stake)} a game here.`;
      if (game === 'darts') {
        // Another at the board: in when the host starts it.
        m.sides.push({ pl: pl.id, name: pl.name, skill: 0 });
        for (const s of m.sides) { const o = s.pl !== undefined && s.pl !== pl.id ? w.players.get(s.pl) : undefined; if (o) w.notify('info', `${pl.name} steps up to the oche.`, o); }
        m.dirty = true;
        return null;
      }
      // A challenge: someone's waiting here on their own.
      const host = m.sides[0], hostPl = host.pl !== undefined ? w.players.get(host.pl) : undefined;
      if (!hostPl) return null;
      if (hostPl.cash + hostPl.bank < m.stake) return `${host.name} can't cover the stake.`;
      m.sides.push({ pl: pl.id, name: pl.name, skill: 0 });
      w.notify('info', `${pl.name} takes you on for ${$(m.stake)}.`, hostPl);
      this.start(m, 0);
      return null;
    }
    const [lo, hi] = spec.stakes;
    this.matches.set(id, {
      spot, spec, game, variant: choice.variant, dartsMode: choice.mode, dartsOpts: choice.opts ?? DARTS_RULES[choice.mode].defaults, dartsFormat: choice.format,
      sides: [{ pl: pl.id, name: pl.name, skill: 0 }],
      stake: Math.max(lo, Math.min(hi, Math.round(stake || lo))), pot: 0, wins: [], waiting: true, over: false, winner: -1,
      shot: null, shotId: 0, busyUntil: 0, dirty: true, log: [], again: new Set(),
    });
    p.body.vx = 0; p.body.vy = 0;
    return null;
  }

  /** Take on a regular: one of the table's comes over and matches your stake (at darts, joins the
   *  players gathering at the board). */
  private playRegular(pl: Player, m: BarMatch): string | null {
    const darts = m.game === 'darts';
    if (!m.waiting || m.sides.length >= (darts ? MAX_DARTS_PLAYERS : 2)) return null;
    if (pl.cash + pl.bank < m.stake) return `You need ${$(m.stake)} to play.`;
    callRegular(this.w, m);
    if (darts) m.dirty = true;
    else this.start(m, this.w.rng.next() < 0.5 ? 0 : 1);
    return null;
  }

  /** Darts: the host starts the game with whoever's stepped up (on your own: practice, for nothing). */
  private startDarts(pl: Player, m: BarMatch): string | null {
    if (m.game !== 'darts' || !m.waiting) return null;
    const host = m.sides.find(isPlayer);
    if (host?.pl !== pl.id) return `${host?.name ?? 'The host'} starts the game.`;
    const R = DARTS_RULES[m.dartsMode];
    if (m.sides.length < R.min) return `${R.name} needs at least ${R.min} players. Call a regular over.`;
    m.practice = m.sides.length === 1;
    if (!m.practice) {
      for (const s of m.sides) {
        const who = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
        if (who && who.cash + who.bank < m.stake) return `${who.id === pl.id ? 'You' : who.name} can't cover the stake.`;
      }
    }
    this.start(m, Math.floor(this.w.rng.next() * m.sides.length));
    return null;
  }

  /** Stakes in (not practicing), a fresh rack or board, `first` to break or throw. */
  private start(m: BarMatch, first: number): void {
    const free = !!m.practice;
    for (const s of m.sides) {
      const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
      if (pl && !free) { take(pl, m.stake); this.save(pl); }
    }
    m.pot = free ? 0 : m.stake * m.sides.length;
    m.waiting = false; m.over = false; m.winner = -1; m.again.clear();
    newGame(this.w, m, first);
    const nm = m.sides.map((s) => s.name);
    m.log.push(free ? `${nm[0]} practices: ${dartsVariant(m)}.` : m.game === 'darts' ? `${dartsVariant(m)}: ${nm.join(', ')}. ${$(m.stake)} each.` : `${nm[0]} v ${nm[1]}, ${$(m.stake)} a side.`);
    m.busyUntil = this.w.time + 1;
    m.dirty = true;
  }

  /** Play again: everyone says so (a regular always does); the loser goes first at darts and
   *  shuffleboard (the winner has the hammer; at darts with more, the next along), the winner breaks at pool. */
  private again(m: BarMatch, seat: number): string | null {
    if (!m.over || (m.game !== 'darts' && m.sides.length < 2)) return null;
    const free = m.game === 'darts' && m.sides.length === 1;
    for (const s of m.sides) {
      const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
      if (pl && !free && pl.cash + pl.bank < m.stake) return `${pl.id === m.sides[seat].pl ? 'You' : pl.name} can't cover another game.`;
    }
    m.again.add(seat);
    m.sides.forEach((s, i) => { if (s.pl === undefined) m.again.add(i); });
    if (m.again.size < m.sides.length) { m.dirty = true; return null; }
    const won = m.winner, n = m.sides.length;
    m.practice = free;
    this.start(m, m.game === 'pool' ? won : m.game === 'shuffleboard' || n === 2 ? 1 - won : n === 1 ? 0 : ((m.dartsTally?.first ?? 0) + 1) % n);
    return null;
  }

  /** A match won: the pot to the winner. */
  private settle(m: BarMatch): void {
    const winner = winnerOf(m);
    if (winner < 0 || m.over) return;
    m.over = true; m.winner = winner; m.wins[winner] = (m.wins[winner] ?? 0) + 1;
    // A game played out: XP at it for every player, more for the winner (practice: just for playing).
    m.sides.forEach((side, i) => {
      const who = side.pl !== undefined ? this.w.players.get(side.pl) : undefined;
      if (who) { gainSkill(this.w, who, m.game, i === winner && !m.practice ? XP.gameWon : XP.gamePlayed); this.save(who); }
    });
    const s = m.sides[winner], pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
    if (pl && m.pot) { this.w.earn(pl, m.pot); this.w.notify('money', `You win ${$(m.pot)}.`, pl); this.save(pl); }
    m.log.push(m.practice ? 'Practice over.' : `${s.name} wins ${$(m.pot)}.`);
    m.pot = 0;
    // Anyone who walked away is gone for good.
    if (m.sides.some((x) => x.gone)) pruneSides(m, (x) => !x.gone);
  }

  /** Get up for good: mid-match that's a forfeit (another player at the table takes the pot and waits
   *  on; at darts the rest play on). */
  leave(pl: Player, why?: string): void {
    const m = this.matchOf(pl);
    if (!m) return;
    pl.send({ t: 'table', v: null, id: m.spot.id } satisfies S2C);
    if (why) this.w.notify('info', why, pl);
    this.drop(m, m.sides.findIndex((s) => s.pl === pl.id), pl.name);
  }

  /** A player gone from the table (walked off, or left the game). */
  private drop(m: BarMatch, seat: number, name: string): void {
    if (m.game === 'darts') { this.dropDarts(m, seat, name); return; }
    const other = m.sides[1 - seat], otherPl = other?.pl !== undefined ? this.w.players.get(other.pl) : undefined;
    if (!m.waiting && !m.over && other) {
      m.log.push(`${name} forfeits.`);
      if (otherPl && m.pot) { this.w.earn(otherPl, m.pot); this.w.notify('money', `${name} forfeits. The ${$(m.pot)} pot is yours.`, otherPl); this.save(otherPl); }
    }
    regularsGo(this.w, m);
    if (otherPl) {
      // The one still there waits on for the next challenger.
      Object.assign(m, { sides: [other], wins: [], waiting: true, over: false, winner: -1, pot: 0, pool: undefined, darts: undefined, shuffle: undefined, shot: null, slide: null, hand: null, dirty: true });
      m.again.clear();
    } else this.matches.delete(m.spot.id);
  }

  /** Darts: mid-game, out of it (their stake stays in the pot); otherwise off the board's list. */
  private dropDarts(m: BarMatch, seat: number, name: string): void {
    const side = m.sides[seat];
    if (!side) return;
    if (!m.waiting && !m.over && !m.practice && m.darts && m.darts.winner < 0) {
      m.log.push(`${name} forfeits.`);
      side.gone = true; side.pl = undefined;
      dartsDrop(m, seat);
    } else pruneSides(m, (s) => s !== side);
    if (!m.sides.some(isPlayer)) { regularsGo(this.w, m); this.matches.delete(m.spot.id); return; }
    m.dirty = true;
  }

  update(): void {
    for (const m of [...this.matches.values()]) {
      // Anyone who's wandered off (or died) mid-match has stepped away; otherwise (or once it's over,
      // or they've left the game) they've left the table.
      for (const s of [...m.sides]) {
        if (s.pl === undefined) continue;
        const pl = this.w.players.get(s.pl), p = pl ? this.w.peds.get(pl.pid) : undefined;
        if (!pl) { this.drop(m, m.sides.indexOf(s), s.name); if (!this.matches.has(m.spot.id)) break; continue; }
        const off = !p || p.dead || p.vehicle || !this.near(p, m.spot, 2);
        if ((off || (s.away && !holding(m))) && !stepAway(this.w, m, m.sides.indexOf(s))) this.leave(pl);
      }
      if (!this.matches.has(m.spot.id)) continue;
      // Once the shot's stopped rolling (or the dart's in): the result, or the next move.
      if (!m.waiting && !m.over && this.w.time >= m.busyUntil) {
        if (winnerOf(m) >= 0) { this.settle(m); m.dirty = true; }
        else if (stepAi(this.w, m)) m.dirty = true;
      }
      // A player's turn on the clock: passed over when it runs out, the match forfeit after too many.
      const out = tickClock(this.w, m), outPl = m.sides[out]?.pl;
      if (outPl !== undefined) { const pl = this.w.players.get(outPl); if (pl) this.leave(pl, 'Too many turns missed: you forfeit the match.'); if (!this.matches.has(m.spot.id)) continue; }
      // The screens show "busy" until it's done.
      if (m.busyUntil > 0 && this.w.time >= m.busyUntil && !m.waiting) { m.busyUntil = 0; m.dirty = true; }
      if (!m.dirty) continue;
      m.dirty = false;
      m.sides.forEach((s, i) => {
        const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
        if (pl) pl.send({ t: 'table', v: barView(this.w, m, i) } satisfies S2C);
      });
    }
  }
}

export type { BarSide };
