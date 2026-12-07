// Inspect the shipped asset with the same Draco decoder the game loads.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { passengerEye, sizeBasedEye } from '../src/client/game/seatLayout';
import { Ray, Triangle, Vector3 } from 'three';
import { DEFAULT_LOOK, PLAYER_ARCHETYPE, VEHICLES } from '../src/shared/packs';
import { HAIRSTYLES } from '../src/shared/packs/hairstyles';
import { HATS, HEIGHTS } from '../src/shared/packs/wardrobe';
import { dressOf, PED_EYE_Y, piecesOf } from '../src/client/render/pedDress';

type Vec = [number, number, number];
interface Node { children?: number[]; mesh?: number; translation?: Vec; extras?: { model?: string; eye?: Vec; seat_eyes?: Record<number, Vec>; anim?: string } }
interface Primitive { material: number; extensions: { KHR_draco_mesh_compression: { bufferView: number; attributes: { POSITION: number } } } }
const file = readFileSync(new URL('../src/client/models/vehicles.glb', import.meta.url));
const jsonSize = file.readUInt32LE(12);
const kit = JSON.parse(file.toString('utf8', 20, 20 + jsonSize)) as {
  nodes: Node[]; meshes: { primitives: Primitive[] }[]; materials: { name: string }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
};
const roots = new Map(kit.nodes.filter(n => n.extras?.model).map(n => [n.extras!.model!, n]));
const lib = dirname(createRequire(import.meta.url).resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.wasm'));
const factory = runInNewContext(readFileSync(join(lib, 'draco_wasm_wrapper.js'), 'utf8') + '\nDracoDecoderModule', { TextDecoder, WebAssembly, console });
const draco = await factory({ wasmBinary: readFileSync(join(lib, 'draco_decoder.wasm')) });

function triangles(p: Primitive, offset: Vec): Triangle[] {
  const ext = p.extensions.KHR_draco_mesh_compression, view = kit.bufferViews[ext.bufferView];
  const start = 28 + jsonSize + (view.byteOffset ?? 0);
  const bytes = new Int8Array(file.buffer, file.byteOffset + start, view.byteLength);
  const decoder = new draco.Decoder(), mesh = new draco.Mesh(), source = new draco.DecoderBuffer();
  const points = new draco.DracoFloat32Array(), face = new draco.DracoInt32Array();
  try {
    source.Init(bytes, bytes.length);
    assert.ok(decoder.DecodeBufferToMesh(source, mesh).ok());
    decoder.GetAttributeFloatForAllPoints(mesh, decoder.GetAttributeByUniqueId(mesh, ext.attributes.POSITION), points);
    const verts = Array.from({ length: mesh.num_points() }, (_, i) =>
      new Vector3(points.GetValue(i * 3) + offset[0], points.GetValue(i * 3 + 1) + offset[1], points.GetValue(i * 3 + 2) + offset[2]));
    return Array.from({ length: mesh.num_faces() }, (_, i) => {
      decoder.GetFaceFromMesh(mesh, i, face);
      return new Triangle(verts[face.GetValue(0)], verts[face.GetValue(1)], verts[face.GetValue(2)]);
    });
  } finally {
    for (const obj of [face, points, source, mesh, decoder]) draco.destroy(obj);
  }
}

// An uncovered bun can be taller than a fedora. Use the actual pieces across every hat,
// hairstyle and height, keeping short characters seated at their regular cushion height.
let headroom = 0;
for (const hat of HATS.keys()) for (const hairStyle of HAIRSTYLES.keys()) for (const height of HEIGHTS.keys()) {
  const d = dressOf(0, PLAYER_ARCHETYPE, null, { ...DEFAULT_LOOK, hat, hairStyle, height });
  const top = Math.max(...piecesOf(d).head.map(([[, , h, , , y]]) => y + h / 2));
  headroom = Math.max(headroom, 0.9 * (top * d.height - Math.max(1.72, PED_EYE_Y * d.height)));
}
const down = new Ray(new Vector3(), new Vector3(0, -1, 0)), hit = new Vector3();
let seats = 0, pairs = 0;
for (const spec of VEHICLES) {
  const id = spec.bodyModelId ?? spec.id, root = roots.get(id);
  if (!root || !spec.seats) continue;
  const roof: Triangle[] = [], mirror: Vector3[] = [];
  for (const i of root.children ?? []) {
    const child = kit.nodes[i];
    if (child.mesh === undefined) continue;
    for (const p of kit.meshes[child.mesh].primitives) {
      const mat = kit.materials[p.material].name, body = !child.extras?.anim;
      const lining = mat === 'headliner' || (body && (mat === 'glass' || (id === 'army_truck' && mat === 'canvas') ||
        (id === 'metro' && mat === 'stainless') || (['trawler', 'lobster_boat', 'cruiser'].includes(id) && mat === 'white')));
      if (!lining && mat !== 'door_mirror') continue;
      const tris = triangles(p, child.translation ?? [0, 0, 0]);
      if (lining) roof.push(...tris);
      else for (const t of tris) mirror.push(t.a, t.b, t.c);
    }
  }
  if (mirror.length) {
    const bounds = (sign: number) => mirror.map(v => v.z * sign).filter(z => z > 0);
    const left = bounds(-1), right = bounds(1);
    assert.ok(Math.max(...left) - Math.min(...left) > 0.08, spec.id);
    assert.ok(Math.abs(Math.min(...left) - Math.min(...right)) < 0.004 &&
      Math.abs(Math.max(...left) - Math.max(...right)) < 0.004, spec.id + ' mismatched mirror panes');
    pairs++;
  }
  if (!roof.length || spec.openTop || spec.saddles?.length) continue;
  const meta = root.extras!;
  const driver = spec.eye ?? (meta.eye ? { x: meta.eye[0], y: meta.eye[1], z: meta.eye[2] } : sizeBasedEye(spec));
  for (let seat = 0; seat < spec.seats; seat++) {
    const { x, y, z } = seat ? passengerEye(spec, driver, seat, meta.seat_eyes?.[seat]) : driver;
    for (const dx of [-0.22, -0.1, 0.04]) for (const dy of [-0.11, 0.11]) {
      down.origin.set(x + dx, 12, y * 0.9 + dy);
      let ceiling = -Infinity;
      for (const tri of roof) if (down.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) ceiling = Math.max(ceiling, hit.y);
      assert.ok(ceiling > z + headroom, spec.id + ' seat ' + seat + ' clips the roof');
    }
    seats++;
  }
}
assert.ok(pairs >= 44 && seats >= 184, 'expected the complete vehicle pack');
console.log(`Checked ${pairs} door-mirror pairs and ${seats} covered seats against ${HATS.length} hat choices, ${HAIRSTYLES.length} hairstyles and ${HEIGHTS.length} heights.`);
