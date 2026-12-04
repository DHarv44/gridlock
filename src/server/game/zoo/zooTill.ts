// The zoo office's till held up (docs/ZOO.md slice 3c). The ticket seller works the office window
// on their shift (a census resident, game/zoo/zooCrew.ts). Cover them with a gun, as at a shop
// counter (systems/robbery.ts), and their hands go up and the till comes out, a little at a time,
// for as long as you keep them covered. Some go for a gun instead. A few seconds in, the alarm
// goes: the police are on their way, and the zoo's guards on duty come off the gate for you. The
// owner hears what was taken. Run by the book every tick (game/zoo/zooBook.ts).
import { RULES, WANTED } from '../../../shared/packs';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import { TICK_HZ } from '../../../shared/protocol';
import type { Grounds } from '../../../shared/world/grounds';
import { setTask } from '../ai/tasks';
import type { Ped } from '../entities';
import { textTo } from '../missions/cell';
import { covering } from '../systems/robbery';
import { addHeat, crime } from '../systems/wanted';
import type { World } from '../world';
import { gainXp } from '../xp';

const DT = 1 / TICK_HZ;
const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/** What the till needs of a zoo's book: its till (taken from here), who owns it, who's at the window
 *  and which guards are at their places now (game/zoo/zooCrew.ts). */
export interface TillBook { k: number; g: Grounds; spec: ZooSpec; owner: string | null; till: number; name: string; clerk: Ped | undefined; guards: Ped[] }

interface HoldUp { player: number; robber: number; clerk: number; started: number; lastCover: number; owed: number; taken: number; rate: number; alarmed: boolean }

export class ZooTills {
  readonly holdUps = new Map<number, HoldUp>();
  private aiming = new Map<number, { k: number; t: number }>();

  constructor(private w: World) {}

  update(books: TillBook[]): void {
    for (const b of books) {
      if (!b.g.office) continue;
      const h = this.holdUps.get(b.k);
      if (h) this.go(b, h); else this.start(b);
    }
  }

  /** Someone covering the ticket seller long enough: hands up, or a gun from under the counter. With
   *  nobody at the window (off shift), the till's locked away. */
  private start(b: TillBook): void {
    const w = this.w, c = b.clerk;
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      if (!p || !c || c.ai?.task !== 'stand' || !covering(w, p, c, 0.3, RULES.robRange)) { if (this.aiming.get(pl.id)?.k === b.k) this.aiming.delete(pl.id); continue; }
      const a = this.aiming.get(pl.id), t = (a?.k === b.k ? a.t : 0) + DT;
      this.aiming.set(pl.id, { k: b.k, t });
      if (t < RULES.robStart) continue;
      this.aiming.delete(pl.id);
      if (b.owner === pl.ownerKey) continue; // your own staff
      if (w.rng.next() < b.spec.office.fightBack) {
        setTask(c, 'attack', p.id);
        this.alarm(b, p);
        w.notify('warn', 'The ticket seller goes for a gun!', pl);
        return;
      }
      setTask(c, 'surrender', p.id);
      this.holdUps.set(b.k, { player: pl.id, robber: p.id, clerk: c.id, started: w.time, lastCover: w.time, owed: 0, taken: 0, rate: Math.max(0, b.till) / RULES.robSeconds, alarmed: false });
      w.notify('info', b.till > 0 ? 'Hands up! Keep them covered while they empty the till.' : 'Hands up! But the till\'s empty.', pl);
      return;
    }
  }

  /** The cash coming out while they're covered; over when it's all out, they're let go, or it goes wrong. */
  private go(b: TillBook, h: HoldUp): void {
    const w = this.w, pl = w.players.get(h.player), p = w.peds.get(h.robber), c = w.peds.get(h.clerk);
    const clerkOk = c && !c.dead && c.ai?.task === 'surrender';
    if (!pl || !p || !clerkOk) { this.end(b, h, clerkOk ? 'gone' : 'clerk'); return; }
    if (covering(w, p, c, 0.6, RULES.robRange + 2)) h.lastCover = w.time;
    if (w.time - h.lastCover > RULES.robGrace) { this.end(b, h, 'lost'); return; }
    if (!h.alarmed && w.time - h.started >= RULES.robAlarm) { h.alarmed = true; this.alarm(b, p); }
    if (h.alarmed) pl.seenT = 0;
    h.owed += h.rate * DT;
    const pay = Math.floor(Math.min(Math.max(0, b.till), Math.floor(h.owed / 10) * 10));
    if (pay > 0) { h.owed -= pay; h.taken += pay; b.till -= pay; w.earn(pl, pay); }
    if (b.till < 1) this.end(b, h, 'empty');
  }

  /** The alarm: on the robber's record, the police coming, and the guards on duty off the gate. */
  private alarm(b: TillBook, robber: Ped): void {
    const w = this.w, pl = robber.player;
    crime(w, robber, 'robbery', b.g.office!.x, b.g.office!.y);
    for (const gp of b.guards) setTask(gp, 'attack', robber.id);
    if (!pl) return;
    const need = WANTED[RULES.robWanted - 1].heat;
    if (pl.heat < need) addHeat(pl, need - pl.heat);
    w.notify('warn', b.guards.length ?'The alarm\'s gone! The zoo\'s guards are coming, and the police.' : 'The alarm\'s gone! The police are on their way.', pl);
  }

  private end(b: TillBook, h: HoldUp, why: 'empty' | 'lost' | 'clerk' | 'gone'): void {
    const w = this.w;
    this.holdUps.delete(b.k);
    const c = w.peds.get(h.clerk);
    if (c && !c.dead && c.ai?.task === 'surrender') setTask(c, 'cower', 0, c.body.x, c.body.y);
    const pl = w.players.get(h.player);
    if (pl && h.taken > 0) {
      w.notify('money', `${why === 'empty' ? 'That\'s all of it' : why === 'lost' ? 'You let them go' : 'It\'s over'}: +${$(h.taken)}`, pl);
      gainXp(w, pl, RULES.xp.robbery);
    } else if (pl && why === 'lost') w.notify('info', 'You let them go.', pl);
    if (b.owner && h.taken > 0) for (const o of w.players.values()) if (o.ownerKey === b.owner) textTo(o, b.name, `We got held up at the office. They took ${$(h.taken)} out of the till.`);
  }
}
