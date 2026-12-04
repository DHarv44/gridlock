// Server tick cost and snapshot size with N players placed in districts (docs/PERF-BASELINE.md).
// `node --expose-gc --import tsx scripts/perf-tick.ts [players=1] [seconds=60] [spread|central|together] [warm=60]`
// spread: six districts across the map; central: six neighboring downtown districts; together: all
// at Crown Center. Prints boot time, per-phase and per-system CPU per tick, snapshot bytes per
// player and heap. Thread CPU (process.cpuUsage) is reported beside wall time: it barely moves when
// the machine is busy. Population takes about a minute to fill in, so keep the 60 s warm-up.
import { deflateRawSync } from 'node:zlib';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TICK_HZ, type InputMsg } from '../src/shared/protocol';
import { Rng } from '../src/shared/rng';

const [nArg, sArg, layout = 'spread', wArg] = process.argv.slice(2);
const PLAYERS = Number(nArg ?? 1), SECONDS = Number(sArg ?? 60), WARM = Number(wArg ?? 60);
const SPREAD = ['Crown Center', 'Northgate', 'Ironworks', 'Pier Nine', 'Ashgrove', 'Cobalt Bay'];
const CENTRAL = ['Crown Center', 'Exchange Row', 'Midtown', 'Lantern Square', 'Market Street', 'Old Quarter'];
const dir = mkdtempSync(join(tmpdir(), 'gridlock-perftick-'));
process.env.GRIDLOCK_DATA = dir;
process.env.GRIDLOCK_DEV = '1';
const rng = new Rng(1337);
Math.random = () => rng.next();
const gc = (globalThis as { gc?: () => void }).gc ?? (() => {});
const heap = () => { gc(); return Math.round(process.memoryUsage().heapUsed / 1048576); };
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };

