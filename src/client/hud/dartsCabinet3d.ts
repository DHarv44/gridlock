// Round the dartboard (dartsScene.ts): the bar's wall, the wooden wall cabinet the board hangs in, its
// doors swung open flat either side with a chalkboard on the inside of each (where the game's kept:
// dartsChalk.ts), and the lamp over it. Meters, the board's face at z = 0 round the origin, +y up.
import * as THREE from 'three';
import { chalkboard } from './dartsChalk';
import { speckle, woodGrain } from './tex3d';

/** The cabinet's inside half-width, the frame's thickness and how far it stands off the wall, a door's width. */
const IN = 0.29, FRAME = 0.028, DEPTH = 0.12, DOOR = IN + FRAME, BACK = -0.04;
/** How far out the doors reach either side of the bull (m): the screen frames them in. */
export const DOORS_OUT = IN + FRAME * 2 + 0.004 + DOOR;

export function buildCabinet(scene: THREE.Scene): void {
  const wood = new THREE.MeshPhysicalMaterial({ map: woodGrain('#3a1a0c', [1, 1]), roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const backWood = new THREE.MeshStandardMaterial({ map: woodGrain('#24100a', [1, 2]), roughness: 0.8 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  // The wall: dark paint over plaster.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ map: speckle('#3a2621', 10, [16, 10]), roughness: 0.95 }));
  wall.position.z = BACK - 0.012; wall.receiveShadow = true; scene.add(wall);
  // The back the board hangs on, the frame round it.
  box(IN * 2, IN * 2, 0.012, 0, 0, BACK - 0.006, backWood);
  const mid = BACK + DEPTH / 2, outer = IN + FRAME / 2;
  box(IN * 2 + FRAME * 2, FRAME, DEPTH, 0, outer, mid, wood);
  box(IN * 2 + FRAME * 2, FRAME, DEPTH, 0, -outer, mid, wood);
  box(FRAME, IN * 2, DEPTH, outer, 0, mid, wood);
  box(FRAME, IN * 2, DEPTH, -outer, 0, mid, wood);
  // The doors, open flat against the wall either side: a wooden frame, a chalkboard inside it (the
  // scores on the left, this throw on the right: dartsChalk.ts), brass hinges.
  const brass = new THREE.MeshStandardMaterial({ color: '#b8923e', metalness: 1, roughness: 0.3 });
  const sw = DOOR - 0.05, sh = IN * 2 + FRAME * 2 - 0.05;
  for (const s of [-1, 1]) {
    const x0 = s * (IN + FRAME * 2 + 0.004), cx = x0 + (s * DOOR) / 2, z = BACK + 0.012;
    box(DOOR, IN * 2 + FRAME * 2, 0.02, cx, 0, z, wood);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), chalkboard(sw, sh));
    panel.position.set(cx, 0, z + 0.0105); panel.receiveShadow = true; scene.add(panel);
    for (const y of [-0.22, 0.22]) box(0.012, 0.05, 0.006, s * (IN + FRAME * 2 - 0.002), y, BACK + DEPTH - 0.04, brass);
  }
  // The lamp over the board, out of sight above: warm, its light falling away round the cabinet.
  const lamp = new THREE.SpotLight('#ffe7c2', 7, 0, Math.PI / 4.6, 0.75, 2);
  lamp.position.set(0, 0.62, 0.7); lamp.target.position.set(0, -0.03, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0002; lamp.shadow.normalBias = 0.001;
  lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 2;
  scene.add(lamp, lamp.target, new THREE.HemisphereLight('#fff0dc', '#1a0f0a', 0.08));
}
