// A bullseye, treble or double, shown again (games/darts.ts shownAgain): a slow 3D replay over the
// table screen's board. From over the thrower's shoulder at the oche the dart leaves the hand, the
// camera rides behind it down its arc, then cuts to the side as it thuds into the board and shivers.
// Metres: the board's face at z = 0 (its middle 1.73 m up, the regulation height), the oche 2.37 m
// back along +z. One renderer and scene, built the first time and kept; the board is the same face
// the table screen draws (dartsBoard.ts).
import * as THREE from 'three';
import { BOARD, REPLAY_S } from '../../shared/games/darts';
import { barSound } from './barSound';
import { drawFace } from './dartsBoard';

const HIGH = 1.73, OCHE = 2.37;
/** The hand at release, and the arc's rise over the flight (m). */
const RELEASE = new THREE.Vector3(0.1, 1.64, OCHE - 0.5), RISE = 0.1;
/** The replay's beats (s): wind-up, flight, then the close-up of it in the board. */
const WIND = 0.4, FLIGHT = 1.35;

let kit: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; dart: THREE.Group; stuck: THREE.Group[]; label: HTMLDivElement } | null = null;

function build(): NonNullable<typeof kit> {
  const canvas = document.createElement('canvas');
  canvas.className = 'dart-replay';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1c1714');
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.01, 20);
  // The wall, the board on it (a thick disc, its face the table screen's drawing), a light over it.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ color: '#3a2e26', roughness: 0.95 }));
  wall.position.set(0, HIGH, -0.04);
  const R = BOARD / 1000;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.038, 64), new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }));
  body.rotation.x = Math.PI / 2; body.position.set(0, HIGH, -0.019);
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.85 }));
  face.position.set(0, HIGH, 0.0005);
  const lamp = new THREE.SpotLight('#fff1d6', 9, 0, Math.PI / 5, 0.5, 2);
  lamp.position.set(0, HIGH + 0.75, 0.75); lamp.target.position.set(0, HIGH, 0);
  scene.add(wall, body, face, lamp, lamp.target, new THREE.AmbientLight('#ffffff', 0.55), new THREE.HemisphereLight('#fff5e6', '#3a2e26', 0.6));
  const dart = buildDart();
  // This turn's darts already in the board (two at most: the third is the one flying).
  const stuck = [dart.clone(), dart.clone()];
  scene.add(dart, ...stuck);
  const label = document.createElement('div');
  label.className = 'dart-replay-label';
  return (kit = { renderer, scene, camera, dart, stuck, label });
}

function faceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.setTransform(512 / BOARD, 0, 0, 512 / BOARD, 512, 512);
  drawFace(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A steel-tip dart, its point at the origin and the rest trailing back along +z. */
function buildDart(): THREE.Group {
  const g = new THREE.Group();
  const along = (geo: THREE.BufferGeometry, z0: number, z1: number, mat: THREE.Material) => {
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.z = (z0 + z1) / 2; g.add(m); return m;
  };
  const steel = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.6, roughness: 0.3 });
  const tungsten = new THREE.MeshStandardMaterial({ color: '#8d939a', metalness: 0.7, roughness: 0.35 });
  along(new THREE.CylinderGeometry(0.0012, 0.0003, 0.03, 10), 0, 0.03, steel);
  along(new THREE.CylinderGeometry(0.0034, 0.0028, 0.048, 18), 0.03, 0.078, tungsten);
  along(new THREE.CylinderGeometry(0.0022, 0.0022, 0.042, 12), 0.078, 0.12, new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.5 }));
  // Four flights round the back of the shaft.
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.014, 0.012), new THREE.Vector2(0.016, 0.042), new THREE.Vector2(0, 0.046)]);
  const flightMat = new THREE.MeshStandardMaterial({ color: '#2a6fb5', roughness: 0.6, side: THREE.DoubleSide });
  for (let k = 0; k < 4; k++) {
    const f = new THREE.Mesh(new THREE.ShapeGeometry(shape), flightMat);
    // The shape's y runs back along the dart, its x out from the shaft.
    f.rotation.set(Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.add(f); f.position.set(0.0015, 0, 0.104);
    holder.rotation.z = (k * Math.PI) / 2;
    g.add(holder);
  }
  return g;
}

