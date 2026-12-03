// Full-length pictures of a character from the game's own ped model (render/pedMesh.ts), turned a
// little toward you in soft studio light: the corner chip, the roster's panel. One small renderer
// draws them all and each is copied onto its own canvas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type CharLook, PLAYER_ARCHETYPE } from '../../shared/packs';
import { makePed, PED_S } from '../render/pedMesh';

let kit: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;

function setup(): NonNullable<typeof kit> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight('#fff4e6', 2.2);
  key.position.set(4, 5, 3);
  const rim = new THREE.DirectionalLight('#bcd4ff', 1.4);
  rim.position.set(-4, 3, -3);
  scene.add(key, rim, new THREE.HemisphereLight('#e6ecf2', '#2a2622', 0.9));
  // Long lens from the front, a touch above the waist: the whole figure, barely foreshortened.
  const cam = new THREE.PerspectiveCamera(16, 0.5, 0.1, 40);
  cam.position.set(8.2, 1.25, 0);
  cam.lookAt(0, 0.97, 0);
  return { r, scene, cam };
}

/** Draws `look` onto `c`, filling its height. */
export function drawFigure(c: HTMLCanvasElement, look: CharLook): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  try {
    kit ??= setup();
    kit.r.setSize(c.width, c.height, false);
    kit.cam.aspect = c.width / c.height;
    kit.cam.updateProjectionMatrix();
    const v = makePed(0, PLAYER_ARCHETYPE, null, look);
    v.root.scale.setScalar(1 / PED_S);
    v.root.rotation.y = -0.42;
    kit.scene.add(v.root);
    kit.r.render(kit.scene, kit.cam);
    kit.scene.remove(v.root);
    v.dispose();
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(kit.r.domElement, 0, 0);
  } catch { /* no WebGL: the canvas stays empty */ }
}

export function figureCanvas(look: CharLook, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = `${w}px`; c.style.height = `${h}px`;
  c.className = 'figure';
  drawFigure(c, look);
  return c;
}
