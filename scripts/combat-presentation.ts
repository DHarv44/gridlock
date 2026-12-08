// Presentation routing without a browser: retain all traces, coalesce impulses, honor accessibility.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { weaponIndex } from '../src/shared/packs';
import { FX, HIT } from '../src/shared/protocol';
import { Crosshair } from '../src/client/hud/crosshair';
import { routeFx } from '../src/client/game/fxRouter';
import { firstDischarge } from '../src/client/game/shotFeedback';
import { setCameraShake, setDamageFlashes, damageFlashScale, shakeScale } from '../src/client/game/accessSettings';
import { EyeKick } from '../src/client/render/eyeKick';
import { ChaseCamera } from '../src/client/render/camera';
import { newRecoil, recoilShot } from '../src/shared/sim/recoil';
import { ACTION, actionLabel, actionProgress } from '../src/shared/sim/weaponAction';
const wi = weaponIndex('shotgun'), shot = [FX.Shot, 1, 2, 5, 2, wi, HIT.flesh, 5, 1.2, 1.2, 6, 2, 14, 99, 3];
let traces = 0, sounds = 0, jolts = 0, batches = 0;
routeFx(Array.from({ length: 8 }, () => [...shot]), { shot: () => traces++ } as never,
  { play: () => sounds++ } as never, { all: new Map() } as never, { kick: () => jolts++ } as never,
  null, 5, () => null, { events: () => batches++ } as never);
assert.deepEqual([traces, sounds, jolts, batches], [8, 1, 1, 1]);
console.log('PASS eight pellets keep eight tracers but use one firing sound, camera impulse and feedback batch');
const seen = new Set<number>(); assert.equal(firstDischarge(shot, seen), true); assert.equal(firstDischarge(shot, seen), false);
assert.equal(firstDischarge([...shot.slice(0, 13), 100], seen), true); assert.equal(firstDischarge(shot.slice(0, 13), seen), true);
console.log('PASS shared first-person/FX discharge filter distinguishes another shot and legacy effects');
setCameraShake('off'); setDamageFlashes('off');
const eye = new EyeKick(), cam = new THREE.PerspectiveCamera();
eye.kick(1); eye.flinch(1, 1); eye.blast(0, 0, 10); eye.apply(cam, 1 / 60, 1);
assert.deepEqual(cam.position.toArray(), [0, 0, 0]); assert.deepEqual(cam.quaternion.toArray(), [0, 0, 0, 1]);
const top = new ChaseCamera(cam); top.kick(1, 0, 1);
assert.equal((top as unknown as { kickX: number }).kickX, 0);
assert.equal(damageFlashScale(), 0); setDamageFlashes('reduced'); assert.equal(damageFlashScale(), .4); assert.equal(shakeScale(), 0);
const recoil = newRecoil(); recoilShot(recoil, { kick: .1, drift: .01, recover: 1, cone: .01, bloom: .01, move: 1, hip: 1 }, 4, 0);
assert.ok(recoil.up > 0 && recoil.heat > 0, 'accessibility never removes functional recoil');
setCameraShake('full'); setDamageFlashes('full');
console.log('PASS damage flashes and camera motion are independently adjustable without changing functional recoil');
assert.equal(actionLabel([ACTION.equip, .1, .2, 1]), 'Readying');
assert.equal(actionLabel([ACTION.reload, .1, 1.2, 1]), 'Reloading');
assert.equal(actionLabel([ACTION.settle, 1, 1.2, 1]), 'Chambering');
assert.equal(actionProgress([ACTION.reload, .6, 1.2, 1]), .5);
assert.equal(actionProgress(), -1);
console.log('PASS action labels and progress use the shared clock instead of guessing completion');

// Reflow must see neither outcome class; otherwise the shared CSS animation never restarts after a kill.
const classes = new Set<string>();
const element = { dataset: {} as Record<string, string>, classList: {
  toggle: (c: string, on: boolean) => { if (on) classes.add(c); else classes.delete(c); },
  remove: (...names: string[]) => names.forEach(c => classes.delete(c)),
  add: (c: string) => classes.add(c),
}, get offsetWidth() { assert.ok(!classes.has('hit') && !classes.has('killed')); return 1; } };
const label = { textContent: '' };
const reticle = Object.assign(Object.create(Crosshair.prototype), { el: element, confirmation: label }) as Crosshair;
for (const kind of ['head', 'kill', 'hit', 'break', 'kill'] as const) {
  reticle.confirm(kind); assert.equal(classes.has('hit'), kind !== 'kill'); assert.equal(classes.has('killed'), kind === 'kill');
}
assert.equal(label.textContent, 'ELIMINATED');
console.log('PASS confirmation animation restarts across headshot, kill and subsequent hit transitions');

// A rocket is fired from its barrel, not animated/sounded like a hand-thrown grenade.
let throws = 0; const voices: string[] = []; jolts = 0;
for (const id of ['grenade', 'rpg', 'grenade_launcher']) {
  routeFx([[FX.Throw, 5, weaponIndex(id), 1, 2, 1.4, 0]], {} as never,
    { play: (name: string) => voices.push(name) } as never, { all: new Map() } as never,
    { kick: () => jolts++ } as never, { swing: () => throws++ } as never, 5);
}
assert.deepEqual(voices, ['throw', 'rocket', 'launcher']); assert.equal(throws, 1); assert.equal(jolts, 2);
console.log('PASS launchers use firing audio/recoil while grenades retain the throw animation');
