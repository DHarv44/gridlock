// End-to-end room and phone actions, using the normal inventory and placement paths.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ITEMS, PROPERTIES, RULES, UNIVERSE, itemIndex } from '../src/shared/packs';
import { GRID, fits } from '../src/shared/placing';
import { packId, type GrowReply } from '../src/shared/grow';
import type { Player } from '../src/server/game/entities';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-grow-'));
process.env.GRIDLOCK_DATA = dir;
try {
  if (!UNIVERSE.grow) { console.log(`${UNIVERSE.id} has no grow gear: skipped.`); process.exit(0); }
  const { Room } = await import('../src/server/room');
  const G = await import('../src/server/game/items/gear');
  const { buyItem } = await import('../src/server/game/items/shop');
  const inbox: { t: string; text?: string }[] = [];
  const conn = () => ({ send(s: string) { inbox.push(JSON.parse(s)); }, close() {} });

  const room = new Room('GROW', RULES.citySeed), w = room.world, P = room.placements;
  const a = room.join('Tess', conn()) as Player, b = room.join('Bo', conn()) as Player;
  room.stop();
  const ped = (pl: Player) => w.peds.get(pl.pid)!;
  const at = (pl: Player, x: number, y: number) => { Object.assign(ped(pl).body, { x, y, vx: 0, vy: 0 }); w.rebuildHashes(); };
  const count = (pl: Player, id: string) => [...G.everything(pl.gear)].reduce((n, e) => n + (!G.isGun(e.t) && e.t.i === itemIndex(id) ? e.t.n : 0), 0);
  const uOf = (pl: Player, id: string) => [...G.everything(pl.gear)].find((e) => !G.isGun(e.t) && e.t.i === itemIndex(id))?.t.u ?? -1;
  const said = () => inbox.filter((m) => m.t === 'msg').at(-1)?.text;
  const list = () => (P.save());

  // A warehouse of Tess's: a big open room.
  const k = w.city.interiors.findIndex((i) => i.property && PROPERTIES[w.city.properties[i.place.id].spec]?.id === 'warehouse');
  assert(k >= 0, 'the city has a walk-in warehouse');
  const room0 = w.city.interiors[k], place = room0.place;
  room.econ.owners.set(place.id, a.ownerKey); a.owned.push(place.id);
  assert(P.rooms(a).includes(k), 'your property\'s room is yours to build in');
  assert(!P.rooms(b).includes(k), 'and nobody else\'s');
  for (const pl of [a, b]) G.stowItem(G.carried(pl.gear), itemIndex('daypack'), 1, { bought: true, gear: pl.gear });
  const menu = (pl: Player, page: string, action?: string, token?: number, name?: string) => {
    const before = inbox.length;
    room.onMessage(pl, { t: 'grow', page, action, token, name });
    const msg = inbox.slice(before).find(m => m.t === 'grow') as GrowReply;
    assert(msg, page);
    return msg;
  };
  const doIt = (pl: Player, page: string, prefix: string, name?: string) => {
    const panel = menu(pl, page), row = panel.rows.find(r => r.action.startsWith(prefix));
    assert(row, prefix + ': ' + JSON.stringify(panel));
    return menu(pl, page, row.action, panel.token, name);
  };
  const advance = (min: number) => {
    for (let i = 0; i < min; i += 10) {
      w.gameMinutes += Math.min(10, min-i);
      if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
      room.grow.tick();
    }
  };
  a.cash = 2000;
  w.gameMinutes = 1140;
  doIt(a,'home','start');
  const dealer = menu(a,'supplies').rows.find(r => r.title.startsWith('Night market'))!.pin!;
  at(a, ...dealer);
  const old = menu(a,'supplies');
  menu(a,'supplies','seed2',old.token);
  menu(a,'supplies','seed2',old.token);
  assert.equal(a.cash,1955,'no double charge on replay');
  doIt(a,'supplies','seed0');
  const R = room0.room;
  const put = (id: string, on?: {x: number; y: number}) => {
    const i = itemIndex(id);
    at(a,...dealer);
    const shop = w.city.properties.find(p => p.x === dealer[0] && p.y === dealer[1])!;
    const money = a.cash;
    assert.equal(buyItem(w,a,id,true,shop.id), null, id);
    assert.equal(money - a.cash, ITEMS[i].price);
    for (let y = R.y0 + 2; y < R.y1 - 1; y += GRID) for (let x = R.x0 + 2; x < R.x1 - 1; x += GRID) {
      const pos = on ?? { x,y };
      if (!fits(w.city,k,i,0,pos.x,pos.y,P.placed).ok) continue;
      at(a,pos.x-1,pos.y);
      const n = list().length;
      room.onMessage(a,{t:'place',op:'put',u:uOf(a,id),k,x:pos.x,y:pos.y,r:0});
      assert.equal(list().length,n+1,id+' '+said());
      return P.placed.at(-1)!;
    }
    throw Error('no spot for '+id);
  };
  const pot = put('fabric_pot');
  put('grow_panel',pot);
  const rack = put('dry_rack'), table = put('trim_table');
  put('mix_bench');
  at(a,pot.x-1,pot.y); at(b,pot.x-1,pot.y);
  doIt(a,'room','sow'+pot.id+'-2');
  assert(!menu(b,'room').rows.some(r => r.action.startsWith('water')));
  room.crews.handle(a,'invite',b.id);
  room.crews.handle(b,'accept',a.id);
  doIt(a,'crew','share');
  doIt(b,'crew','join');
  const stale = menu(b,'room');
  assert(stale.rows.some(r => r.action.startsWith('water')));
  doIt(a,'crew','share');
  menu(b,'room','water'+pot.id,stale.token);
  assert.equal(pot.crop?.water,0,'revoked crew member cannot tend');
  doIt(a,'room','water');
  doIt(a,'room','feed');
  advance(480);
  assert.equal(pot.stage,4);
  doIt(a,'room','harvest');
  doIt(a,'room','move');
  at(a,rack.x-1,rack.y);
  room.onMessage(a,{t:'place',op:'take',id:rack.id});
  assert.equal(P.placed.length,5,'occupied rack stays down');
  advance(180);
  doIt(a,'room','move');
  at(a,table.x-1,table.y);
  doIt(a,'room','mix','Sea Glass');
  assert.equal(table.crop?.name,'Sea Glass');
  doIt(a,'room','take');
  assert.equal(count(a,packId(4,1)),1);
  doIt(a,'crew','share');
  at(b,table.x-1,table.y);
  doIt(b,'room','take');
  assert.equal(count(b,packId(4,1)),1);
  const sample = menu(a,'orders').rows.find(r => r.title.startsWith('Sample'))!;
  at(a,...sample.pin!);
  doIt(a,'orders','sample');
  doIt(b,'orders','accept');
  const cash = a.cash, cut = b.cash;
  assert.match(doIt(b,'orders','deliver').note,/Approach/);
  at(b,...sample.pin!);
  doIt(b,'orders','deliver');
  const sale = 95 + 4*7 + 8;
  assert.equal(b.cash - cut,Math.floor(sale / 4),'crew cut');
  assert.equal(a.cash - cash,sale - Math.floor(sale / 4),'founder share');
  assert.equal(count(a,packId(4,1)) + count(b,packId(4,1)),0);
  at(a,pot.x-1,pot.y);
  doIt(a,'staff','fund');
  doIt(a,'staff','hireGrower');
  doIt(a,'staff','hireRunner');
  advance(10);
  assert(pot.crop?.water,'grower plants and waters on shift');
  room.persist();
  const again = new Room('GROW',RULES.citySeed);
  again.stop();
  assert.deepEqual(again.placements.save(),list());
  assert.deepEqual(again.grow.save(),room.grow.save());
  // Reproduce a pre-fix save with payroll but no title. Reopen it through the
  // normal loader so startup order (after ownership restoration) is covered.
  again.econ.owners.delete(place.id);
  again.persist();
  const vacated = new Room('GROW',RULES.citySeed,undefined,undefined,undefined,true);
  vacated.stop();
  assert.equal(vacated.grow.save()![0].staff.length,0,'stale payroll removed on load');
  room.crews.handle(b,'leave',a.id);
  doIt(b,'home','start');
  advance(80);
  at(b,...sample.pin!);
  assert.match(doIt(b,'rivals','intercept').note,/intercepted/);
  assert.equal(count(b,packId(4,1)),1);
  doIt(a,'orders','price');
  doIt(b,'rivals','poach');
  assert.equal(room.grow.save()![0].regulars.length,0);
  assert.equal(count(b,packId(4,1)),0);
  at(b,pot.x-1,pot.y);
  doIt(b,'rivals','tip');
  doIt(a,'rivals','protect');
  assert(!room.grow.save()![0].alert);
  doIt(b,'rivals','tip');
  advance(120);
  assert(P.placed.every(p=>!p.crop),'seizure removes stock only');
  assert.equal(P.placed.length,5);
  advance(1440 - w.gameMinutes);
  const paid = room.grow.save()![0];
  assert.equal(paid.float,0,'two wages paid at midnight');
  assert.equal(paid.staff.length,2);
  const worker = room.census.residents.find(r => r.id === paid.staff[0].id)!;
  const pool = w.services!.pool as unknown as { cells: Map<string, { resident: typeof worker; lot: number }[]> };
  const former = new Set(paid.staff.map(h => h.id));
  const indexedStaff = () => new Set([...pool.cells.values()].flat()
    .filter(e => former.has(e.resident.id) && e.lot === place.lot).map(e => e.resident.id));
  assert.equal(indexedStaff().size, 2, 'both employees indexed at the workroom before sale');
  for (const p of [...P.placed].reverse()) {
    at(a,p.x-1,p.y);
    room.onMessage(a,{t:'place',op:'take',id:p.id});
  }
  assert.equal(P.countOn(place.lot),0);
  assert.equal(room.grow.save()![0].staff.length,2);
  doIt(a,'staff','fund');
  assert.equal(room.grow.save()![0].float,120);
  const key = 'prop:' + place.id;
  b.bank = 100000;
  room.onMessage(a,{t:'sellow',op:'ask',key,amount:100000});
  room.onMessage(b,{t:'sellow',op:'offer',key,amount:90000});
  const offer = room.deals.save().offers.find(o => o.key === key)!;
  assert(offer);
  room.onMessage(a,{t:'sellow',op:'accept',id:offer.id});
  assert.equal(room.econ.owners.get(place.id),b.ownerKey);
  assert.equal(room.grow.save()![0].staff.length,0);
  assert.equal(room.grow.save()![0].float,120);
  advance(1440-w.gameMinutes);
  assert.equal(room.grow.save()![0].float,120,'vacated site costs nothing at midnight');
  assert(![worker.job,worker.side].some(job => job?.post?.startsWith('grow/')));
  assert.equal(indexedStaff().size, 0, 'former workroom removed from both street entries');
  console.log('weed-grow: ok');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