try {
  let t = performance.now(), c = cpu();
  const { generateCity } = await import('../src/shared/world/city');
  const { Room } = await import('../src/server/room');
  const importMs = performance.now() - t;
  t = performance.now();
  generateCity(1337);
  const cityMs = performance.now() - t;
  t = performance.now();
  const room = new Room('PTIK', 1337);
  room.stop();
  const roomMs = performance.now() - t, bootCpu = cpu() - c;
  const heapBoot = heap();
  console.log(`boot: imports ${importMs.toFixed(0)} ms, generateCity ${cityMs.toFixed(0)} ms, new Room ${roomMs.toFixed(0)} ms (cpu ${bootCpu.toFixed(0)} ms), heap ${heapBoot} MiB`);
  const w = room.world;
  console.log(`world: peds ${w.peds.size} vehicles ${w.vehicles.size} lots ${w.city.lots.length}`);

  // Players: each gets its own sink so snapshot bytes are per player.
  type Sink = { raw: number[]; ents: number[]; keyBytes: Map<string, number>; z: number[]; zCtx: number[]; win: Buffer; n: number };
  const sinks: Sink[] = [];
  const players = Array.from({ length: PLAYERS }, (_, i) => {
    const sink: Sink = { raw: [], ents: [], keyBytes: new Map(), z: [], zCtx: [], win: Buffer.alloc(0), n: 0 };
    sinks.push(sink);
    const pl = room.join(`perf${i}`, { send(d: string) {
      // permessage-deflate (main.ts: level 3, context kept) compresses each message against the last
      // 32 KiB of everything sent before it: a dictionary of that window emulates it.
      const buf = Buffer.from(d), win = sink.win;
      sink.win = Buffer.concat([win, buf]).subarray(-32768);
      if (!d.startsWith('{"t":"s"')) return;
      sink.raw.push(d.length);
      const m = JSON.parse(d) as Record<string, unknown> & { e: unknown[]; k: unknown[] };
      sink.ents.push(m.e.length + m.k.length);
      if (sink.n++ % 5 === 0) {
        for (const [key, v] of Object.entries(m)) sink.keyBytes.set(key, (sink.keyBytes.get(key) ?? 0) + JSON.stringify(v).length);
        for (const [key, v] of Object.entries(m.you as object)) sink.keyBytes.set('you.' + key, (sink.keyBytes.get('you.' + key) ?? 0) + JSON.stringify(v).length);
        sink.z.push(deflateRawSync(buf, { level: 3 }).length);
        if (win.length) sink.zCtx.push(deflateRawSync(buf, { level: 3, dictionary: win }).length);
      }
    }, close() {} });
    if (typeof pl === 'string') throw new Error(pl);
    return pl;
  });
  room.stop();
  for (const [i, pl] of players.entries()) {
    room.onMessage(pl, { t: 'console', line: `cheat tp ${layout === 'together' ? SPREAD[0] : (layout === 'central' ? CENTRAL : SPREAD)[i % 6]}` } as never);
    room.onMessage(pl, { t: 'console', line: 'cheat god' } as never);
  }

  // Per-phase (the room's own marks) and per-system timing (each member's update wrapped).
  const phase = new Map<string, number>(), sys = new Map<string, { ms: number; worst: number }>();
  let last = 0;
  const mark = (name: string) => { const now = performance.now(); phase.set(name, (phase.get(name) ?? 0) + now - last); last = now; };
  for (const [key, obj] of Object.entries(room as unknown as Record<string, unknown>)) {
    const o = obj as { update?: (...a: unknown[]) => unknown } | null;
    if (!o || typeof o !== 'object' || typeof o.update !== 'function') continue;
    const orig = o.update.bind(o);
    o.update = (...a: unknown[]) => {
      const s = performance.now(); const r = orig(...a); const ms = performance.now() - s;
      const e = sys.get(key) ?? { ms: 0, worst: 0 }; e.ms += ms; e.worst = Math.max(e.worst, ms); sys.set(key, e);
      return r;
    };
  }

  let seq = 0;
  const input = (k: number, i: number): InputMsg => [++seq, Math.sin(k / 90 + i) * 0.5, Math.cos(k / 90 + i) * 0.5, 0, 0, k / 90, 0, -1];
  const run = (ticks: number, k0: number, measure: boolean) => {
    const wall: number[] = [], cpus: number[] = [];
    for (let k = k0; k < k0 + ticks; k++) {
      for (const [i, pl] of players.entries()) pl.queue.push(input(k, i));
      const s = performance.now(), cs = cpu();
      last = s;
      room.tick(measure ? mark : undefined);
      if (measure) { wall.push(performance.now() - s); cpus.push(cpu() - cs); }
    }
    return { wall, cpus };
  };
  run(WARM * TICK_HZ, 0, false);
  for (const s of sinks) { s.raw.length = s.ents.length = s.z.length = s.zCtx.length = 0; s.keyBytes.clear(); s.n = 0; }
  phase.clear(); sys.clear();
  const heapWarm = heap();
  const ticks = SECONDS * TICK_HZ;
  const { wall, cpus } = run(ticks, WARM * TICK_HZ, true);
  const heapEnd = heap();

  const sorted = [...wall].sort((a, b) => a - b), pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  console.log(`\n${PLAYERS} player(s), ${layout}, ${SECONDS}s after ${WARM}s warm-up; peds ${w.peds.size} vehicles ${w.vehicles.size}`);
  console.log(`tick wall ms: mean ${mean(wall).toFixed(2)} p95 ${pct(0.95).toFixed(2)} p99 ${pct(0.99).toFixed(2)} worst ${sorted[sorted.length - 1].toFixed(1)}; over 33 ms: ${wall.filter(x => x > 33).length}`);
  console.log(`tick cpu ms (process.cpuUsage; ~1 ms resolution on Windows, so use the mean): ${mean(cpus).toFixed(2)}`);
  console.log(`heap MiB: boot ${heapBoot}, after warm-up ${heapWarm}, end ${heapEnd}`);
  console.log('\nphase,mean_ms_per_tick,share');
  const total = [...phase.values()].reduce((a, b) => a + b, 0);
  for (const [k, v] of [...phase].sort((a, b) => b[1] - a[1])) console.log(`${k},${(v / ticks).toFixed(3)},${(100 * v / total).toFixed(1)}%`);
  console.log('\nsystem (room member .update),mean_ms_per_tick,worst_ms');
  for (const [k, v] of [...sys].sort((a, b) => b[1].ms - a[1].ms).slice(0, 15)) console.log(`${k},${(v.ms / ticks).toFixed(3)},${v.worst.toFixed(1)}`);

  console.log('\nsnapshots per player (15 Hz): raw_B mean/max, deflate_B, deflate_ctx_B, KB/s ctx, entities mean/max');
  for (const [i, s] of sinks.entries()) {
    const z = mean(s.zCtx.length ? s.zCtx : s.z);
    console.log(`perf${i}: ${mean(s.raw).toFixed(0)}/${Math.max(...s.raw)}, ${mean(s.z).toFixed(0)}, ${mean(s.zCtx).toFixed(0)}, ${(z * 15 / 1024).toFixed(1)}, ${mean(s.ents).toFixed(0)}/${Math.max(...s.ents)}`);
  }
  // Which fields carry the bytes, over every player's sampled snapshots.
  const keys = new Map<string, number>();
  for (const s of sinks) for (const [k, v] of s.keyBytes) keys.set(k, (keys.get(k) ?? 0) + v);
  const kt = [...keys].filter(([k]) => !k.startsWith("you.")).map(([, v]) => v).reduce((a, b) => a + b, 0);
  console.log('field share of raw bytes (you.* are inside you): ' + [...keys].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${(100 * v / kt).toFixed(0)}%`).join(', '));
  // Clock boundaries: the tick that crosses an hour, a shift change, midnight; then a new year.
  console.log('\nclock boundary,tick_ms,top systems (ms)');
  for (const [label, minute] of [['hour 14:00', 14 * 60], ['shift 06:00', 6 * 60], ['midnight', 24 * 60]] as const) {
    w.gameMinutes = minute - 0.02;
    if (minute === 1440) w.gameMinutes = 1439.98;
    sys.clear();
    const s = performance.now();
    room.tick();
    const ms = performance.now() - s;
    console.log(`${label},${ms.toFixed(1)},${[...sys].sort((a, b) => b[1].ms - a[1].ms).slice(0, 4).map(([k, v]) => `${k} ${v.ms.toFixed(1)}`).join(' ')}`);
  }
  const saver = room as unknown as { persist(): void };
  const ps = performance.now();
  for (let i = 0; i < 5; i++) saver.persist();
  console.log(`room save (persist, synchronous),${((performance.now() - ps) / 5).toFixed(1)}`);
  const life = (room as unknown as { life?: { newYear(r: Rng): void } }).life;
  if (life) { const s = performance.now(); life.newYear(new Rng(7)); console.log(`new year (lifeEvents.newYear),${(performance.now() - s).toFixed(1)}`); }
  // Bytes against entities in view (least squares over every snapshot of every player).
  const xs = sinks.flatMap(s => s.ents), ys = sinks.flatMap(s => s.raw);
  const mx = mean(xs), my = mean(ys);
  const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / Math.max(1, xs.reduce((a, x) => a + (x - mx) ** 2, 0));
  console.log(`raw bytes ≈ ${(my - b * mx).toFixed(0)} + ${b.toFixed(1)} × entities in view`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
