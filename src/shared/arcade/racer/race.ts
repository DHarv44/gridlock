// One race on the racer cabinet (ported from MUDLINE's Race, the mudline repo, src/sim/race.ts, for one
// screen and no online play): the grid, the three-light start, laps counted through eight checkpoints
// in order, places, computer drivers given a touch more pace when they fall behind, trucks knocking
// each other about by weight, and nitro and cash pickups dropped on the track.
import { aiControls } from './ai';
import { JUMP, type Track, wrapIdx } from './track';
import { type Controls, emit, NO_CONTROLS, type Particle, type Stats, stepParts, stepTruck, type Truck } from './truck';

/** Checkpoints a lap; what a cash pickup is worth. */
const GATES = 8;
export const CASH_PICKUP = 500;

export interface Entry { slot: number; human: boolean; name: string; color: number; stats: Stats; nitro: number }
export interface Pickup { x: number; y: number; type: 'nitro' | 'cash'; t: number }

/** A seeded random number generator (mulberry32) the race carries, so it replays from its seed. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Race {
  trucks: Truck[] = [];
  phase: 'countdown' | 'racing' | 'done' = 'countdown';
  count = 3.7;
  time = 0;
  pickups: Pickup[] = [];
  parts: Particle[] = [];
  marks: number[] = [];
  rand: () => number;
  /** Pace a computer driver finds per checkpoint behind the player. */
  catchUp = 0.01;
  /** How readily computer drivers use their nitro. */
  aiNitro = 0.35;
  private finishedCount = 0;
  private endT = 0;
  private spawnT = 4;

  constructor(public track: Track, entries: Entry[], public laps: number, seed: number) {
    this.rand = mulberry(seed);
    const grid = entries.map((_, i) => i);
    for (let i = grid.length - 1; i > 0; i--) { const j = (this.rand() * (i + 1)) | 0; [grid[i], grid[j]] = [grid[j], grid[i]]; }
    const n = track.n;
    entries.forEach((e, k) => {
      const g = grid[k], i = n - 5 - 7 * (g >> 1), lat = (g % 2 ? 1 : -1) * 7;
      this.trucks.push({
        slot: e.slot, human: e.human, name: e.name, color: e.color, radius: 4.5, stats: e.stats,
        x: track.sx[i] - track.ty[i] * lat, y: track.sy[i] + track.tx[i] * lat, z: 0, vz: 0, vx: 0, vy: 0, h: Math.atan2(track.ty[i], track.tx[i]),
        idx: i, lap: 0, cp: 0, passed: 0, score: 0, pos: g, finished: false, finishTime: 0, place: -1,
        nitro: e.nitro, nitroT: 0, nitroHeld: false, cash: 0, lastSurf: 0, lastPow: 1, whoop: 0, bigAir: false, slip: 0,
        pace: 1, ai: { lane: lat, laneT: 1 + this.rand() * 2, stuck: 0, rev: 0 },
      });
    });
  }

  /** The start lights: how many are lit. */
  get lightsLit(): number { return this.count > 3 ? 0 : this.count > 2 ? 1 : this.count > 1 ? 2 : 3; }

  /** One step: `control` drives the players' trucks; the race drives the rest. */
  step(dt: number, control: (t: Truck) => Controls): void {
    if (this.marks.length > 4000) this.marks.length = 0;
    if (this.phase === 'countdown') { this.count -= dt; if (this.count <= 0) this.phase = 'racing'; }
    const live = this.phase !== 'countdown';
    if (this.phase === 'racing') this.time += dt;
    for (const t of this.trucks) {
      // A player who's over the line is driven round gently by the computer.
      const c = !live ? NO_CONTROLS : t.human && !t.finished ? control(t) : aiControls(t, this, dt, t.human ? 0.5 : 1);
      stepTruck(t, c, this, dt);
      this.progress(t);
    }
    this.collide();
    stepParts(this, dt);
    if (live) this.updatePickups(dt);
    this.rank();
    if (this.phase === 'racing') {
      const humans = this.trucks.filter((t) => t.human), waitFor = humans.length ? humans : this.trucks;
      // Stragglers get 30 seconds after the winner.
      const first = Math.min(...this.trucks.map((t) => (t.finished ? t.finishTime : Infinity)));
      if (waitFor.every((t) => t.finished) || this.time - first > 30) {
        this.endT += dt;
        if (this.endT > 2.5) {
          for (const t of [...this.trucks].sort((a, b) => b.score - a.score)) if (!t.finished) t.place = this.finishedCount++;
          this.phase = 'done';
        }
      }
    }
  }

  private progress(t: Truck): void {
    const tr = this.track, n = tr.n, base = Math.round(t.idx);
    let best = base % n, bd = Infinity;
    for (let k = -10; k <= 30; k++) {
      const i = (base + k + n) % n, d = (tr.sx[i] - t.x) ** 2 + (tr.sy[i] - t.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (bd > (tr.half * 1.7) ** 2) {
      for (let i = 0; i < n; i += 2) { const d = (tr.sx[i] - t.x) ** 2 + (tr.sy[i] - t.y) ** 2; if (d < bd) { bd = d; best = i; } }
    }
    const prev = t.idx;
    t.idx = best;
    // A checkpoint counts when it's crossed going forwards, the next one in order.
    const sector = n / GATES, gate = Math.round(t.cp * sector) % n;
    const dPrev = wrapIdx(tr, prev - gate), dNow = wrapIdx(tr, best - gate);
    if (dPrev < 0 && dNow >= 0 && dNow - dPrev < sector) {
      t.passed++;
      if (t.cp === 0 && !t.finished) {
        t.lap++;
        if (t.lap > this.laps) { t.finished = true; t.finishTime = this.time; t.place = this.finishedCount++; }
      }
      t.cp = (t.cp + 1) % GATES;
    }
    const last = Math.round(((t.cp + GATES - 1) % GATES) * sector) % n;
    const frac = Math.min(0.99, Math.max(0, wrapIdx(tr, best - last) / sector));
    t.score = t.passed + (t.passed === 0 ? frac - 1 : frac);
  }

  private rank(): void {
    const order = [...this.trucks].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return a.finished ? a.place - b.place : b.score - a.score;
    });
    order.forEach((t, i) => (t.pos = i));
    // Rivals behind the player find a little more speed, and ease off a touch when well clear.
    let lead = -Infinity;
    for (const t of this.trucks) if (t.human) lead = Math.max(lead, t.score);
    if (lead === -Infinity) return;
    for (const t of this.trucks) {
      if (t.human) continue;
      const want = Math.max(0.97, Math.min(1.06, 1 + (lead - t.score) * this.catchUp));
      t.pace += (want - t.pace) * 0.02;
    }
  }

  private collide(): void {
    const ts = this.trucks;
    for (let a = 0; a < ts.length; a++) for (let b = a + 1; b < ts.length; b++) {
      const p = ts[a], q = ts[b];
      if (Math.abs(p.z - q.z) > 4) continue;
      const min = p.radius + q.radius, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d >= min || d < 1e-4) continue;
      // The heavier truck gives way less.
      const nx = dx / d, ny = dy / d, total = p.stats.mass + q.stats.mass, wp = q.stats.mass / total, wq = p.stats.mass / total, push = min - d;
      p.x -= nx * push * wp; p.y -= ny * push * wp; q.x += nx * push * wq; q.y += ny * push * wq;
      const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rel < 0) { const j = rel * 1.6; p.vx += nx * j * wp; p.vy += ny * j * wp; q.vx -= nx * j * wq; q.vy -= ny * j * wq; }
    }
  }

  private updatePickups(dt: number): void {
    const tr = this.track;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.phase === 'racing') {
      this.spawnT = 4 + this.rand() * 3;
      if (this.pickups.length < 3) {
        const i = (this.rand() * tr.n) | 0;
        if (tr.sampleSurf[i] !== JUMP) {
          const lat = (this.rand() - 0.5) * tr.half * 1.2;
          this.pickups.push({ x: tr.sx[i] - tr.ty[i] * lat, y: tr.sy[i] + tr.tx[i] * lat, type: this.rand() < 0.5 ? 'nitro' : 'cash', t: 14 });
        }
      }
    }
    for (let k = this.pickups.length - 1; k >= 0; k--) {
      const p = this.pickups[k];
      p.t -= dt;
      let taken = p.t <= 0;
      for (const t of this.trucks) {
        if (taken || t.z > 3 || t.finished) continue;
        if ((t.x - p.x) ** 2 + (t.y - p.y) ** 2 < 64) {
          taken = true;
          if (p.type === 'nitro') t.nitro++; else t.cash += CASH_PICKUP;
          for (let i = 0; i < 6; i++) {
            const a = this.rand() * Math.PI * 2;
            emit(this, p.x, p.y, Math.cos(a) * 40, Math.sin(a) * 40, 0.35, p.type === 'nitro' ? '#60d0ff' : '#70e070', 1.5);
          }
        }
      }
      if (taken) this.pickups.splice(k, 1);
    }
  }
}
