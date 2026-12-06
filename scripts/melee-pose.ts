// Headless checks of the melee swing poses (render/meleePose.ts, render/fpSwing.ts, render/keyframes.ts):
// the curve passes through every key; a swing starts and ends where the weapon rests (no pop going
// into or out of one); the weapon is out in front as the server lands the blow, wound back behind
// the shoulder before it and wrapped across after; a heavy one is wound up further and steps in
// further than a light one; first person starts and ends at rest and crosses the view from right
// to left; and a wind-up that grows heavy carries on from where it was.
// `npx tsx scripts/melee-pose.ts`
export {};
const THREE = await import('three');
const { sampleKeys } = await import('../src/client/render/keyframes');
const { blowPose } = await import('../src/client/render/meleePose');
const { fpBlow } = await import('../src/client/render/fpSwing');
const { makePose, weaponPose } = await import('../src/client/render/weaponPose');
const { blowProgress, grownProgress, LOADED, THROUGH } = await import('../src/shared/meleeSwing');
type HoldInfo = import('../src/client/render/weaponPose').HoldInfo;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;

// The curve goes through its keys, and between them stays continuous.
const keys = [[0, 0, 1], [0.3, 2, 0], [0.6, -1, 3], [1, 0, 0]];
const out: number[] = [];
check(keys.every((k) => { sampleKeys(keys, k[0], out); return near(out[0], k[1]) && near(out[1], k[2]); }), 'the curve passes through every key');
let jump = 0, prev = sampleKeys(keys, 0, [])[0];
for (let u = 0.001; u <= 1; u += 0.001) { const v = sampleKeys(keys, u, out)[0]; jump = Math.max(jump, Math.abs(v - prev)); prev = v; }
check(jump < 0.02, `and runs smoothly between them (biggest step ${jump.toFixed(4)})`);

// Third person: held ways that swing, at rest at both ends of a blow.
const holds: [string, HoldInfo][] = [
  ['bat', { grip: 'bat', butt: -0.1, support: new THREE.Vector3(-0.09, 0, 0), tilt: 0 }],
  ['one-handed', { grip: 'blade', butt: -0.1, support: null, tilt: 1.2 }],
  ['short blade', { grip: 'stab', butt: -0.05, support: null, tilt: 0.35 }],
];
const p = makePose(), rest = makePose();
for (const [name, h] of holds) {
  for (const heavy of [0, 1]) {
    weaponPose(h, false, 0, null, rest);
    const ends = [0, 1].every((u) => { blowPose(h, u, heavy, p); return p.g.distanceTo(rest.g) < 0.02 && p.q.angleTo(rest.q) < 0.05 && near(p.yaw, rest.yaw, 0.02); });
    check(ends, `${name}${heavy ? ' (heavy)' : ''}: starts and ends where it rests`);
  }
  // Out in front at contact (the middle of the arc), drawn back before, across after.
  const fwd = (u: number, heavy = 0) => { blowPose(h, u, heavy, p); return new THREE.Vector3(1, 0, 0).applyQuaternion(p.q); };
  const at = 0.46;
  check(fwd(at).x > 0.8, `${name}: pointing ahead as it lands (${fwd(at).x.toFixed(2)})`);
  if (h.grip !== 'stab') {
    check(fwd(LOADED).x < 0, `${name}: drawn back behind when wound up (${fwd(LOADED).x.toFixed(2)})`);
    blowPose(h, LOADED, 0, p); const zIn = p.g.z;
    blowPose(h, 0.6, 0, p);
    check(zIn > 0.3 && p.g.z < 0, `${name}: from the right side across to the left (${zIn.toFixed(2)} → ${p.g.z.toFixed(2)})`);
  }
  blowPose(h, LOADED, 0, p); const yl = p.yaw;
  blowPose(h, LOADED, 1, p);
  check(p.yaw <= yl, `${name}: a heavy one coils further around (${yl.toFixed(2)} → ${p.yaw.toFixed(2)})`);
}

// First person: at rest at both ends, through the middle of the view at contact.
const b = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fx: 0, fy: 0, fz: 0 };
for (const grip of ['bat', 'blade', 'stab', 'fists'] as const) {
  const still = [0, 1].every((u) => fpBlow(grip, u, 0.5, b) && Object.values(b).every((v) => near(v, 0)));
  check(still, `first person ${grip}: starts and ends at rest`);
}
fpBlow('bat', LOADED, 0, b); const xLoaded = b.x, yawLoaded = b.yaw;
fpBlow('bat', 0.56, 0, b);
check(b.x < xLoaded - 0.3 && b.yaw > yawLoaded + 1.5, `first person bat: swept across from right to left (x ${xLoaded.toFixed(2)} → ${b.x.toFixed(2)}, turned ${(b.yaw - yawLoaded).toFixed(2)})`);
check(!fpBlow('pistol', 0.5, 0, b), 'guns have no swing');

// A wind-up that grows heavy carries on from where it was.
const light = { windUp: 0.3, active: 0.15, recovery: 0.3 };
const u0 = blowProgress(light, 0.2)!;
const heavyT = { windUp: 0.2 + 0.33, active: 0.15, recovery: 0.4 };
const from = { u: u0, t: 0.2 };
const u1 = grownProgress(heavyT, 0.2, from)!, u2 = grownProgress(heavyT, 0.4, from)!, u3 = grownProgress(heavyT, heavyT.windUp + 0.001, from)!;
check(near(u1, u0, 1e-3) && u2 > u1 && u2 < LOADED && near(u3, LOADED, 0.01), `grown heavy, the wind-up carries on (${u0.toFixed(2)} → ${u2.toFixed(2)} → ${u3.toFixed(2)})`);
check(near(blowProgress(light, light.windUp + light.active - 1e-9)!, THROUGH, 1e-3), 'the arc is through at THROUGH');

console.log(failures ? `${failures} check(s) failed` : 'all melee-pose checks passed');
process.exit(failures ? 1 : 0);
