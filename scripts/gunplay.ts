// Headless checks of the gunplay pass (shared/sim/recoil.ts, server combat/gunAim.ts, client
// game/ownRecoil.ts): the first shot of a burst lands on the crosshair; each shot climbs the aim and
// drifts it the gun's own way, and it settles back at the gun's own rate (a pistol quicker than a
// rifle); the cone is tight aimed and still and opens with sustained fire and moving; a pistol kicks
// harder a shot than an SMG, a shotgun hardest, a rifle's cone tighter than an SMG's; NPCs feel their
// recoil too; the client counts your shots at the gun's rate, as the server fires them.
// `npx tsx scripts/gunplay.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/gunplay';
const { Room } = await import('../src/server/room');
const { pedIndex, RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { Mode, TICK_HZ } = await import('../src/shared/protocol');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { tickWeapon, tryFire } = await import('../src/server/game/combat/fire');
const { bullets } = await import('../src/server/game/combat/gunAim');
const { equipWeapon, cancelWeaponAction } = await import('../src/server/game/combat/weaponActions');
const { EYE } = await import('../src/shared/sim/aimRay');
const { newRecoil, recoilCool, recoilOf, recoilShot, spreadCone } = await import('../src/shared/sim/recoil');
const { gunStats } = await import('../src/shared/weaponParts');
const { OwnRecoil } = await import('../src/client/game/ownRecoil');
type YouState = import('../src/shared/protocol').YouState;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const dt = 1 / TICK_HZ;

const room = new Room('GUNS', RULES.citySeed);
room.stop();
const pl = room.join('Shooter', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
// A long flat street near the middle of town (as scripts/accuracy.ts).
const mid = (s: (typeof w.city.segs)[number]) => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 });
const cx = w.city.segs.reduce((a, s) => a + mid(s).x, 0) / w.city.segs.length;
const cy = w.city.segs.reduce((a, s) => a + mid(s).y, 0) / w.city.segs.length;
const seg = w.city.segs
  .filter((s) => s.axis === 'h' && Math.abs(s.uy ?? 0) < 0.01 && !s.bridge && Math.abs(s.x1 - s.x0) > 60)
  .sort((a, b) => Math.hypot(mid(a).x - cx, mid(a).y - cy) - Math.hypot(mid(b).x - cx, mid(b).y - cy))[0];
const { x, y } = mid(seg);
for (const p of [...w.peds.values()]) if (p !== me) w.peds.delete(p.id);
w.vehicles.clear();
const RANGE = 20;
me.body.x = x - RANGE / 2; me.body.y = y; me.body.vx = me.body.vy = 0; me.body.alt = 0;
const target = spawnPed(w, pedIndex('civilian'), x + RANGE / 2, y, 0, false);
const pistol = weaponIndex('pistol'), smg = weaponIndex('smg'), shotgun = weaponIndex('shotgun'), rifle = weaponIndex('rifle');
const hold = (wi: number) => { cancelWeaponAction(me); me.weaponSeen = undefined; me.weapons = []; me.wi = giveWeapon(me, wi, 999); me.reloadT = 0; me.fireCd = 0; };
w.rebuildHashes();

// 1. At eye level, aimed and still, the first shot of every burst lands on the crosshair (the
//    target's chest at 20 m: aimed from the eyes, as the client's free aim sends it).
{
  hold(pistol);
  me.aim = 0; me.aimHeld = true; me.aimPitch = Math.atan2(EYE.h - 1.1, RANGE - EYE.fwd);
  let hits = 0;
  const N = 200;
  for (let k = 0; k < N; k++) {
    me.recoil = newRecoil(); me.fireCd = 0; me.trigger = true; me.triggerPrev = false;
    me.weapons[me.wi].clip = 15;
    target.hp = 1e6; target.armor = 0; target.dead = false;
    tryFire(w, me);
    if (target.hp < 1e6) hits++;
  }
  check(hits === N, `first shots on the crosshair at ${RANGE} m: ${hits} of ${N} hit`);
}

