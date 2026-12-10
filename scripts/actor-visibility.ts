// World matrices of newly visible actors match ordinary Three.js groups, even with
// their limbs moving while hidden and their passengers moving between parents.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ActorRoot } from '../src/client/render/actorRoot';

const N = 4, PARTS = 12, FRAMES = 2048;
function fixture(Root: typeof THREE.Group) {
  const scene = new THREE.Scene();
  const actors: { root: THREE.Group; parts: THREE.Group[] }[] = [];
  const count = { visits: 0 };
  for (let k = 0; k < N; k++) {
    const root = new Root(), parts: THREE.Group[] = [];
    scene.add(root);
    for (let j = 0; j < PARTS; j++) {
      const p = new THREE.Group();
      (j % 4 === 0 ? root : parts[j - 1]).add(p);
      p.position.set(j / 7, j / 9, k / 3);
      const normal = p.updateMatrixWorld;
      p.updateMatrixWorld = function(force?: boolean): void {
        count.visits++;
        normal.call(this, force);
      };
      parts.push(p);
    }
    actors.push({ root, parts });
  }
  return { scene, actors, count };
}
const old = fixture(THREE.Group), fast = fixture(ActorRoot);
let checks = 0, reentries = 0;
const wasVisible = Array(N).fill(false);
function step(world: ReturnType<typeof fixture>, f: number): void {
  const { scene, actors } = world;
  scene.position.x = Math.sin(f / 27) * 3;
  scene.rotation.y = Math.cos(f / 43) * 0.2;
  // A rider moves between the vehicle and the street as the camera moves.
  (f % 53 < 27 ? actors[1].root : scene).add(actors[3].root);
  actors.forEach(({ root, parts }, k) => {
    const seen = f % (17 + k * 6) < 4 + k;
    root.visible = seen && !(k === 0 && f % 97 < 3); // first-person body
    root.matrixWorldAutoUpdate = k === 2 || seen; // robots, people, cars
    root.position.set(k * 15 + Math.sin(f / 13 + k), 0, Math.cos(f / 17 + k));
    root.rotation.y = Math.sin(f / 23 + k);
    for (let j = 0; j < parts.length; j++) {
      const p = parts[j];
      p.rotation.y = (f + j) * 0.003;
      p.position.y = j / 9 + Math.sin(f / 11 + j);
      p.visible = f % 11 !== 0 || j % 3 !== 0;
    }
  });
  scene.updateMatrixWorld(f % 3 === 0);
  if (f % 9 === 0) scene.updateMatrixWorld(true); // extra shadow / camera pass
}
for (let f = 0; f < FRAMES; f++) {
  step(old, f);
  step(fast, f);
  for (let k = 0; k < N; k++) {
    const a = old.actors[k], b = fast.actors[k];
    const visible = b.root.visible && b.root.parent!.visible;
    if (visible && !wasVisible[k]) reentries++;
    wasVisible[k] = visible;
    if (!visible) continue;
    for (let j = -1; j < PARTS; j++) {
      const before = (j < 0 ? a.root : a.parts[j]).matrixWorld.elements;
      const after = (j < 0 ? b.root : b.parts[j]).matrixWorld.elements;
      for (let n = 0; n < 16; n++) {
        assert.ok(Math.abs(before[n] - after[n]) < 1e-8,
          'world matrix mismatch at frame ' + f + ', actor ' + k + ', part ' + j);
        checks++;
      }
    }
  }
  // Other engine callers may explicitly request world matrices at any time.
  if (f % 31 === 0) for (let k = 0; k < N; k++) {
    if (!fast.actors[k].root.visible) continue;
    old.actors[k].root.updateWorldMatrix(true, true);
    fast.actors[k].root.updateWorldMatrix(true, true);
  }
}
assert.ok(reentries > 150, 'returns to view were exercised');
assert.ok(fast.count.visits < old.count.visits / 2, 'hidden descendants were skipped');
console.log('actor visibility: ' + checks + ' matrix comparisons, ' + reentries +
  ' returns, child visits ' + old.count.visits + ' -> ' + fast.count.visits);
