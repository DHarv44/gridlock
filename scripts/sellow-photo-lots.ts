// Sellow's end-to-end photo request uses the lot ID, not a business's street-junction
// waypoint, and releases protected ground tiles after a successful or failed shot.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ListingPhotos } from '../src/client/render/listingPhotos';
import { Ground } from '../src/client/render/ground';
import { CHUNK, GROUND_PX } from '../src/client/render/groundPaint';
import { MAP_W, type City } from '../src/shared/world/cityTypes';
import type { Stage } from '../src/client/render/scene';

const previousDocument = (globalThis as { document?: Document }).document;
const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
let draws = 0, graded = 0, photosReady = 0, snapshots = 0, holds = 0, releases = 0;
let captured: { x: number; y: number } | null = null;
let failNext = false;
const canvas = {
  width: 0, height: 0,
  getContext: () => ({
    drawImage: (...args: unknown[]) => {
      draws++;
      assert.equal(args.length, 9, 'the crop is rendered at the original listing resolution');
      assert.deepEqual(args.slice(5), [0, 0, 480, 320]);
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      assert.equal(w, 480); assert.equal(h, 320);
      const data = new Uint8ClampedArray(w * h * 4);
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
      return { data };
    },
    putImageData: () => { graded++; },
  }),
  toDataURL: (kind: string, quality: number) => {
    assert.equal(kind, 'image/jpeg'); assert.equal(quality, 0.86);
    return jpeg;
  },
};
Object.assign(globalThis, { document: { createElement: (name: string) => {
  assert.equal(name, 'canvas');
  return canvas;
} } });
try {
  const renderer = { domElement: { width: 960, height: 600 } };
  const stage = { renderer, snapshot: (_cam: THREE.Camera, _time: number, x: number, y: number) => {
    snapshots++; captured = { x, y };
    if (failNext) { failNext = false; throw Error('simulated WebGL read failure'); }
  } } as unknown as Stage;
  let paint = 0;
  const ground = {
    prepare: () => { holds++; return ++paint > 2; },
    releasePrepared: () => { releases++; },
  } as unknown as Ground;
  // A broker is located at the road junction (10,10); its actual office is
  // far away. The old 14 m proximity search would pick the unrelated lot.
  const near = { x0: 0, y0: 0, x1: 20, y1: 20 };
  const office = { x0: 400, y0: 400, x1: 420, y1: 420 };
  const city = { lots: [
    { id: 0, rect: near, front: 2, building: { rect: near, h: 8 } },
    { id: 1, rect: office, front: 2, building: { rect: office, h: 15 } },
  ] } as unknown as City;
  const walking = new THREE.Group(), uNight = { value: 0.38 };
  const photos = new ListingPhotos(stage, ground, city, uNight, function* () { yield walking; });
  photos.onReady = () => { photosReady++; };
  const broker = { key: 'firm:4', lot: 1, x: 10, y: 10, price: 15000 };
  assert.equal(photos.photo(broker), '', 'new request starts as a placeholder');
  photos.pump(); photos.pump();
  assert.equal(photos.photo(broker), '', 'ground preparation may take multiple frames');
  assert.equal(releases, 0, 'pending shot retains prepared tiles');
  photos.pump();
  assert.equal(photos.photo(broker), jpeg, 'the distant business photo is captured');
  assert.deepEqual(captured, { x: 410, y: 410 }, 'the photo aims at the lot, not the junction');
  assert.equal(photosReady, 1);
  assert.equal(releases, 1);
  assert.equal(walking.visible, true);
  assert.equal(uNight.value, 0.38);
  assert.equal(photos.photo(broker), jpeg, 'the completed JPEG is cached');

  // Bad coordinates/lot data must not permanently cache a missing photo.
  const missing = { key: 'firm:5', lot: 99, x: 10, y: 10, price: 15000 };
  photos.photo(missing); photos.pump();
  assert.equal(photos.photo({ ...missing, lot: 1 }), '', 'an invalid lot can be retried');
  photos.pump();
  assert.equal(photos.photo({ ...missing, lot: 1 }), jpeg);
  assert.equal(photosReady, 2);

  // A failed draw must restore actors and lighting, release tiles, and allow retry.
  const failed = { key: 'firm:6', lot: 1, x: 10, y: 10, price: 15000 };
  failNext = true;
  photos.photo(failed); photos.pump();
  assert.equal(walking.visible, true, 'failed capture restores hidden actors');
  assert.equal(uNight.value, 0.38, 'failed capture restores night lighting');
  assert.equal(releases, 3, 'failed capture releases ground pins');
  photos.photo(failed); photos.pump();
  assert.equal(photos.photo(failed), jpeg, 'failed capture can be retried');
  assert.equal(releases, 4);
  assert.equal(photosReady, 3);
  assert.equal(draws, 3); assert.equal(graded, 3); assert.equal(snapshots, 4);
  assert.equal(canvas.width, 480); assert.equal(canvas.height, 320);

  // Real Ground eviction: while a distant photo is pending, protect its full
  // tile footprint even though the normal frame counter has advanced.
  const scene = new THREE.Scene(), cache = new Map<number, unknown>();
  const ncols = Math.ceil(MAP_W / CHUNK), wanted = ncols + 2, old = 0;
  const chunk = (used: number) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial());
    const tex = new THREE.Texture();
    tex.image = { width: CHUNK * GROUND_PX, height: CHUNK * GROUND_PX };
    scene.add(mesh);
    return { mesh, tex, used, brush: [] };
  };
  cache.set(wanted, chunk(0)); cache.set(old, chunk(0));
  const dummy = Object.create(Ground.prototype) as Ground;
  Object.assign(dummy, {
    chunks: cache, scene, frame: 10, cacheBytes: 0,
    job: null, preparedPhoto: new Set<number>(), geo: new THREE.BufferGeometry(),
  });
  assert.equal(dummy.prepare({ x0: 2 * CHUNK + 1, y0: CHUNK + 1, x1: 3 * CHUNK - 1, y1: 2 * CHUNK - 1 }), true);
  const evict = (dummy as unknown as { evict(): void }).evict.bind(dummy);
  (dummy as unknown as { frame: number }).frame++;
  evict();
  assert.ok(cache.has(wanted), 'pending distant photo tile cannot be evicted');
  assert.ok(!cache.has(old), 'unrelated old tile may still be evicted');
  dummy.releasePrepared();
  (dummy as unknown as { frame: number }).frame++;
  evict();
  assert.ok(!cache.has(wanted), 'released photo tiles rejoin the normal memory budget');
  console.log('Sellow photo lookup: distant businesses, ground protection, retries and capture cleanup passed.');
} finally {
  Object.assign(globalThis, { document: previousDocument });
}
