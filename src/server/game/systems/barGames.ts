// Pool, darts and shuffleboard in the bars (world/tables.ts spots whose TableSpec game is one of them): one
// match to a table, two sides. Sit down and you're waiting: take on one of the regulars (a ped who
// comes over to play), or wait for another player to walk up and challenge you. Each side puts the
// stake in and the winner takes the pot; walk away mid-match and you've forfeited it. The rules are
// shared (games/poolGames.ts: eight-ball or nine-ball, the first to sit chooses; games/darts.ts), the
// pool table's physics too: the server plays each shot out and sends it, and every screen replays the
// same shot (client hud/poolCanvas.ts).
import { PEDS, pedWith, TABLES } from '../../../shared/packs';
import type { TableSpec } from '../../../shared/packs/types';
import type { TableSpot } from '../../../shared/world/tables';
import type { S2C, TableView } from '../../../shared/protocol';
import type { Player } from '../entities';
import { removePed, spawnPed } from '../factory';
import { isPoolKind, POOL_RULES } from '../../../shared/games/poolGames';
import type { PoolKind } from '../../../shared/games/poolRules';
import { gainSkill, knack, XP } from './barSkill';
import { setTask } from '../ai/tasks';
import type { World } from '../world';
import { type BarGame, type BarMatch, type BarSide, newGame, playerMove, poolView, dartsView, saidOf, stepAi, turnOf, winnerOf } from './barPlay';
import { shuffleHand, shuffleView } from './barShuffle';

const REACH = 3.2;
export const BAR_GAMES = new Set(['pool', 'darts', 'shuffleboard']);
/** What a regular's doing at the table, for anyone who looks. */
const DOING: Record<BarGame, string> = { pool: 'Shooting pool', darts: 'Throwing darts', shuffleboard: 'Playing shuffleboard' };

export class BarGames {
  private matches = new Map<number, BarMatch>();

  constructor(private w: World, private save: (pl: Player) => void) {}

  /** Is this message for a bar game (sitting at one, or playing one)? */
  wants(pl: Player, m: { op: string; table?: number }): boolean {
    if (this.matchOf(pl)) return true;
    const spot = m.op === 'sit' ? this.w.city.tables[Number(m.table)] : undefined;
    return !!spot && BAR_GAMES.has(TABLES[spot.spec].game);
  }

  inUse = (table: number): boolean => this.matches.has(table);

  private matchOf(pl: Player): BarMatch | undefined {
    for (const m of this.matches.values()) if (m.sides.some((s) => s.pl === pl.id)) return m;
    return undefined;
  }

  handle(pl: Player, msg: { op: string; table?: number; n?: number; m?: number; k?: number[]; s?: string }): void {
    const say = (t: string) => this.w.notify('warn', t, pl);
    const mine = this.matchOf(pl);
    if (msg.op === 'sit') { const err = this.sit(pl, Number(msg.table), Number(msg.n ?? 0), isPoolKind(msg.s) ? msg.s : '8ball'); if (err) say(err); return; }
    if (!mine) return;
    const seat = mine.sides.findIndex((s) => s.pl === pl.id);
    if (msg.op === 'leave') { this.leave(pl); return; }
    if (msg.op === 'regular') { const err = this.playRegular(pl, mine); if (err) say(err); return; }
    if (msg.op === 'again') { const err = this.again(mine, seat); if (err) say(err); return; }
    if (msg.op === 'hand') { shuffleHand(mine, seat, msg); return; }
    const err = playerMove(this.w, mine, seat, msg);
    if (err) say(err);
    mine.dirty = true;
  }

