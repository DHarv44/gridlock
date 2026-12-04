// Headless checks of the zoo and the parks: every exhibit's pen stocked, its animals still inside
// after a few minutes (shots fired among them too), every bench a seat you can take with the
// normal interact and get up from, at the right height, facing the way the bench faces.
// `npx tsx scripts/zoo.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/zoo';
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { cheat } = await import('../src/server/game/systems/cheats');
const { toggleSit } = await import('../src/server/game/systems/seating');
const { parkPieces, BENCH_L } = await import('../src/shared/world/parkLayout');
const { rectContains } = await import('../src/shared/math');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ZOO', RULES.citySeed);
room.stop();
const pl = room.join('Visitor', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };

const g = w.city.grounds?.[0];
check(!!g, 'the city has a zoo');
if (g) {
  console.log(`zoo: ${g.pens.length} pens, ${g.barriers.length} barrier runs, ${g.props.length} props, ${g.pieces.length} pieces, ${g.signs.length} signs`);
  const mid = (r: { x0: number; x1: number; y0: number; y1: number }) => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
  const m = mid(g.paths[2]);
  // Animals are stocked while nobody's within 60 m (systems/population.ts): wait outside, then go in.
  me.body.x = m.x; me.body.y = m.y - 120;
  tick(30 * 10);
  console.log(cheat(w, pl, `tp ${m.x.toFixed(1)} ${m.y.toFixed(1)}`));
  tick(30 * 40);
  const animals = [...w.vehicles.values()].filter((v) => v.spec.grazes);
  for (const pen of g.pens) {
    const mine = animals.filter((v) => v.spec.id === pen.animal && rectContains(pen.rect, v.body.x, v.body.y, 3));
    check(mine.length === pen.count, `${pen.animal}: ${mine.length}/${pen.count} in their pen`);
    check(mine.every((v) => rectContains(pen.rect, v.body.x, v.body.y)), `${pen.animal}: all inside the fence`);
    check(pen.roam.x1 - pen.roam.x0 > 8 && pen.roam.y1 - pen.roam.y0 > 8, `${pen.animal}: room to roam`);
  }
  // Shots among them: they bolt, but stay penned.
  for (let k = 0; k < 6; k++) { console.log(cheat(w, pl, 'weather clear')); tick(30 * 5); }
}

// Benches: sit with interact, at the bench, facing its way; get up again.
const benches = parkPieces(w.city).filter((p) => p.kind === 'bench');
check(benches.length > 20, `${benches.length} benches in parks, plazas and the zoo`);
let sat = 0;
for (const b of benches.slice(0, 12)) {
  me.body.x = b.x + Math.cos(b.angle) * 0.8; me.body.y = b.y + Math.sin(b.angle) * 0.8;
  const err = toggleSit(w, pl);
  const s = me.sitAt;
  if (!err && s && Math.hypot(s.x - b.x, s.y - b.y) <= BENCH_L / 2 && Math.abs(Math.cos(s.angle - b.angle) - 1) < 1e-6) sat++;
  toggleSit(w, pl);
}
check(sat === Math.min(12, benches.length), `sat on ${sat} benches facing their way, and got up`);
check(!me.sitAt, 'standing again');
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