// The way a burst's bullets go, aimed at (0, 0), each shot `gap` s after the last: per shot, the
// mean and widest yaw and pitch off the aim over many bursts.
const burst = (wi: number, shots: number, gap: number, eye: boolean, aimed = true, speed = 0) => {
  const spec = gunStats(wi), out = Array.from({ length: shots }, () => ({ yaw: 0, pitch: 0, wide: 0 }));
  const N = 300;
  me.aimHeld = aimed; me.body.vx = speed; me.body.vy = 0;
  for (let n = 0; n < N; n++) {
    me.recoil = newRecoil();
    for (let k = 0; k < shots; k++) {
      const b = bullets(w, me, spec, 0, eye ? 0 : undefined, false)[0];
      out[k].yaw += b.yaw / N; out[k].pitch += (b.pitch ?? 0) / N;
      out[k].wide = Math.max(out[k].wide, Math.hypot(b.yaw, b.pitch ?? 0));
      recoilCool(me.recoil, recoilOf(spec), gap);
    }
  }
  me.body.vx = 0; me.aimHeld = true;
  return out;
};

// 2. At eye level the view climbs (the client's), so the server doesn't climb the shots again; the
//    cone opens with sustained fire. Fired level (the top-down view), the server climbs and drifts them.
{
  const rc = recoilOf(WEAPONS[rifle]);
  const eye = burst(rifle, 10, 1 / 9, true);
  check(Math.abs(eye[9].pitch) < 0.005 && Math.abs(eye[9].yaw) < 0.005, `eye level, the tenth rifle shot isn't climbed or drifted again (${eye[9].pitch.toFixed(4)}, ${eye[9].yaw.toFixed(4)})`);
  check(eye[0].wide <= rc.cone + 1e-9, `the first shot's in the gun's cone (${eye[0].wide.toFixed(4)} of ${rc.cone})`);
  check(eye[9].wide > 3 * eye[0].wide, `the tenth's cone is open (${eye[9].wide.toFixed(4)} rad)`);
  const top = burst(rifle, 10, 1 / 9, false);
  check(Math.sign(top[9].yaw) === Math.sign(rc.drift) && Math.abs(top[9].yaw) > 4 * Math.abs(rc.drift), `from above, a rifle drifts its own way (${top[9].yaw.toFixed(4)} rad after ten)`);
  check(top[9].wide > eye[9].wide, `and its climb throws shots wider (${top[9].wide.toFixed(4)} rad)`);
}

// 3. Aimed and still is tightest; from the hip wider; moving wider again.
{
  const r = newRecoil(), rc = recoilOf(WEAPONS[rifle]), run = me.spec.runSpeed;
  const aimed = spreadCone(r, rc, 0, run, true), hip = spreadCone(r, rc, 0, run, false), moving = spreadCone(r, rc, run, run, false);
  check(aimed < hip && hip < moving, `the rifle's cone: ${aimed.toFixed(4)} aimed, ${hip.toFixed(4)} from the hip, ${moving.toFixed(4)} running`);
  const still = burst(pistol, 1, 1, true, true)[0].wide, run1 = burst(pistol, 1, 1, true, false, run)[0].wide;
  check(run1 > 2 * still, `a pistol's first shot running from the hip strays ${(run1 / still).toFixed(1)}x as far`);
}

// 4. Each class kicks its own way: per shot a pistol more than an SMG, a shotgun most; a rifle's cone
//    tighter than an SMG's. A pistol's kick settles quicker than a rifle's.
{
  const rc = (wi: number) => recoilOf(WEAPONS[wi]);
  check(rc(pistol).kick > rc(smg).kick && rc(shotgun).kick > rc(pistol).kick, `kick a shot: SMG ${rc(smg).kick}, pistol ${rc(pistol).kick}, shotgun ${rc(shotgun).kick}`);
  check(rc(rifle).cone < rc(smg).cone, `rifle cone ${rc(rifle).cone} tighter than the SMG's ${rc(smg).cone}`);
  const settle = (wi: number) => {
    const r = newRecoil(), c = rc(wi);
    recoilShot(r, c, WEAPONS[wi].rate, 0);
    let t = 0;
    while (r.up > 0 && t < 5) { recoilCool(r, c, dt); t += dt; }
    return t;
  };
  check(settle(pistol) / rc(pistol).kick < settle(rifle) / rc(rifle).kick, `settling, a pistol's back ${(rc(pistol).recover / rc(rifle).recover).toFixed(1)}x quicker than a rifle`);
  // Tapped, a pistol stays near cold; held flat out, it heats.
  const heat = (gap: number) => {
    const r = newRecoil(), c = rc(pistol);
    for (let k = 0; k < 6; k++) { recoilShot(r, c, WEAPONS[pistol].rate, 0); for (let t = 0; t < gap - 1e-9; t += dt) recoilCool(r, c, dt); }
    return r.heat;
  };
  check(heat(0.6) < 0.1 && heat(0.25) > 0.5, `tapped, a pistol stays cool (${heat(0.6).toFixed(2)}); fired flat out it heats (${heat(0.25).toFixed(2)})`);
}

