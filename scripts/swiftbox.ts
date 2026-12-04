// Headless check of Swiftbox (a campus service with rounds): its fulfillment center fills a run of
// two or three blocks in the industrial district beside an arterial, residents work there, and its
// vans go out, pull up at homes while the courier walks to the door, and come back.
// `npx tsx scripts/swiftbox.ts [seed]`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/swiftbox';
const { Room } = await import('../src/server/room');
const { SERVICES, ZONES } = await import('../src/shared/packs');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const seed = Number(process.argv[2] ?? 1337);
const room = new Room('SWFT', seed);
room.stop();
const w = room.world, c = w.city;
const si = SERVICES.findIndex((s) => s.campus);
const place = c.services.find((p) => p.spec === si);
check(!!place, `the fulfillment center is on the map (${place?.name})`);
if (!place) process.exit(1);
const lot = c.lots[place.lot], block = c.blocks[lot.block];
const shed = lot.building!.rect;
const len = (r: { x0: number; x1: number; y0: number; y1: number }) => Math.max(r.x1 - r.x0, r.y1 - r.y0);
const typical = c.blocks.filter((b) => b.campus === undefined && ZONES[b.zone].id === 'industrial').map((b) => len(b.rect)).sort((a, b) => a - b);
const median = typical[Math.floor(typical.length / 2)];
console.log(`     block ${len(block.rect).toFixed(0)} m long (an industrial block: ${median.toFixed(0)} m), shed ${(shed.x1 - shed.x0).toFixed(0)} x ${(shed.y1 - shed.y0).toFixed(0)} m, ${lot.building!.h.toFixed(0)} m high`);
check(ZONES[block.zone].id === 'industrial', 'it stands in the industrial district');
check(len(block.rect) > median * 1.8, 'its site runs two or three blocks long');
check(len(shed) > median * 1.5, 'one long shed fills it');
check(!!place.pad, 'its yard has a pad for the vans');
const jobs = room.census.addresses.find((a) => a.lot === place.lot)?.jobs ?? 0;
const staff = room.census.residents.filter((r) => r.job?.lot === place.lot).length;
check(jobs >= 40 && staff >= 20, `residents work there (${staff} of ${jobs} jobs filled)`);

// Run the city a while: the vans go out on their rounds.
const units = w.services!.units.filter((u) => u.kind === 'rounds');
check(units.length === SERVICES[si].rounds!.count, `${units.length} vans on the books`);
const stopped = new Set<number>(), out = new Set<number>(), back = new Set<number>();
for (let t = 0; t < 30 * 60 * 6; t++) {
  room.tick();
  for (const [k, u] of units.entries()) {
    if (u.squad) out.add(k);
    if (u.stopUntil !== undefined) stopped.add(k);
    if (out.has(k) && !u.squad && stopped.has(k)) back.add(k);
  }
  if (back.size && stopped.size >= 2) break;
}
check(out.size > 0, `vans go out (${out.size})`);
check(stopped.size > 0, `a courier walks a parcel to a door (${stopped.size} vans have stopped)`);
check(back.size > 0, `a van finishes its round and goes back (${back.size})`);

console.log(failures ? `${failures} check(s) failed` : 'all swiftbox checks passed');
process.exit(failures ? 1 : 0);
