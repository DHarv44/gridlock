// Full-build integration check for the isolated lab: HTTP, two real sockets, pose and firing.
// Run after npm run build. No browser automation or saved character is involved.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket from 'ws';
import { BTN, FX, EK, PROTOCOL_VERSION, type S2C } from '../src/shared/protocol';
import { OUTCOME, readDamage, readOutcome } from '../src/shared/combatEvents';
import { weaponIndex } from '../src/shared/packs';
import { rowPose } from '../src/shared/sim/combatPose';

const reservation = createServer().listen(0, '127.0.0.1');
await once(reservation, 'listening');
const port = (reservation.address() as { port: number }).port;
await new Promise<void>(r => reservation.close(() => r()));
const tactics = process.argv.includes('--tactics');
const child = spawn(process.execPath, ['--import', 'tsx', 'scripts/combat-lab.ts', String(port), ...(tactics ? ['--tactics'] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
let output = '';
child.stdout.on('data', b => { output += b; }); child.stderr.on('data', b => { output += b; });
const sockets: WebSocket[] = [];
const until = async (test: () => boolean, label: string, ms = 8000) => {
  const start = Date.now();
  while (!test()) {
    if (child.exitCode !== null || child.signalCode !== null || Date.now() - start > ms) throw new Error(`${label}\n${output}`);
    await delay(20);
  }
};
try {
  await until(() => output.includes('Combat lab:'), 'Lab did not start', 20000);
  const base = `http://127.0.0.1:${port}`;
  const health = await fetch(`${base}/api/health`).then(r => r.json());
  assert.deepEqual({ ok: health.ok, lab: health.lab, protocol: health.protocol }, { ok: true, lab: true, protocol: PROTOCOL_VERSION });
  if (tactics) assert.equal(health.tactics?.length, 2);
  assert.match(await fetch(`${base}/`).then(r => r.text()), /<html/i);
  assert.deepEqual(await fetch(`${base}/api/soundtrack`).then(r => r.json()), { songs: [] });
  const radio = await fetch(`${base}/api/radio`).then(r => r.json());
  assert.deepEqual(radio.stations, {}); assert.ok(Number.isFinite(radio.now));
  assert.ok(Number.isFinite((await fetch(`${base}/api/radio/now`).then(r => r.json())).now));
  console.log('PASS isolated lab starts on loopback and serves the real production client');

  async function connect(v = PROTOCOL_VERSION, origin = base) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin }); sockets.push(ws);
    const messages: S2C[] = []; ws.on('message', b => messages.push(JSON.parse(b.toString()) as S2C));
    await once(ws, 'open');
    ws.send(JSON.stringify({ t: 'hello', v, name: 'Lab smoke', universe: 'bayhaven', room: 'LAB2', create: false }));
    return { ws, messages };
  }
  const a = await connect(), b = await connect();
  await until(() => [a, b].every(c => c.messages.some(m => m.t === 's') && c.messages.some(m => m.t === 'combatLab')), 'Two clients did not receive snapshots and lab geometry');
  const welcome = (c: typeof a) => c.messages.find((m): m is Extract<S2C, { t: 'welcome' }> => m.t === 'welcome')!;
  assert.notEqual(welcome(a).id, welcome(b).id);
  const own = a.messages.find((m): m is Extract<S2C, { t: 's' }> => m.t === 's')!.you.pid;
  console.log('PASS two clients receive distinct identities, controlled geometry and snapshots');

  const bag = () => a.messages.filter((m): m is Extract<S2C, { t: 'bag' }> => m.t === 'bag').at(-1)!;
  assert.equal(bag().slots.primary?.id, 'rifle', 'initial rifle is equipped, not merely stored');
  const supplied = [...Object.values(bag().slots), ...bag().pockets.flatMap(g => g.at.map(p => p[3]))].map(t => t!.id);
  for (const id of ['pistol', 'rifle', 'shotgun', 'bat', 'grenade', 'molotov', 'grenade_launcher', 'rpg']) assert.ok(supplied.includes(id), `lab owns ${id}`);

  // Send ordinary budgeted inputs, rather than mutating server state or trusting a claimed hit.
  for (let seq = 1; seq <= 30; seq++) {
    const btn = seq <= 12 ? BTN.crouch : BTN.fire | BTN.aim | BTN.steady | BTN.preciseHead;
    a.ws.send(JSON.stringify({ t: 'in', i: [[seq, 0, 0, 0, 0, Math.PI / 2, btn, -1]] }));
    await delay(1000 / 30);
  }
  await until(() => a.messages.some(m => m.t === 's' && m.fx.some(f => f[0] === FX.Shot && f[7] === own)), 'Ordinary firearm input did not emit an authoritative shot');
  assert.ok(a.messages.some(m => m.t === 's' && (m.you.pose?.[0] ?? 0) > .9), 'own crouch reaches full stance');
  assert.ok(b.messages.some(m => m.t === 's' && m.e.some(e => e[0] === own && rowPose(e).crouch > .9)), 'remote combat row is replicated');
  assert.ok(a.messages.some(m => m.t === 's' && m.fx.some(f => f[0] === FX.Shot && f[7] === own && f[10] > 0 && f[11] === 1 && f[12] > 0)), 'open target confirms actual head damage');
  const effects = a.messages.flatMap(m => m.t === 's' ? m.fx : []);
  assert.ok(effects.some(e => readDamage(e)?.by === own), 'structured health/armor loss reaches shooter');
  assert.ok(effects.some(e => readOutcome(e)?.outcome === OUTCOME.eliminated), '100 HP target emits an elimination, not a parsed text notice');
  for (let seq = 31; seq <= 40; seq++) {
    a.ws.send(JSON.stringify({ t: 'in', i: [[seq, 0, 0, 0, 0, Math.PI / 2, seq === 31 ? BTN.reload : 0, -1]] }));
    await delay(1000 / 30);
  }
  await until(() => a.messages.some(m => m.t === 's' && !!m.you.wa), 'Reload action clock was not replicated');
  console.log('PASS ordinary crouch, fire and reload inputs produce replicated poses, authoritative damage/outcomes and action clocks');

  const latest = () => a.messages.filter((m): m is Extract<S2C, { t: 's' }> => m.t === 's').at(-1)!;
  const gi = weaponIndex('grenade'), grenadeSlot = latest().you.w.findIndex(h => h[0] === gi);
  assert.ok(grenadeSlot >= 0, 'lab supplies grenade in real inventory');
  let seq = 41;
  const input = async (btn: number, wish = -1, pitch?: number) => {
    const frame = [seq++, 0, 0, .3, 0, Math.PI / 2, btn, wish];
    if (pitch !== undefined) frame.push(pitch);
    a.ws.send(JSON.stringify({ t: 'in', i: [frame] }));
    await delay(1000 / 30);
  };
  await input(0, grenadeSlot);
  for (let i = 0; i < 12; i++) await input(0);
  for (let i = 0; i < 9; i++) await input(BTN.fire | BTN.crouch);
  assert.ok(a.messages.some(m => m.t === 's' && m.you.cook?.[0] === grenadeSlot), 'accepted cook is replicated');
  await input(BTN.crouch);
  await until(() => b.messages.some(m => m.t === 's' && m.e.some(e => e[1] === EK.Proj && e[2] === gi)), 'remote grenade flight was not replicated');
  await until(() => a.messages.some(m => m.t === 's' && m.fx.some(e => e[0] === FX.Boom && e.length >= 6)), 'lab did not simulate the thrown fuse/height');
  console.log('PASS real cooked throw input replicates the fuse and projectile, and the lab simulates detonation');

  // The normal inventory UI can reach stored weapons without a test-only mutation command.
  for (const id of ['molotov', 'grenade_launcher', 'rpg']) {
    const stored = bag().pockets.flatMap(g => g.at.map(p => p[3])).find(t => t.id === id)!;
    assert.ok(stored, `${id} starts in storage`);
    a.ws.send(JSON.stringify({ t: 'item', op: 'equip', u: stored.u }));
    await until(() => Object.values(bag().slots).some(t => t?.u === stored.u), `could not equip stored ${id}`);
    await until(() => latest().you.w.some(h => h[0] === weaponIndex(id)), `${id} missing from usable weapons`);
  }
  console.log('PASS ordinary own-inventory equip operations make stored molotovs and both launchers usable');

  if (tactics) {
    await until(() => a.messages.some(m => m.t === 's' && m.e.some(e => health.tactics.includes(e[0]) && rowPose(e).crouch > .9)), 'Tactical opponents never replicated a tucked stance');
    await until(() => a.messages.some(m => m.t === 's' && m.fx.some(e => e[0] === FX.Shot && health.tactics.includes(e[7]))), 'Tactical opponents never fired after emerging');
    console.log('PASS opt-in drill uses real attack decisions, replicated crouch and accepted NPC shots');
  }

  const old = await connect(PROTOCOL_VERSION - 1);
  await until(() => old.messages.some(m => m.t === 'reject'), 'Old protocol was not rejected');
  const foreign = await connect(PROTOCOL_VERSION, 'https://unrelated.invalid');
  await until(() => foreign.ws.readyState === WebSocket.CLOSED, 'Unrelated browser origin was not refused');
  console.log('PASS incompatible builds and unrelated browser origins are refused');
} finally {
  for (const ws of sockets) ws.terminate();
  const exited = once(child, 'exit'); child.kill('SIGTERM');
  await Promise.race([exited, delay(3000).then(() => { if (child.exitCode === null) child.kill('SIGKILL'); })]);
}