// 5. NPCs feel their recoil too: a gang soldier's SMG burst climbs, and strays wider shot by shot.
{
  const npc = spawnPed(w, pedIndex('v22_soldier'), x - RANGE / 2, y + 3, 0, false);
  npc.weapons = []; npc.wi = giveWeapon(npc, smg, 999);
  const spec = gunStats(smg);
  let first = 0, sixth = 0;
  const N = 300;
  for (let n = 0; n < N; n++) {
    npc.recoil = newRecoil();
    for (let k = 0; k < 6; k++) {
      const b = bullets(w, npc, spec, 0, undefined, false)[0];
      if (k === 0) first += Math.abs(b.yaw) / N; else if (k === 5) sixth += Math.abs(b.yaw) / N;
      recoilCool(npc.recoil, recoilOf(spec), 1 / spec.rate);
    }
  }
  check(npc.recoil!.up > 0 && sixth > first * 1.15, `an NPC's SMG climbs (${npc.recoil!.up.toFixed(3)} rad) and strays wider: ${first.toFixed(3)} to ${sixth.toFixed(3)} rad`);
  w.peds.delete(npc.id);
}

// 6. The client counts your shots as the server fires them, a weapon just taken out waiting to come
//    up on both: the same number in a second of full auto, one a pull for a pistol, none past an
//    empty magazine. `pull(k)`: the trigger held on tick k.
{
  const TICKS = TICK_HZ;
  const serverShots = (wi: number, pull: (k: number) => boolean, clip?: number) => {
    hold(wi); me.aimPitch = 0; me.recoil = newRecoil(); equipWeapon(me, me.wi);
    const h = me.weapons[me.wi];
    if (clip !== undefined) h.clip = clip;
    const start = h.clip;
    me.triggerPrev = false;
    for (let k = 0; k < TICKS; k++) { tickWeapon(me, dt); me.trigger = pull(k); tryFire(w, me); }
    me.trigger = false; me.reloadT = 0;
    return start - h.clip;
  };
  const clientShots = (wi: number, pull: (k: number) => boolean, clip: number) => {
    const own = new OwnRecoil(), you = { mode: Mode.Foot, w: [[wi, 999, clip, 1]], wi: 0, rl: 0 } as unknown as YouState;
    let n = 0;
    for (let k = 0; k < TICKS; k++) {
      own.tick(dt, you, pull(k) ? 1 : 0, true);
      if (own.r.since === 0) n++;
      own.frame(dt);
    }
    return n;
  };
  const held = () => true, taps = (k: number) => k % 4 < 2, again = (k: number) => k !== 12;
  for (const [name, wi, pull, clip] of [['rifle held', rifle, held, 30], ['pistol held', pistol, held, 15], ['pistol pulled again', pistol, again, 15],
    ['pistol tapped', pistol, taps, 15], ['SMG held, three rounds in', smg, held, 3]] as const) {
    const sv = serverShots(wi, pull, clip), cl = clientShots(wi, pull, clip);
    check(cl === sv, `${name}: the server fires ${sv}, the client counts ${cl}`);
  }
}

console.log(failures ? `${failures} check(s) failed` : 'all gunplay checks passed');
process.exit(failures ? 1 : 0);
