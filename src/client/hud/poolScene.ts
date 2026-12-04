// The pool table's 3D picture (poolTable3d.ts, poolBalls3d.ts), drawn on its own canvas just under
// the table screen's (hud/poolCanvas.ts draws the guide, the spin ball and the names over it). The
// camera hangs straight over the table on a long lens, framed so that the plane through the balls'
// middles lands exactly where the 2D canvas's meters do (poolHud.ts layout): what you click on is
// what you see. One renderer and scene, built the first time and kept.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { R } from '../../shared/games/pool';
import { buildCue, CUE_LIFT, PoolBalls } from './poolBalls3d';
import type { Layout } from './poolHud';
import { buildTable } from './poolTable3d';

/** How high over the balls the camera hangs (m): far, so the lens is long and the picture flat. */
const HANG = 4.2;

/** The cue as you hold it: its tip (table meters), the way it points, and whether it's in your hand. */
export interface CueAt { x: number; y: number; aim: number }

let kit: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; balls: PoolBalls; cue: THREE.Group } | null = null;

function build(): NonNullable<typeof kit> {
  const canvas = document.createElement('canvas');
  canvas.className = 'bar-3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#080605');
  // A dim room round the table to shine in the balls and the lacquer.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  pmrem.dispose();
  buildTable(scene);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.5, 10);
  camera.up.set(0, 0, -1);
  camera.position.set(0, R + HANG, 0);
  camera.lookAt(0, R, 0);
  // The cue's held up over the rail: drawn over everything on the table (it's the nearest thing to
  // the lamp), still casting its shadow.
  const cue = buildCue();
  cue.visible = false;
  cue.traverse((o) => { if (o instanceof THREE.Mesh) { o.renderOrder = 5; (o.material as THREE.Material).depthTest = false; } });
  scene.add(cue);
  return (kit = { renderer, scene, camera, balls: new PoolBalls(scene), cue });
}

/** Draws the table under `over` (the 2D canvas), laid out as `l`, the balls where they are, the cue. */
export function drawPool3d(over: HTMLCanvasElement, l: Layout, balls: [number, number, number][], cue: CueAt | null): void {
  const k = kit ?? build();
  const { renderer, camera } = k, el = renderer.domElement;
  if (el.nextElementSibling !== over) over.before(el);
  // The same pixels as the 2D canvas, and the camera framed to its meters.
  const cw = over.width, ch = over.height;
  if (el.width !== cw || el.height !== ch) {
    renderer.setPixelRatio(1);
    renderer.setSize(cw, ch, false);
  }
  const fov = (2 * Math.atan(ch / l.s / 2 / HANG) * 180) / Math.PI;
  if (camera.fov !== fov || camera.aspect !== cw / ch || camera.view?.offsetX !== cw / 2 - l.ox || camera.view?.offsetY !== ch / 2 - l.oy) {
    camera.fov = fov; camera.aspect = cw / ch;
    camera.setViewOffset(cw, ch, cw / 2 - l.ox, ch / 2 - l.oy, cw, ch);
    camera.updateProjectionMatrix();
  }
  k.balls.place(balls);
  k.cue.visible = !!cue;
  if (cue) {
    const dx = Math.cos(cue.aim), dy = Math.sin(cue.aim);
    k.cue.position.set(cue.x, R, cue.y);
    k.cue.lookAt(cue.x - dx, R + Math.tan(CUE_LIFT), cue.y - dy);
  }
  renderer.render(k.scene, camera);
}
