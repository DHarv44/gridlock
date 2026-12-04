// The shuffleboard's 3D picture (shuffleTable3d.ts) on its own canvas just under the table screen's
// (hud/shuffleCanvas.ts draws the hand and the scores over it). Both views are the one board seen
// from straight overhead on a long lens: the far end close up and the whole board, each drawn into
// its own part of the canvas, framed so the board lands exactly where that view's metres do
// (shuffleDraw.ts layout). The weights: chromed steel, the side's colour on the cap. One renderer
// and scene, built the first time and kept.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { R, sideOf, W } from '../../shared/games/shuffleboard';
import { type BoardView, SIDE_COLOR } from './shuffleDraw';
import { buildShuffleboard, GUT } from './shuffleTable3d';

/** How high over the board the camera hangs (m), a weight's height. */
const HANG = 3, TALL = 0.022;

let kit: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; weights: THREE.Group[] } | null = null;

/** A weight: a chromed body rounded at the edges, a coloured cap set in its top. */
function buildWeight(colour: string): THREE.Group {
  const g = new THREE.Group();
  const pts = [[0, 0], [R * 0.9, 0], [R, 0.003], [R, TALL - 0.005], [R * 0.96, TALL - 0.001], [R * 0.84, TALL], [0, TALL]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ color: '#d7dbe0', metalness: 1, roughness: 0.16 }));
  const capMat = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.76, R * 0.78, 0.004, 40), capMat);
  cap.position.y = TALL + 0.0012;
  // A ring pressed into the cap.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, 0.0008, 6, 40), new THREE.MeshStandardMaterial({ color: '#d7dbe0', metalness: 1, roughness: 0.2 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = TALL + 0.0032;
  for (const m of [body, cap, ring]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}

function build(): NonNullable<typeof kit> {
  const canvas = document.createElement('canvas');
  canvas.className = 'bar-3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor('#0a0807');
  const scene = new THREE.Scene();
  // The bar's ceiling and its lights, in the lacquer and the chrome.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  pmrem.dispose();
  buildShuffleboard(scene);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.5, 10);
  camera.up.set(0, 0, -1);
  const weights = Array.from({ length: 8 }, (_, n) => { const w = buildWeight(SIDE_COLOR[sideOf(n)]); w.visible = false; scene.add(w); return w; });
  return (kit = { renderer, scene, camera, weights });
}

/** Draws the board under `over` (the 2D canvas) in each view, the weights where they are. */
export function drawShuffle3d(over: HTMLCanvasElement, views: BoardView[], ws: [number, number, number][]): void {
  const k = kit ?? build();
  const { renderer, camera } = k, el = renderer.domElement;
  if (el.nextElementSibling !== over) over.before(el);
  const cw = over.width, ch = over.height;
  if (el.width !== cw || el.height !== ch) { renderer.setPixelRatio(1); renderer.setSize(cw, ch, false); }
  k.weights.forEach((w) => { w.visible = false; });
  for (const [n, x, y] of ws) { const w = k.weights[n]; if (!w) continue; w.visible = true; w.position.set(x, 0, y); }
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  // The shadows are the same in both views: worked out once a frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const half = W / 2 + GUT + 0.035;
  for (const v of views) {
    // The camera over whatever's at the canvas's middle in this view's metres (the plane through the
    // weights' tops), its lens such that a metre there is `s` pixels; drawn only inside the view.
    const top = TALL, mx = v.x0 + (cw / 2 - v.ox) / v.s, my = (ch / 2 - v.oy) / v.s;
    camera.position.set(mx, top + HANG, my);
    camera.lookAt(mx, top, my);
    camera.fov = (2 * Math.atan(ch / v.s / 2 / HANG) * 180) / Math.PI;
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    const x0 = Math.max(0, Math.floor(v.ox - 0.04 * v.s)), x1 = Math.min(cw, Math.ceil(v.ox + (v.x1 - v.x0) * v.s));
    const y0 = Math.max(0, Math.floor(v.oy - half * v.s)), y1 = Math.min(ch, Math.ceil(v.oy + half * v.s));
    renderer.setScissor(x0, ch - y1, x1 - x0, y1 - y0);
    renderer.setViewport(0, 0, cw, ch);
    renderer.render(k.scene, camera);
  }
  renderer.setScissorTest(false);
}
