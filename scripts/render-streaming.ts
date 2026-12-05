// Exercise the production far-terrain cache and mirror scheduler with the browser boundaries stubbed.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CityMap, generateCity } from '../src/shared/world/city';
import { FarGround } from '../src/client/render/farGround';
import { mirrors, type MirrorKind } from '../src/client/render/mirrorView';

class TileWorker {
  static last: TileWorker;
  request?: { seed: number; universe: string; i: number; j: number };
  onmessage?: (event: { data: Uint8ClampedArray | null }) => void;
  terminated = false;
  constructor() { TileWorker.last = this; }
  postMessage(request: typeof this.request) { this.request = request; }
  terminate() { this.terminated = true; }
}
Object.assign(globalThis, { Worker: TileWorker, OffscreenCanvas: class {},
  document: { createElement: () => ({ getContext: () => { throw Error('far tile read on main thread'); } }) } });
const scene = new THREE.Scene();
const ground = new FarGround(scene, new CityMap(generateCity(1337)),
  { capabilities: { getMaxAnisotropy: () => 1 } } as THREE.WebGLRenderer);
const finish = (steps: Generator<void>) => { for (const _ of steps) { /* consume the build */ } };
finish(ground.build(4, 2, 1, 10));
const worker = TileWorker.last;
assert.deepEqual(worker.request, { seed: 1337, universe: 'bayhaven', i: 2, j: 1 });
assert.equal(ground.full, true);
const pixels = new Uint8ClampedArray(64 * 64 * 4).fill(255);
worker.onmessage!({ data: pixels });
ground.update(11, 1);
assert.ok(ground.has(4));
assert.equal(ground.full, false);
finish(ground.build(5, 3, 1, 12));
ground.drop(5); // A near tile finished before the worker replied.
worker.onmessage!({ data: pixels });
assert.equal(ground.has(5), false);
assert.equal(ground.size, 1);
ground.update(330, 0);
assert.equal(ground.size, 0);
finish(ground.build(6, 4, 1, 331));
worker.onmessage!({ data: null });
assert.equal(worker.terminated, true);
assert.equal(ground.full, false);

const car = new THREE.Group();
const fog = new THREE.Fog(0xffffff, 220, 890);
scene.fog = fog;
const glass = { rear: new THREE.Mesh(), left: new THREE.Mesh(), right: new THREE.Mesh() };
for (const kind of ['rear', 'left', 'right'] as const) {
  glass[kind].geometry = new THREE.BoxGeometry();
  glass[kind].material = mirrors.material(kind);
  car.add(glass[kind]);
}
let time = 0;
Object.defineProperty(performance, 'now', { value: () => time });
for (const hz of [30, 60, 144]) for (const high of [false, true]) {
  const targets: THREE.Texture[] = [];
  const original = new THREE.WebGLRenderTarget();
  let target = original;
  const renderer = { shadowMap: { autoUpdate: true }, getRenderTarget: () => target,
    setRenderTarget: (t: THREE.WebGLRenderTarget) => { target = t; },
    render: () => { assert.equal(fog.far, 180); targets.push(target.texture); } } as unknown as THREE.WebGLRenderer;
  mirrors.draw(renderer, scene, high); // Leave the previous car.
  for (let frame = 0; frame < hz * 5; frame++) {
    time += 1000 / hz;
    mirrors.want(car, glass);
    mirrors.draw(renderer, scene, high);
    assert.equal(target, original);
    assert.ok(renderer.shadowMap.autoUpdate);
    assert.equal(fog.near, 220); assert.equal(fog.far, 890);
  }
  assert.ok(targets.length > 0);
  assert.ok(targets.length <= 5 * (high ? 48 : Math.min(20, hz / 2)) + 1);
  const order: MirrorKind[] = high ? ['rear', 'left', 'rear', 'right'] : ['rear'];
  targets.forEach((tex, i) => assert.equal(tex, mirrors.material(order[i % order.length]).map));
}
console.log('Far tile delivery, cancellation, eviction, worker failure and mirror cadence passed.');