/** Where the dart is (its point) and which way it's heading, `u` of the way along its flight. */
function flight(u: number, to: THREE.Vector3, at: THREE.Vector3, dir: THREE.Vector3): void {
  const point = (k: number, out: THREE.Vector3) => { out.lerpVectors(RELEASE, to, k); out.y += RISE * 4 * k * (1 - k); return out; };
  point(u, at);
  // The heading: along the arc just here (at the very end, just before it).
  const du = 0.001, u0 = Math.min(u, 1 - du);
  dir.subVectors(point(u0 + du, new THREE.Vector3()), point(u0, new THREE.Vector3())).normalize();
}

const NAMES: Record<string, string> = { T: 'Treble', D: 'Double' };
const title = (label: string) => (label === 'Bull' ? 'Bullseye!' : `${NAMES[label[0]] ?? ''} ${label.slice(1)}`);

/** Plays the replay of a dart that landed at (x, y) mm over `host` (the board's box), the turn's
 *  others (`before`) already in the board; `done` once it's over. */
export function playReplay(host: HTMLElement, x: number, y: number, label: string, before: [number, number][], done: () => void): void {
  const k = kit ?? build();
  const { renderer, scene, camera, dart } = k;
  const to = new THREE.Vector3(x / 1000, HIGH + y / 1000, -0.009);
  k.stuck.forEach((d, i) => {
    const b = before[i];
    d.visible = !!b;
    if (!b) return;
    d.position.set(b[0] / 1000, HIGH + b[1] / 1000, -0.009);
    d.lookAt(d.position.clone().add(new THREE.Vector3(0, 0.12, 1)));
  });
  host.append(renderer.domElement, k.label);
  k.label.textContent = title(label);
  k.label.classList.remove('on');
  renderer.domElement.classList.add('on');
  const t0 = performance.now(), at = new THREE.Vector3(), dir = new THREE.Vector3(), look = new THREE.Vector3();
  let thud = false;
  const step = () => {
    if (!host.isConnected) { finish(); return; }
    const t = (performance.now() - t0) / 1000;
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (renderer.domElement.width !== Math.round(w * dpr) || renderer.domElement.height !== Math.round(h * dpr)) {
      renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
    }
    if (t < WIND) {
      // Drawn back to the ear, then forward to let go.
      const back = Math.sin((t / WIND) * Math.PI) * 0.12;
      flight(0, to, at, dir);
      at.addScaledVector(dir, -back);
      camera.position.set(RELEASE.x + 0.28, RELEASE.y + 0.14, RELEASE.z + 0.55);
      look.set(to.x * 0.5, HIGH, 0);
    } else if (t < WIND + FLIGHT) {
      // Riding behind it down the arc.
      const u = (t - WIND) / FLIGHT;
      flight(u, to, at, dir);
      const behind = 0.36 - 0.12 * u;
      camera.position.copy(at).addScaledVector(dir, -behind).add(new THREE.Vector3(-0.035, 0.045, 0));
      look.copy(at).addScaledVector(dir, 0.5);
    } else {
      // In the board: the close-up from the side, the dart shivering to a stop.
      if (!thud) { thud = true; barSound('dart', 1); k.label.classList.add('on'); }
      flight(1, to, at, dir);
      const s = t - WIND - FLIGHT, wob = 0.07 * Math.exp(-s * 5) * Math.sin(s * 70);
      dir.applyAxisAngle(new THREE.Vector3(1, 0, 0), wob).applyAxisAngle(new THREE.Vector3(0, 1, 0), wob * 0.6);
      camera.position.set(to.x + 0.2, to.y + 0.05, 0.17);
      look.set(to.x, to.y, 0.05);
    }
    dart.position.copy(at);
    dart.lookAt(at.clone().sub(dir));
    camera.lookAt(look);
    renderer.render(scene, camera);
    if (t >= REPLAY_S) finish(); else requestAnimationFrame(step);
  };
  const finish = () => {
    renderer.domElement.classList.remove('on');
    k.label.classList.remove('on');
    renderer.domElement.remove();
    k.label.remove();
    done();
  };
  requestAnimationFrame(step);
}
