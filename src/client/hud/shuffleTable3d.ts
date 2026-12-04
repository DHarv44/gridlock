// The shuffleboard in 3D (hud/shuffleScene.ts renders it, from straight overhead): the lacquered maple
// glued up in strips with the lines, numbers and maker's mark painted under the finish; the gutters
// and the padded pit; the walnut rails; three lamps hung along it and the weights' shadows. Board
// metres (games/shuffleboard.ts): the board's top at y = 0, its x along world x, its y along world z.
import * as THREE from 'three';
import { FOUL, HAND_X, L, THREE as THREE_LINE, TWO, W } from '../../shared/games/shuffleboard';
import { speckle, woodGrain } from './tex3d';

/** The gutters' and the pit's width, the rails' width and height over the board. */
export const GUT = 0.1, PIT = 0.08;
const RAIL = 0.035, RAIL_H = 0.03, DEEP = 0.045;
/** The board's face texture: pixels a metre along and across. */
const PX = 1170, PY = 1024;

/** The maple, in board metres (canvas y down = board y): its strips, their grain, the lines. */
function faceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.round(L * PX); c.height = Math.round(W * PY);
  const g = c.getContext('2d')!;
  g.setTransform(PX, 0, 0, PY, 0, (W / 2) * PY);
  // Nine strips, each its own shade, grain running the length.
  const strip = W / 9;
  for (let k = 0; k < 9; k++) {
    const y0 = -W / 2 + k * strip, tone = 0.92 + Math.random() * 0.16;
    g.fillStyle = `rgb(${Math.round(192 * tone)},${Math.round(142 * tone)},${Math.round(84 * tone)})`;
    g.fillRect(0, y0, L, strip);
    for (let n = 0; n < 40; n++) {
      const y = y0 + Math.random() * strip, amp = Math.random() * 0.004, f = 1 + Math.random() * 4, ph = Math.random() * 6;
      g.strokeStyle = Math.random() < 0.6 ? `rgba(120,78,36,${0.05 + Math.random() * 0.12})` : `rgba(255,236,200,${0.05 + Math.random() * 0.08})`;
      g.lineWidth = 0.0006 + Math.random() * 0.0015;
      g.beginPath();
      for (let x = 0; x <= L; x += 0.05) g.lineTo(x, y + Math.sin(x * f + ph) * amp);
      g.stroke();
    }
    g.fillStyle = 'rgba(80,50,22,0.3)'; g.fillRect(0, y0, L, 0.0012);
  }
  // The scoring lines at the far end; the same at the near end, faint (it's played from both ends).
  g.fillStyle = 'rgba(20,30,60,0.88)';
  for (const x of [FOUL, TWO, THREE_LINE]) g.fillRect(x - 0.003, -W / 2, 0.006, W);
  g.fillStyle = 'rgba(20,30,60,0.28)';
  for (const x of [L - FOUL, L - TWO, L - THREE_LINE]) g.fillRect(x - 0.003, -W / 2, 0.006, W);
  // The release line at your end: dashed, so it's not taken for one of them.
  g.fillStyle = 'rgba(20,30,60,0.45)';
  for (let y = -W / 2; y < W / 2; y += 0.03) g.fillRect(HAND_X - 0.0025, y, 0.005, 0.017);
  // Lettering `size` metres tall (drawn at a sane font size, scaled down to metres).
  const text = (s: string, x: number, y: number, size: number, weight: number, family: string) => {
    g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
    g.font = `${weight} 100px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore();
  };
  // The zones' numbers.
  g.fillStyle = 'rgba(20,30,60,0.6)';
  for (const [x, n] of [[(FOUL + TWO) / 2, '1'], [(TWO + THREE_LINE) / 2, '2'], [(THREE_LINE + L) / 2, '3']] as const) text(n, x, 0, 0.1, 700, 'system-ui, sans-serif');
  // The maker's mark in the middle.
  g.strokeStyle = 'rgba(70,40,18,0.4)'; g.lineWidth = 0.003;
  for (const k of [1, 0.88]) { g.beginPath(); g.ellipse(L / 2, 0, 0.17 * k, 0.075 * k, 0, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = 'rgba(70,40,18,0.45)';
  text('BAYHAVEN', L / 2, -0.016, 0.028, 700, 'Georgia, serif');
  text('TABLE CO.', L / 2, 0.026, 0.018, 400, 'Georgia, serif');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildShuffleboard(scene: THREE.Scene): void {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = shadow; scene.add(m); return m;
  };
  // The board: lacquered maple, deep and glassy.
  // (Seen straight down, the lamps mirror in the lacquer: spread to a soft sheen, not pinpoints.)
  const maple = new THREE.MeshPhysicalMaterial({ map: faceTexture(), roughness: 0.6, clearcoat: 0.45, clearcoatRoughness: 0.42, envMapIntensity: 0.3 });
  box(L, 0.06, W, L / 2, -0.0302, 0, new THREE.MeshStandardMaterial({ color: '#b98d55', roughness: 0.5 }), false);
  // Its face (a plane of its own, so the painting reads the right way round from above).
  const face = new THREE.Mesh(new THREE.PlaneGeometry(L, W), maple);
  face.rotation.x = -Math.PI / 2; face.position.set(L / 2, 0, 0); face.receiveShadow = true;
  scene.add(face);
  // The gutters either side and the pit at the end: black, padded.
  const pad = new THREE.MeshStandardMaterial({ map: speckle('#151517', 10, [20, 2]), roughness: 0.95 });
  for (const s of [-1, 1]) box(L + PIT, 0.02, GUT, (L + PIT) / 2, -DEEP - 0.01, s * (W / 2 + GUT / 2), pad, false);
  box(PIT, 0.02, W, L + PIT / 2, -DEEP - 0.01, 0, pad, false);
  // The walnut rails round it all, and across the end past the pit.
  const walnut = new THREE.MeshPhysicalMaterial({ map: woodGrain('#3a2416', [1.4, 1]), roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const len = L + PIT + 2 * RAIL, mid = (L + PIT) / 2, h = RAIL_H + 0.1, y = RAIL_H - h / 2, across = W + 2 * GUT + 2 * RAIL;
  for (const s of [-1, 1]) box(len, h, RAIL, mid, y, s * (W / 2 + GUT + RAIL / 2), walnut);
  box(RAIL, h, across, L + PIT + RAIL / 2, y, 0, walnut);
  box(RAIL, h, across, -RAIL / 2, y, 0, walnut);
  // The floor under it all, far below.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: '#0d0a08', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(L / 2, -0.8, 0); floor.receiveShadow = true; scene.add(floor);

  // Three lamps hung along the board, a pool of light under each.
  for (const x of [0.45, L / 2, L - 0.5]) {
    const lamp = new THREE.SpotLight('#ffe2b4', 1.3, 0, Math.PI / 3.4, 0.9, 2);
    lamp.position.set(x, 0.85, 0); lamp.target.position.set(x, 0, 0);
    scene.add(lamp, lamp.target);
  }
  // The shadows: one light from high over the board (slightly toward your end).
  const sun = new THREE.DirectionalLight('#fff1dc', 0.55);
  sun.position.set(L / 2 - 0.5, 3, 0.35); sun.target.position.set(L / 2, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -2.1, right: 2.1, top: 2.1, bottom: -2.1, near: 1, far: 5 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.001; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#fff3df', '#140c08', 0.1));
}