// Both menus use this preference. Even a request queued before switching off must skip
// the draw. On returning to the seat, cloned glass materials must also lose the old image.
const { mirrorReflections, setMirrorReflections } = await import('../src/client/game/mirrorSettings');
const saved = new Map<string, string>();
Object.assign(globalThis, { localStorage: { setItem: (key: string, value: string) => saved.set(key, value) } });
for (const k of ['rear', 'left', 'right'] as const) glass[k].material = mirrors.material(k).clone();
const unused = { shadowMap: {}, getRenderTarget: () => { throw Error('disabled mirror pass'); } } as unknown as THREE.WebGLRenderer;
mirrors.want(car, glass);
setMirrorReflections(false);
mirrors.draw(unused, scene, true);
for (const high of [false, true]) {
  mirrors.want(car, glass);
  mirrors.draw(unused, scene, high);
  for (const k of ['rear', 'left', 'right'] as const) assert.notEqual((glass[k].material as THREE.MeshBasicMaterial).map, mirrors.material(k).map);
}
assert.equal(saved.get('gridlock.mirrorReflections'), 'off');
setMirrorReflections(true);
assert.equal(mirrorReflections(), true);
mirrors.want(car, glass);
for (const k of ['rear', 'left', 'right'] as const) assert.equal((glass[k].material as THREE.MeshBasicMaterial).map, mirrors.material(k).map);

const { TileBatches } = await import('../src/client/render/tileBatches');
const batches = new TileBatches(), street = new THREE.Scene(), box = new THREE.BoxGeometry();
const east = batches.add(200, 0, 'solid', box), west = batches.add(-200, 0, 'solid', box);
batches.build(street);
const matrix = new THREE.Matrix4();
east.setMatrix(matrix.makeTranslation(200, 0, 0));
west.setMatrix(matrix.makeTranslation(-200, 0, 0));
batches.flush();
const cameraAt = (x: number) => {
  const c = new THREE.PerspectiveCamera(60, 1, 1, 100);
  c.position.set(x, 0, 20); c.lookAt(x, 0, 0); c.updateMatrixWorld();
  return c;
};
const front = cameraAt(200), rear = cameraAt(-200);
const shadow = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(rear.projectionMatrix, rear.matrixWorldInverse));
const visibleMeshes = () => street.children.filter(o => o.visible) as THREE.InstancedMesh[];
batches.prepare(street, front, true, shadow);
const head = visibleMeshes().find(o => !o.castShadow)!;
const caster = visibleMeshes().find(o => o.castShadow)!;
const drawGroup = new THREE.Group();
assert.equal(head.count, 1);
head.getMatrixAt(0, matrix); assert.equal(matrix.elements[12], 200);
assert.equal(caster.count, 0);
caster.onBeforeShadow(unused, street, front, rear, box, caster.material as THREE.Material, drawGroup);
assert.equal(caster.count, 1);
caster.getMatrixAt(0, matrix); assert.equal(matrix.elements[12], -200);
caster.onAfterShadow(unused, street, front, rear, box, caster.material as THREE.Material, drawGroup);
assert.equal(caster.count, 0);
const version = head.instanceMatrix.version;
batches.prepare(street, rear, false, null);
assert.equal(head.visible, false);
assert.equal(caster.visible, false);
visibleMeshes()[0].getMatrixAt(0, matrix); assert.equal(matrix.elements[12], -200);
batches.prepare(street, front, true, null);
assert.equal(head.instanceMatrix.version, version, 'returning from a mirror reuses the main view');
east.setColor(new THREE.Color(0x123456));
east.setMatrix(matrix.makeTranslation(202, 1, 0));
batches.flush(); batches.prepare(street, front, true, null);
const actual = new THREE.Color();
head.getColorAt(0, actual); assert.equal(actual.getHex(), 0x123456);
head.getMatrixAt(0, matrix); assert.equal(matrix.elements[12], 202);
east.setVisible(false); batches.flush(); batches.prepare(street, front, true, null);
assert.equal(visibleMeshes().length, 0);
east.setVisible(true); batches.flush(); batches.prepare(street, front, true, null);
assert.equal(head.count, 1);
console.log('Mirror toggle, per-camera prop packing, offscreen shadows and live prop edits passed.');
