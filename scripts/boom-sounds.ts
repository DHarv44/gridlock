// Headless check that each thing blowing up tells the client how it sounds (protocol BOOM, client
// audio/sound.ts blast): a molotov bursting is `fire` (glass and a whoosh), a grenade, thrown or
// launched, `sharp` (a crack), a rocket the deep `blast`; and only water ever splashes, never a
// blast (a molotov used to, being small).
// `npx tsx scripts/boom-sounds.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-booms-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, ZONES, weaponIndex } = await import('../src/shared/packs');
const { BOOM, FX } = await import('../src/shared/protocol');
const { updateProjectiles } = await import('../src/server/game/systems/projectiles');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('BOOM', RULES.citySeed);
room.stop();
const w = room.world;
const block = w.city.blocks.find((b) => b.zone === ZONES.findIndex((z) => z.id === 'residential'))!;
const land = { x: (block.rect.x0 + block.rect.x1) / 2, y: block.rect.y0 + 1 };
let water: { x: number; y: number } | undefined;
for (let x = 20; x < 3000 && !water; x += 25) for (let y = 20; y < 2000 && !water; y += 25) if (w.map.isWater(x, y)) water = { x, y };

/** What a projectile of `id` going off at `at` sends: its Boom's [radius, kind], or 'splash'. */
function goOff(id: string, at: { x: number; y: number }): string {
  w.fx = [];
  const pid = w.id();
  w.projectiles.set(pid, { id: pid, kind: 'proj', weapon: weaponIndex(id), owner: 0, x: at.x, y: at.y, z: 0, vx: 0, vy: 0, vz: 0, angle: 0, life: 0.01, fuse: 0.01 });
  updateProjectiles(w, 0.05);
  const boom = w.fx.find((e) => e[0] === FX.Boom), splash = w.fx.some((e) => e[0] === FX.Splash);
  return boom ? `${boom[3]},${boom[4]}` + (splash ? '+splash' : '') : splash ? 'splash' : 'nothing';
}

const kinds = Object.fromEntries(Object.entries(BOOM).map(([k, v]) => [v, k]));
const said = (s: string) => s.includes(',') ? kinds[Number(s.split(',')[1])] ?? s : s;
const molotov = goOff('molotov', land), grenade = goOff('grenade', land), launched = goOff('grenade_launcher', land), rocket = goOff('rpg', land);
console.log(`     molotov ${said(molotov)}, grenade ${said(grenade)}, launched grenade ${said(launched)}, rocket ${said(rocket)}`);
check(said(molotov) === 'fire', 'a molotov bursting sounds like glass and fire, not water');
check(said(grenade) === 'sharp' && said(launched) === 'sharp', 'a grenade, thrown or launched, goes with a sharp crack');
check(said(rocket) === 'blast', 'a rocket booms');
check(![molotov, grenade, launched, rocket].some((s) => s.includes('splash')), 'none of them splashes on dry land');
if (water) check(goOff('molotov', water) === 'splash' && goOff('grenade', water) === 'splash', 'in the water, they only splash');
else check(false, 'found some water to drop them in');

// The bottle smashing, made in code (client audio/glass.ts): a short sound, loud at once and dying away.
const { glassBuffer } = await import('../src/client/audio/glass');
const data = new Float32Array(Math.floor(48000 * 0.6));
glassBuffer({ sampleRate: 48000, createBuffer: (_c: number, n: number) => ({ length: n, getChannelData: () => data.subarray(0, n) }) } as unknown as BaseAudioContext);
const rms = (a: number, b: number) => Math.sqrt(data.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
const early = rms(0, 2400), late = rms(data.length - 4800, data.length);
check(data.every(Number.isFinite) && Math.max(...data.map(Math.abs)) <= 0.91 && early > 0.1 && late < early * 0.05,
  `the glass: clean, loud at once (${early.toFixed(3)}) and gone by the end (${late.toFixed(4)})`);

console.log(failures ? `${failures} boom-sound check(s) FAILED` : 'all boom-sound checks passed');
process.exit(failures ? 1 : 0);
