// The zoo office's till held up (docs/ZOO.md slice 3c). A keeper works the office window
// (ZooSpec.office.clerk), kept there like a shop's clerk (systems/population.ts guards). Cover them
// with a gun, as at a shop counter (systems/robbery.ts), and their hands go up and the till comes
// out, a little at a time, for as long as you keep them covered. Some go for a gun instead. A few
// seconds in, the alarm goes: the police are on their way, and the zoo's guards on duty come out of
// the keepers' yard for you. The owner hears what was taken. Run by the book every tick
// (game/zoo/zooBook.ts).
import { pedIndex, RULES, WANTED } from '../../../shared/packs';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import { TICK_HZ } from '../../../shared/protocol';
import type { Grounds } from '../../../shared/world/grounds';
import { setTask } from '../ai/tasks';
import type { Ped } from '../entities';
import { removePed, spawnPed } from '../factory';
import { textTo } from '../missions/cell';
import { covering } from '../systems/robbery';
import { addHeat, crime } from '../systems/wanted';
import type { World } from '../world';
import { gainXp } from '../xp';

const DT = 1 / TICK_HZ;
const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/** What the till needs of a zoo's book: its till (taken from here), who owns it, how many guards. */
export interface TillBook { k: number; g: Grounds; spec: ZooSpec; owner: string | null; till: number; name: string; guards: number }

/** The keeper's place at the window, and who's there. */
interface Desk { x: number; y: number; angle: number; ped: number; readyAt: number }
interface HoldUp { player: number; robber: number; clerk: number; started: number; lastCover: number; owed: number; taken: number; rate: number; alarmed: boolean }

/** How long (s) before a dead keeper's place is filled again. */
const REPLACE_S = 120;

export class ZooTills {
  private desks = new Map<number, Desk>();
  readonly holdUps = new Map<number, HoldUp>();
  private aiming = new Map<number, { k: number; t: number }>();

  constructor(private w: World) {}

  /** The window: just in front of the hut from where you stand at the office, facing you. */
  private deskOf(b: TillBook): Desk {
    let d = this.desks.get(b.k);
    if (d) return d;
    const g = b.g, mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2;
    const len = Math.hypot(mx - g.gate.x, my - g.gate.y) || 1, ux = (mx - g.gate.x) / len, uy = (my - g.gate.y) / len;
    d = { x: g.office!.x + ux * 0.5, y: g.office!.y + uy * 0.5, angle: Math.atan2(-uy, -ux), ped: 0, readyAt: 0 };
    this.desks.set(b.k, d);
    return d;
  }

  /** The keeper at the window, alive. */
  clerkOf(b: TillBook): Ped | undefined {
    const p = this.desks.get(b.k)?.ped ? this.w.peds.get(this.desks.get(b.k)!.ped) : undefined;
    return p && !p.dead ? p : undefined;
  }

  update(books: TillBook[]): void {
    for (const b of books) {
      if (!b.g.office) continue;
      this.keep(b, this.deskOf(b));
      const h = this.holdUps.get(b.k);
      if (h) this.go(b, h); else this.start(b);
    }
  }

  /** The keeper's kept at the window while anyone's about; a dead one's replaced in time. */
  private keep(b: TillBook, d: Desk): void {
    const w = this.w, near = w.nearestPlayerDist2(d.x, d.y);
    let p = d.ped ? w.peds.get(d.ped) : undefined;
    if (p?.dead) {
      if (p.deadT < REPLACE_S && near <= 300 * 300) return;
      removePed(w, p); p = undefined; d.readyAt = w.time + REPLACE_S;
    }
    if (!p) d.ped = 0;
    if (p && near > 300 * 300) { removePed(w, p); d.ped = 0; return; }
    if (d.ped || near > 220 * 220 || near < 40 * 40 || w.time < d.readyAt) return;
    const np = spawnPed(w, pedIndex(b.spec.office.clerk), d.x, d.y, d.angle);
    np.persistent = true;
    np.ai!.post = { x: d.x, y: d.y, angle: d.angle };
    setTask(np, 'stand');
    d.ped = np.id;
  }

  /** Someone covering the keeper long enough: hands up, or a gun from under the counter. */
  private start(b: TillBook): void {
    const w = this.w, c = this.clerkOf(b);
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
        w.notify('warn', 'The keeper goes for a gun!', pl);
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

  /** The alarm: on the robber's record, the police coming, and the guards on duty out of the yard. */
  private alarm(b: TillBook, robber: Ped): void {
    const w = this.w, pl = robber.player;
    crime(w, robber, 'robbery', b.g.office!.x, b.g.office!.y);
    const y = b.g.yard, gx = (y.x0 + y.x1) / 2, gy = (y.y0 + y.y1) / 2;
    for (let i = 0; i < b.guards; i++) {
      const gp = spawnPed(w, pedIndex(b.spec.office.guard), gx + (i % 2 ? 1.5 : -1.5), gy + i, 0);
      setTask(gp, 'attack', robber.id);
    }
    if (!pl) return;
    const need = WANTED[RULES.robWanted - 1].heat;
    if (pl.heat < need) addHeat(pl, need - pl.heat);
    w.notify('warn', b.guards ? 'The alarm\'s gone! The zoo\'s guards are coming, and the police.' : 'The alarm\'s gone! The police are on their way.', pl);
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
