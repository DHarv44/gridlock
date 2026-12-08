// Real damage ownership, coalesced firearm feedback, explicit outcomes and bounded diagnostics.
export {};
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-reports-')); process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { spawnPed } = await import('../src/server/game/factory');
const { attackReport, flushReport } = await import('../src/server/game/combat/reports');
const { damagePed, killPed } = await import('../src/server/game/combat/damage');
const { hitscan } = await import('../src/server/game/combat/ranged');
const { wasted, getUp, downTick } = await import('../src/server/game/systems/revive');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { FX, HIT } = await import('../src/shared/protocol');
const { DAMAGE, OUTCOME, readDamage, readOutcome } = await import('../src/shared/combatEvents');
const { REGION } = await import('../src/shared/sim/hitRegions');
const { impactDamage } = await import('../src/shared/sim/weaponDamage');
const { CombatFeedback } = await import('../src/client/game/combatFeedback');
const { CombatTelemetry } = await import('../src/client/game/combatTelemetry');
const room = new Room('REP3', RULES.citySeed); room.stop();
const a = room.join('Attacker', { send: () => {}, close: () => {} });
const b = room.join('Victim', { send: () => {}, close: () => {} });
if (typeof a === 'string' || typeof b === 'string') throw new Error('Join failed'); room.stop();
const w = room.world, p = w.peds.get(a.pid)!, q = w.peds.get(b.pid)!;
const origin = { x: p.body.x, y: p.body.y }, wi = weaponIndex('shotgun');
const target = spawnPed(w, PEDS.findIndex(s => s.behaviour === 'civilian' && !s.rover), origin.x + 8, origin.y, 0, false);
target.ai = null;
let count = 0;
function check(name: string, test: () => void): void {
  w.fx.length = 0; target.dead = false; target.hp = 100; target.armor = 0; target.down = 0;
  test(); count++; console.log('PASS ' + name);
}
const damages = () => w.fx.map(readDamage).filter(d => d !== null);
const outcomes = () => w.fx.map(readOutcome).filter(d => d !== null);
check('armor and health report actual removal, never overkill; the source is copied at attack time', () => {
  target.hp = 10; target.armor = 15; const from = { x: origin.x - 4, y: origin.y + 5 };
  const r = attackReport(w, p.id, wi, DAMAGE.bullet, from); from.x = 90000;
  damagePed(w, target, 500, p.id, { attack: r, region: REGION.head }); flushReport(w, r);
  assert.equal(damages().length, 1); const d = damages()[0];
  assert.equal(d.health, 10); assert.equal(d.armor, 15); assert.equal(d.broken, true);
  assert.equal(d.regions, 1 << REGION.head); assert.ok(Math.abs(d.from!.x - (origin.x - 4)) < .001);
  assert.equal(outcomes()[0].outcome, OUTCOME.eliminated);
  const before = w.fx.length; flushReport(w, r); assert.equal(w.fx.length, before);
});
check('pellets aggregate per victim and the client confirms the strongest result once', () => {
  target.hp = 1000; target.armor = 20;
  const r = attackReport(w, p.id, wi, DAMAGE.bullet);
  for (let i = 0; i < 8; i++) damagePed(w, target, 14, p.id, { attack: r, region: i === 0 ? REGION.head : REGION.body });
  flushReport(w, r); assert.equal(damages().length, 1);
  const d = damages()[0]; assert.equal(d.health, 92); assert.equal(d.armor, 20);
  assert.equal(d.regions, (1 << REGION.head) | (1 << REGION.body));
  const ledger = new CombatFeedback(); assert.deepEqual(ledger.accept(w.fx, p.id).confirmations, ['break']);
  assert.deepEqual(ledger.accept(w.fx, p.id).confirmations, []);
  assert.deepEqual(ledger.accept(w.fx, q.id).confirmations, []);
});
check('separate and nested attacks retain their own attackers, weapon and direction', () => {
  target.hp = 1000;
  const one = attackReport(w, p.id, wi, DAMAGE.bullet, { x: 10, y: 20 });
  const two = attackReport(w, q.id, -1, DAMAGE.blast, { x: 30, y: 40 });
  damagePed(w, target, 7, p.id, { attack: one }); damagePed(w, target, 13, q.id, { attack: two });
  flushReport(w, two); flushReport(w, one);
  assert.notEqual(one.id, two.id); assert.deepEqual(damages().map(d => [d.by, d.health, d.from?.x]), [[q.id, 13, 30], [p.id, 7, 10]]);
});
check('zero, invalid, protected and dead targets emit no damage confirmation', () => {
  for (const amount of [0, -2, NaN, Infinity]) damagePed(w, target, amount, p.id);
  q.dead = false; q.hp = 100; b.god = true; damagePed(w, q, 10, p.id); b.god = false;
  const ff = w.settings.friendlyFire; w.settings.friendlyFire = false; damagePed(w, q, 10, p.id); w.settings.friendlyFire = ff;
  target.dead = true; damagePed(w, target, 10, p.id);
  assert.equal(damages().length, 0); assert.equal(outcomes().length, 0); assert.equal(q.hp, 100);
});
check('fire respects its armor share and does not invent a direction for ongoing burning', () => {
  target.armor = 100; damagePed(w, target, 20, p.id, { fire: true });
  const d = damages()[0]; assert.equal(d.health, 10); assert.equal(d.armor, 10); assert.equal(d.kind, DAMAGE.fire); assert.equal(d.from, null);
});
check('a down is not an elimination; a revive prevents final credit; timeout finalizes once', () => {
  const deaths = b.deaths; const ff = w.settings.friendlyFire; w.settings.friendlyFire = true;
  Object.assign(q.body, origin); q.dead = false; q.hp = 100; q.armor = 0; b.god = false;
  killPed(w, q, p); assert.ok(b.down); assert.equal(outcomes()[0].outcome, OUTCOME.down);
  assert.equal(new CombatFeedback().accept(w.fx, p.id).confirmations[0], 'down');
  getUp(w, b, q, false); w.fx.length = 0; downTick(w, b, q, 100);
  assert.equal(outcomes().length, 0); assert.equal(b.deaths, deaths);
  killPed(w, q, p); w.fx.length = 0; downTick(w, b, q, RULES.revive.window + 1);
  assert.equal(outcomes().length, 1); assert.equal(outcomes()[0].outcome, OUTCOME.eliminated); assert.equal(b.deaths, deaths + 1);
  wasted(w, b, q); assert.equal(outcomes().length, 1); assert.equal(b.deaths, deaths + 1);
  getUp(w, b, q, false); w.settings.friendlyFire = ff;
});
check('delayed elimination reaches the credited player after the attacker respawns', () => {
  const next = spawnPed(w, p.arch, p.body.x, p.body.y, 0, false); next.ai = null; next.player = a;
  q.dead = false; q.hp = 100; q.armor = 0; b.god = false; killPed(w, q, p);
  const old = a.pid; a.pid = next.id; w.fx.length = 0; wasted(w, b, q);
  assert.equal(outcomes()[0].by, next.id); assert.equal(outcomes()[0].outcome, OUTCOME.eliminated);
  a.pid = old; w.peds.delete(next.id); getUp(w, b, q, false);
});
check('an attack damaging two victims has one confirmation, with elimination taking priority', () => {
  const other = spawnPed(w, target.arch, target.body.x + 1, target.body.y, 0, false); other.ai = null; other.hp = 10;
  const r = attackReport(w, p.id, wi, DAMAGE.bullet); damagePed(w, target, 5, p.id, { attack: r });
  damagePed(w, other, 100, p.id, { attack: r }); flushReport(w, r);
  assert.equal(damages().length, 2); assert.deepEqual(new CombatFeedback().accept([...w.fx].reverse(), p.id).confirmations, ['kill']);
  assert.deepEqual(new CombatFeedback().accept([[FX.Shot, 0, 0, 0, 0, wi, HIT.flesh, p.id]], p.id).confirmations, []);
});
check('involved players receive distant damage events outside the normal effect radius', () => {
  target.body.x = origin.x + 2000; target.body.y = origin.y + 2000;
  damagePed(w, target, 1, p.id);
  const sent = buildSnapshot(w, a); assert.equal(sent.t, 's'); if (sent.t !== 's') throw new Error('snapshot'); assert.ok(sent.fx.some(e => e[0] === FX.Damage && e[5] === target.id));
  const bystander = buildSnapshot(w, b); if (bystander.t !== 's') throw new Error('snapshot');
  assert.equal(bystander.fx.some(e => e[0] === FX.Damage && e[5] === target.id), false);
  target.body.x = origin.x + 8; target.body.y = origin.y;
});
check('real ranged hits use the content profile and report it through armor without bypassing it', () => {
  w.statics.groundAt = () => 0; w.statics.floorAt = () => 0; w.statics.raycast = () => null;
  for (const person of [...w.peds.values()]) if (person !== p && person !== target) w.peds.delete(person.id);
  w.vehicles.clear(); Object.assign(p.body, { x: origin.x, y: origin.y, alt: 0 });
  for (const id of ['pistol', 'rifle', 'shotgun']) for (const distance of [8, 27]) {
    const index = weaponIndex(id), spec = WEAPONS[index];
    target.dead = false; target.hp = 1000; target.armor = 500; target.body.x = origin.x + distance; target.body.alt = 0;
    w.rebuildHashes(); w.fx.length = 0;
    hitscan(w, p, origin.x, origin.y, 1.8, 0, spec, index, 0, 0);
    const shot = w.fx.find(e => e[0] === FX.Shot)!; const damage = damages()[0];
    assert.equal(shot[11], REGION.head); assert.equal(damage.health, 0);
    assert.ok(Math.abs(damage.armor - impactDamage(spec, REGION.head, shot[3] - origin.x)) < .05);
    assert.equal(damage.weapon, index); assert.equal(damage.kind, DAMAGE.bullet);
  }
});
check('diagnostics count one discharge per pellet group and measure only acknowledged local inputs', () => {
  const t = new CombatTelemetry(); t.input(23, 1000);
  const shot = [FX.Shot, 0, 0, 5, 0, wi, HIT.flesh, p.id, 1, 1, target.id, REGION.body, 10, 100, 23];
  t.observeShots(Array(8).fill(shot), p.id, 1075); t.observeShots([shot], p.id, 1080);
  assert.equal(t.discharges, 1); assert.equal(t.delay, 75);
  t.observeShots([[...shot.slice(0, 13), 101, 999]], p.id, 1090); assert.equal(t.delay, 75);
  const d = readDamage([FX.Damage, 5, 0, 100, p.id, target.id, wi, DAMAGE.bullet, 10, 0, 4, 0, 0, 0, 1, 23, 2000])!;
  t.damage(d, p.id); t.outcome({ id: 100, by: p.id, on: target.id, weapon: wi, outcome: OUTCOME.eliminated, ack: 23, at: 2000 }, p.id);
  assert.match(t.lastTarget, /1 damaging discharges, 0.00s/); assert.equal(t.health, 10);
  assert.equal(readDamage([FX.Damage, 0, 0, NaN]), null);
});
room.stop(); console.log(`${count} authoritative report groups passed`);
