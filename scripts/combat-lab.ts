// Isolated loopback combat playground. No normal lobby, saved character, deployment or save writes.
// Build first, then: node --import tsx scripts/combat-lab.ts [port] [--tactics]. Ctrl+C discards the lab.
import { mkdtempSync, rmSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { pipeFile, staticFile } from '../src/server/httpFiles';
import type { Player } from '../src/server/game/entities';
import type { C2S, S2C } from '../src/shared/protocol';
import type { Box2 } from '../src/shared/world/shapes';
const args = process.argv.slice(2), tactics = args.includes('--tactics');
const port = Number(args.find(a => a !== '--tactics') ?? 5230), dist = resolve('dist');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a local port from 1024 to 65535.');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build before starting the combat lab.');
const data = mkdtempSync(join(tmpdir(), 'gridlock-lab-'));
process.env.GRIDLOCK_DATA = data;
process.on('exit', () => rmSync(data, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, PEDS, VEHICLES, weaponIndex } = await import('../src/shared/packs');
const { PROTOCOL_VERSION, SNAP_EVERY, TICK_HZ } = await import('../src/shared/protocol');
const { spawnPed, spawnVehicle, giveWeapon } = await import('../src/server/game/factory');
const { processPlayers } = await import('../src/server/game/systems/players');
const { updateProjectiles, updateFires } = await import('../src/server/game/systems/projectiles');
const { updateVehicles } = await import('../src/server/game/systems/movement');
const { buildSnapshot, playerList } = await import('../src/server/game/systems/snapshot');
const { equip, moveThing } = await import('../src/server/game/items/gearMove');
const { arm, gunsIn } = await import('../src/server/game/items/gearGuns');
const { stepCrouch } = await import('../src/shared/sim/combatStance');
const room = new Room('LAB2', RULES.citySeed); room.stop();
const w = room.world, dt = 1 / TICK_HZ;
w.peds.clear(); w.vehicles.clear(); w.gameMinutes = 720;
w.settings.friendlyFire = true;
const street = w.city.segs.find(s => s.axis === 'h' && s.lanes >= 2 && s.x1 - s.x0 > 150 && s.x0 > 500);
if (!street) throw new Error('This city seed has no suitable lab street.');
const x = street.x0 + 35, y = (street.y0 + street.y1) / 2;
const boxes: Box2[] = [
  { x0: x + 10, x1: x + 14, y0: y + 2, y1: y + 2.3, h: 1.5 }, // low cover
  { x0: x + 22, x1: x + 26, y0: y + 2, y1: y + 2.3, h: 3 }, // high cover
  { x0: x + 34, x1: x + 38, y0: y + 3, y1: y + 7, h: 2 }, // elevated target
  { x0: x + 46, x1: x + 48.2, y0: y + 2, y1: y + 2.3, h: 3 }, // peek edge
  { x0: x - 5, x1: x - 1, y0: y - 7, y1: y - 3, z0: 1.65, h: 1.9 }, // crouch tunnel
  { x0: x - 5.3, x1: x - 5, y0: y - 7, y1: y - 3, h: 2 },
  { x0: x - 1, x1: x - .7, y0: y - 7, y1: y - 3, h: 2 },
];
const drill = tactics ? (await import('./combat/labTactics')).labTactics(w, boxes, x, y) : null;
w.statics.placed.set(boxes, 'combatLab');
const arch = PEDS.findIndex(p => p.behaviour === 'civilian' && !p.child && !p.rover);
const marks = Array.from({ length: 6 }, (_, i) => {
  const p = spawnPed(w, arch, x + i * 12, y + 5, -Math.PI / 2, false);
  p.ai = null; p.hp = 100; p.armor = i === 5 ? 100 : 0; p.body.alt = i === 3 ? 2 : 0; return p;
});
spawnVehicle(w, VEHICLES.findIndex(v => v.movement === 'wheels' && v.seats > 1 && !v.trailer), x + 71, y, 0);

const mime: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  try {
    const u = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    if (u.pathname === '/api/health') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, lab: true, protocol: PROTOCOL_VERSION, ...(drill ? { tactics: drill.ids } : {}) })); return; }
    // Match the production response contracts even though the isolated lab has no music.
    // An array here made Soundtrack.update throw every frame in the ordinary unmuted client.
    if (u.pathname === '/api/radio') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ now: Date.now(), salt: 0, stations: {} })); return; }
    if (u.pathname === '/api/radio/now') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ now: Date.now() })); return; }
    if (u.pathname === '/api/soundtrack') { res.writeHead(200, { 'content-type': 'application/json' }).end('{"songs":[]}'); return; }
    if (u.pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (u.pathname.startsWith('/api/')) { res.writeHead(200, { 'content-type': 'application/json' }).end('[]'); return; }
    const f = staticFile(dist, u.pathname === '/' ? '/index.html' : u.pathname);
    if (!f || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': mime[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); pipeFile(res, f);
  } catch { if (!res.headersSent) res.writeHead(400); res.end(); }
});
const sockets = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
let nextGuest = 1;
sockets.on('connection', (ws, req) => {
  // Do not let an unrelated website use a local player's test server through the browser.
  const origin = req.headers.origin;
  if (origin && origin !== `http://127.0.0.1:${port}` && origin !== `http://localhost:${port}`) { ws.close(1008); return; }
  let player: Player | undefined;
  const send = (m: S2C) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  ws.on('error', () => ws.close());
  ws.on('message', bytes => {
    try {
      const msg = JSON.parse(bytes.toString()) as C2S;
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'hello' && !player) {
        if (msg.v !== PROTOCOL_VERSION) { send({ t: 'reject', reason: 'Rebuild and refresh: protocol mismatch.' }); return; }
        const joined = room.join(`Lab ${nextGuest++}`, { send: s => { if (ws.readyState === 1) ws.send(s); }, close: () => ws.close() });
        room.stop();
        if (typeof joined === 'string') { send({ t: 'reject', reason: joined }); return; }
        player = joined;
        const p = w.peds.get(player.pid)!;
        Object.assign(p.body, { x: x + (w.players.size - 1) * 1.5, y: y - 5, angle: Math.PI / 2, alt: 0, vx: 0, vy: 0 }); p.aim = Math.PI / 2;
        // Test-only inventory capacity: ordinary gear ownership, but space for all reference actions.
        player.gear.pockets.push({ w: 12, h: 8, at: [] }); player.god = true;
        for (const id of ['pistol', 'rifle', 'shotgun', 'bat', 'grenade', 'molotov', 'grenade_launcher', 'rpg']) {
          const wi = giveWeapon(p, weaponIndex(id), 9999);
          if (wi < 0 || !gunsIn(player.gear).some(g => g.h.w === weaponIndex(id))) throw new Error(`Lab loadout cannot fit ${id}`);
        }
        p.wi = p.weapons.findIndex(h => h.w === weaponIndex('rifle'));
        if (p.wi < 0) throw new Error('Lab rifle must occupy an equip slot.');
        room.items.send(player, true);
        send({ t: 'combatLab', boxes });
        send({ t: 'msg', kind: 'info', text: 'Combat lab: eastward lanes are open, low cover, high cover, elevated, leaning, and cycling crouch. Crouch tunnel behind the start; car at the far end. Targets have 100 HP; the last lane adds 100 armor. They reset two seconds after elimination. Tap and release Ctrl to toggle crouch; click the world to capture the mouse in eye-level views. Escape opens the menu. Hold C near cover to shelter and hold Aim to peek. Left click attacks. The test inventory includes a bat and grenades. Open Inventory and double-click a stored molotov or launcher to equip it. No saved characters are loaded.' });
        if (drill) send({ t: 'msg', kind: 'info', text: 'Tactics drill: two rifle opponents east of spawn use low cover, crouch, peek and reload. Flank their walls or displace them with grenades. They reset after elimination; test players remain damage-protected. This is a controlled attack-task drill, not the full city AI.' });
        w.broadcast({ t: 'players', list: playerList(w) });
      } else if (msg.t === 'ping' && typeof msg.ts === 'number') send({ t: 'pong', ts: msg.ts, st: Math.round(w.time * 1000) });
      else if (player && msg.t === 'in') room.onMessage(player, msg);
      else if (player && msg.t === 'item' && (msg.op === 'equip' || msg.op === 'move')) {
        // Normal own-inventory moves only: no external stash, purchases or persistence callbacks.
        const u = Number(msg.u), p = w.peds.get(player.pid);
        if (!p || p.dead || !Number.isSafeInteger(u)) return;
        const error = msg.op === 'equip' ? equip(player.gear, null, u)
          : msg.dest && typeof msg.dest === 'object' ? moveThing(player.gear, null, u, msg.dest) : null;
        arm(player.gear, p); room.items.send(player, true);
        if (error) send({ t: 'msg', kind: 'warn', text: error });
      }
      // No purchases, chat commands, saved characters, cheats, or arbitrary lab mutations.
    } catch { ws.close(1008, 'Invalid lab message'); }
  });
  ws.on('close', () => { if (player) { w.players.delete(player.id); w.peds.delete(player.pid); } });
});
let tick = 0;
const loop = setInterval(() => {
  try {
    w.time += dt;
    marks.forEach((p, i) => {
      if (p.dead) {
        p.deadT += dt;
        if (p.deadT < 2) return;
        p.hp = 100; p.armor = i === 5 ? 100 : 0; p.dead = false; p.deadT = 0; p.outcomeFinalized = false;
      }
      p.down = 0; p.burning = 0;
      p.crouchAmount = i === 5 ? stepCrouch(p.crouchAmount ?? 0, w.time % 5 < 2.5, dt) : i === 1 ? 1 : 0;
      p.crouched = p.crouchAmount > 1e-6;
      p.coverSide = i === 4 ? Math.sin(w.time * 1.5) * .65 : 0; p.coverHug = i === 4 ? .4 : 0;
    });
    for (const pl of w.players.values()) { const p = w.peds.get(pl.pid); if (p) p.hp = 1000; }
    w.rebuildHashes(); processPlayers(w, dt); drill?.step(dt); updateVehicles(w, dt); w.rebuildHashes(); updateProjectiles(w, dt); updateFires(w, dt);
    if (++tick % SNAP_EVERY === 0) {
      for (const pl of w.players.values()) { pl.send(buildSnapshot(w, pl)); room.items.send(pl); }
      w.fx = []; w.pickups.clear();
    }
  } catch (e) { console.error('Combat lab stopped after a simulation error:', e); stop(1); }
}, 1000 / TICK_HZ);
function stop(code = 0): void { clearInterval(loop); room.stop(); for (const s of sockets.clients) s.terminate(); sockets.close(); server.close(); process.exit(code); }
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
server.on('error', e => { console.error(e); stop(1); });
server.listen(port, '127.0.0.1', () => console.log(`Combat lab: http://127.0.0.1:${port}/?play=CombatTester#LAB2\nLoopback only; temporary world${tactics ? '; tactics drill enabled' : ''}; stop with Ctrl+C.`));
