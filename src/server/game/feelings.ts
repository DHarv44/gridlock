// How residents feel about the players (PLAN M1): hurt someone and they remember you; kill someone
// and their family does. Anyone who hates you reacts when they next see you: the bold come at you,
// the rest run. It's kept on the census with what happened (Resident.history), so it's the same
// person with the same grudge every time you meet them, and inspection says why.
import type { Ped, TaskName } from './entities';
import type { Census, Resident } from './census';
import { relation, relatives } from './kinship';
import { setTask } from './ai/tasks';
import type { World } from './world';

/** At or below this they hate you. */
export const HATE = -50;
/** How far they spot you (m), and how long before the same person reacts again (s). */
const SEE = 22, RECALL_S = 45;
/** What someone can be doing and still drop it when they see you. */
const IDLE = new Set<TaskName>(['wander', 'stand', 'chat', 'none']);
/** How many things a resident remembers. */
const MEMORY = 6;

const hash = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 1000 / 1000;

export function feel(r: Resident, key: string, delta: number): number {
  const f = (r.feelings ??= {});
  return (f[key] = Math.max(-100, Math.min(100, (f[key] ?? 0) + delta)));
}

export function remember(r: Resident, note: string, day: number): void {
  (r.history ??= []).push(`Day ${day + 1}: ${note}`);
  if (r.history.length > MEMORY) r.history.shift();
}

/** How they feel about a player, in words (inspection), or undefined if they don't know them. */
export function feelingWords(r: Resident, key: string | undefined): string | undefined {
  const f = key ? r.feelings?.[key] : undefined;
  if (!f) return undefined;
  return f <= HATE ? 'Hates you' : f < 0 ? 'Wary of you' : f >= 50 ? 'Likes you' : 'Friendly';
}

export class Feelings {
  private reacted = new Map<number, number>();
  private next = 0;

  constructor(private w: World, private census: Census) {}

  /** A player hurt a resident (a fresh hit). */
  hurt(victim: Ped, attacker: Ped): void {
    const r = victim.resident, pl = attacker.player;
    if (!r || !pl || r.deceased) return;
    const before = r.feelings?.[pl.ownerKey] ?? 0;
    if (feel(r, pl.ownerKey, -35) <= HATE && before > HATE) remember(r, `attacked by ${pl.name}`, this.w.gameDay);
  }

  /** A player killed a resident: their family won't forget. */
  killed(victim: Ped, killer: Ped | null): void {
    const r = victim.resident, pl = killer?.player;
    if (!r || !pl || killer === victim) return;
    const day = this.w.gameDay, name = r.identity?.name ?? 'a resident';
    remember(r, `killed by ${pl.name}`, day);
    for (const { r: kin } of relatives(this.census, r)) {
      if (kin.deceased) continue;
      feel(kin, pl.ownerKey, -100);
      remember(kin, `${relation(this.census, kin, r) ?? 'relative'} ${name} was killed by ${pl.name}`, day);
    }
  }

  /** About once a second: anyone near a player they hate, who can see them, reacts. */
  update(): void {
    const w = this.w;
    if (w.time < this.next) return;
    this.next = w.time + 1;
    if (this.reacted.size > 400) for (const [id, t] of this.reacted) if (t < w.time || !w.peds.has(id)) this.reacted.delete(id);
    for (const pl of w.players.values()) {
      const me = w.peds.get(pl.pid);
      if (!me || me.dead) continue;
      const pos = w.pedPos(me);
      w.pedsNear(pos.x, pos.y, SEE, (p) => {
        const r = p.resident, f = r?.feelings?.[pl.ownerKey] ?? 0;
        if (!r || f > HATE || p.dead || p.player || !p.ai || !IDLE.has(p.ai.task) || (this.reacted.get(p.id) ?? -1) > w.time) return;
        if (w.statics.raycast(p.body.x, p.body.y, pos.x, pos.y, 1.2)) return;
        this.reacted.set(p.id, w.time + RECALL_S);
        // The bold come at you; the rest get away from you.
        if (p.spec.courage + hash(r.id) * 0.6 >= 0.6) setTask(p, 'attack', me.id);
        else setTask(p, 'flee', 0, pos.x, pos.y);
        const why = [...(r.history ?? [])].reverse().find(n => n.includes(pl.name));
        w.notify('warn', `${r.identity?.name ?? 'Someone'} recognises you${why ? ': ' + why.replace(/^Day \d+: /, '') : ''}`, pl);
      });
    }
  }
}