  /** Near enough to play: by the table, or anywhere in the bar it's in (the tables are open whenever
   *  the bar is: the counter's hours are the bar staff's, not the pool table's). */
  private near(p: { body: { x: number; y: number } }, spot: TableSpot, slack = 0): boolean {
    const room = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior]?.room;
    if (room && p.body.x > room.x0 - slack && p.body.x < room.x1 + slack && p.body.y > room.y0 - slack && p.body.y < room.y1 + slack) return true;
    return Math.min(...[spot.at, ...spot.seats].map((s) => Math.hypot(p.body.x - s.x, p.body.y - s.y))) <= REACH + slack;
  }

  /** Can `pl` play at this table now: nobody there, or one player waiting for a challenger. */
  private open(id: number, pl: Player): boolean {
    const m = this.matches.get(id);
    return !m || (m.waiting && m.sides.length === 1 && m.sides[0].pl !== undefined && m.sides[0].pl !== pl.id);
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

  /** Sit down (`variant`: the pool game, if you're first at the table; a challenger plays the one chosen). */
  private sit(pl: Player, asked: number, stake: number, variant: PoolKind): string | null {
    const w = this.w, p = w.peds.get(pl.pid);
    if (!w.city.tables[asked] || !p || p.dead || p.vehicle) return null;
    if (!this.near(p, w.city.tables[asked])) return 'Get closer.';
    if (this.matchOf(pl)) this.leave(pl);
    const id = this.pick(asked, pl), spot = w.city.tables[id];
    const spec = TABLES[spot.spec];
    const m = this.matches.get(id);
    if (m) {
      // A challenge: someone's waiting here on their own.
      const host = m.sides[0];
      if (!this.open(id, pl)) return TABLES[spot.spec].game === 'darts' ? 'Someone\'s on the oche. Wait for the game to finish.' : TABLES[spot.spec].game === 'shuffleboard' ? 'The shuffleboard\'s in use. Wait for the game to finish.' : 'Every table here is in use. Wait for a game to finish.';
      const hostPl = host.pl !== undefined ? w.players.get(host.pl) : undefined;
      if (!hostPl) return null;
      if (pl.cash + pl.bank < m.stake) return `It's $${m.stake.toLocaleString('en-US')} a game here.`;
      if (hostPl.cash + hostPl.bank < m.stake) return `${host.name} can't cover the stake.`;
      m.sides.push({ pl: pl.id, name: pl.name, skill: 0 });
      this.w.notify('info', `${pl.name} takes you on for $${m.stake.toLocaleString('en-US')}.`, hostPl);
      this.start(m, 0);
      return null;
    }
    const [lo, hi] = spec.stakes;
    this.matches.set(id, {
      spot, spec, game: spec.game as BarGame, variant, sides: [{ pl: pl.id, name: pl.name, skill: 0 }],
      stake: Math.max(lo, Math.min(hi, Math.round(stake || lo))), pot: 0, wins: [0, 0], waiting: true, over: false, winner: -1,
      shot: null, shotId: 0, busyUntil: 0, dirty: true, log: [], again: new Set(),
    });
    p.body.vx = 0; p.body.vy = 0;
    return null;
  }

  /** Take on a regular: one of the table's comes over and matches your stake. */
  private playRegular(pl: Player, m: BarMatch): string | null {
    if (!m.waiting || m.sides.length > 1) return null;
    if (pl.cash + pl.bank < m.stake) return `You need $${m.stake.toLocaleString('en-US')} to play.`;
    const names = m.spec.rivals?.length ? m.spec.rivals : ['Sal'];
    const name = names[Math.floor(this.w.rng.next() * names.length)];
    const at = m.spot.seats[0] ?? m.spot.at;
    const a = pedWith('civilian');
    let ped: number | undefined;
    if (a >= 0 && PEDS[a]) {
      const d = spawnPed(this.w, a, at.x, at.y, at.angle);
      d.persistent = true;
      setTask(d, 'stand');
      d.ai!.post = { x: at.x, y: at.y, angle: at.angle, doing: DOING[m.game] };
      ped = d.id;
    }
    // A shade either side of the table's skill, so the regulars aren't all alike.
    const skill = Math.max(0, Math.min(1, (m.spec.skill ?? 0.5) + (this.w.rng.next() - 0.5) * 0.2));
    m.sides.push({ ped, name, skill });
    this.start(m, this.w.rng.next() < 0.5 ? 0 : 1);
    return null;
  }

  /** Stakes in, a fresh rack or board, `first` to break or throw. */
  private start(m: BarMatch, first: number): void {
    for (const s of m.sides) {
      const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
      if (pl) { take(pl, m.stake); this.save(pl); }
    }
    m.pot = m.stake * 2;
    m.waiting = false; m.over = false; m.winner = -1; m.again.clear();
    newGame(this.w, m, first);
    m.log.push(`${m.sides[0].name} v ${m.sides[1].name}, $${m.stake.toLocaleString('en-US')} a side.`);
    m.busyUntil = this.w.time + 1;
    m.dirty = true;
  }

  /** Play again: both sides say so (a regular always does); the loser goes first at darts and
   *  shuffleboard (the winner has the hammer), the winner breaks at pool. */
  private again(m: BarMatch, seat: number): string | null {
    if (!m.over || m.sides.length < 2) return null;
    for (const s of m.sides) {
      const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
      if (pl && pl.cash + pl.bank < m.stake) return `${pl.id === m.sides[seat].pl ? 'You' : pl.name} can't cover another game.`;
    }
    m.again.add(seat);
    m.sides.forEach((s, i) => { if (s.pl === undefined) m.again.add(i); });
    if (m.again.size < 2) { m.dirty = true; return null; }
    const lastWinner = m.winner;
    this.start(m, m.game === 'pool' ? lastWinner : 1 - lastWinner);
    return null;
  }

  /** A match won: the pot to the winner. */
  private settle(m: BarMatch): void {
    const winner = winnerOf(m);
    if (winner < 0 || m.over) return;
    m.over = true; m.winner = winner; m.wins[winner]++;
    // A game played out: XP at it for both sides, more for the winner.
    m.sides.forEach((side, i) => {
      const who = side.pl !== undefined ? this.w.players.get(side.pl) : undefined;
      if (who) { gainSkill(this.w, who, m.game, i === winner ? XP.gameWon : XP.gamePlayed); this.save(who); }
    });
    const s = m.sides[winner], pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
    if (pl && m.pot) { this.w.earn(pl, m.pot); this.w.notify('money', `You win $${m.pot.toLocaleString('en-US')}.`, pl); this.save(pl); }
    m.log.push(`${s.name} wins $${m.pot.toLocaleString('en-US')}.`);
    m.pot = 0;
  }

  /** Walk away: mid-match that's a forfeit (another player at the table takes the pot and waits on). */
  leave(pl: Player, why?: string): void {
    const m = this.matchOf(pl);
    if (!m) return;
    const seat = m.sides.findIndex((s) => s.pl === pl.id), other = m.sides[1 - seat];
    const otherPl = other?.pl !== undefined ? this.w.players.get(other.pl) : undefined;
    if (!m.waiting && !m.over && other) {
      m.log.push(`${pl.name} walks away.`);
      if (otherPl && m.pot) { this.w.earn(otherPl, m.pot); this.w.notify('money', `${pl.name} walks out. The $${m.pot.toLocaleString('en-US')} pot is yours.`, otherPl); this.save(otherPl); }
    }
    this.dropRegular(m);
    pl.send({ t: 'table', v: null } satisfies S2C);
    if (why) this.w.notify('info', why, pl);
    if (otherPl) {
      // The one still there waits on for the next challenger.
      Object.assign(m, { sides: [other], waiting: true, over: false, winner: -1, pot: 0, pool: undefined, darts: undefined, shuffle: undefined, shot: null, slide: null, hand: null, dirty: true });
      m.again.clear();
    } else this.matches.delete(m.spot.id);
  }

  private dropRegular(m: BarMatch): void {
    for (const s of m.sides) {
      if (s.ped === undefined) continue;
      const d = this.w.peds.get(s.ped);
      if (d && !d.dead) removePed(this.w, d);
      s.ped = undefined;
    }
  }

  update(): void {
    for (const m of [...this.matches.values()]) {
      // Anyone who's wandered off (or died, or left the game) has left the table.
      for (const s of [...m.sides]) {
        if (s.pl === undefined) continue;
        const pl = this.w.players.get(s.pl), p = pl ? this.w.peds.get(pl.pid) : undefined;
        if (!pl) { m.sides = m.sides.filter((x) => x !== s); if (!m.sides.some((x) => x.pl !== undefined)) { this.dropRegular(m); this.matches.delete(m.spot.id); } continue; }
        if (!p || p.dead || p.vehicle || !this.near(p, m.spot, 2)) this.leave(pl);
      }
      if (!this.matches.has(m.spot.id)) continue;
      // Once the shot's stopped rolling (or the dart's in): the result, or the next move.
      if (!m.waiting && !m.over && this.w.time >= m.busyUntil) {
        if (winnerOf(m) >= 0) { this.settle(m); m.dirty = true; }
        else if (stepAi(this.w, m)) m.dirty = true;
      }
      // The screens show "busy" until it's done.
      if (m.busyUntil > 0 && this.w.time >= m.busyUntil && !m.waiting) { m.busyUntil = 0; m.dirty = true; }
      if (!m.dirty) continue;
      m.dirty = false;
      m.sides.forEach((s, i) => {
        const pl = s.pl !== undefined ? this.w.players.get(s.pl) : undefined;
        if (pl) pl.send({ t: 'table', v: this.view(m, i) } satisfies S2C);
      });
    }
  }

  private view(m: BarMatch, you: number): TableView {
    const spec: TableSpec = m.spec;
    const names: [string, string] = [m.sides[0]?.name ?? '', m.sides[1]?.name ?? 'Waiting…'];
    const id = m.sides[you]?.pl, viewer = id === undefined ? undefined : this.w.players.get(id);
    return {
      id: m.spot.id, name: m.spot.name, game: spec.game, stakes: spec.stakes, chips: 0, log: m.log.slice(-30),
      bar: {
        names, you, stake: m.stake, pot: m.pot, waiting: m.waiting, busy: this.w.time < m.busyUntil, over: m.over, winner: m.winner,
        turn: Math.max(0, turnOf(m)), said: saidOf(m), wins: m.wins,
        ...(m.game === 'pool' ? { variant: POOL_RULES[m.variant].name } : {}),
        ...(viewer ? { knack: knack(viewer, m.game) } : {}),
      },
      ...(m.pool ? { pool: poolView(m) } : {}),
      ...(m.darts ? { darts: dartsView(m) } : {}),
      ...(m.shuffle ? { shuffle: shuffleView(m) } : {}),
    };
  }
}

/** Money out of your pocket, then the bank. */
function take(pl: Player, amount: number): void {
  const fromCash = Math.min(pl.cash, amount);
  pl.cash -= fromCash;
  pl.bank -= amount - fromCash;
}

export type { BarSide };
