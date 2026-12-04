// The dartboard's 3D picture (dartsModels3d.ts, dartsCabinet3d.ts) on its own canvas just under the
// table screen's (hud/dartsCanvas.ts draws the aim, the meter and the scores over it). The camera's
// at the oche looking straight at the board, framed so the board's face lands exactly where the 2D
// canvas's millimetres do: where you aim is where you see. This turn's darts stand in the board; a
// thrown one flies in spinning and shivers as it sticks; and while it's your throw, your next dart's
// in your hand in the foreground: it points where it'd go now, sways with you, draws back with the
// meter, and it's that dart that flies. One renderer and scene, built the first time and kept.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { callNow, callOf, type Shot, shotCamera, shotOver } from './bigShot';
import { buildCabinet } from './dartsCabinet3d';
import { buildBoard, buildDart, spinOf } from './dartsModels3d';

/** The camera's distance from the board (m): the oche. A flight's time (s), and its rise (m). */
const EYE = 2.37, FLY_S = 0.34, RISE = 0.05;
/** How deep a dart's point goes into the board (m). */
const SUNK = 0.012;
/** The flights' colours, a player each. */
const COLOURS = ['#2a6fb5', '#c8261f', '#1d8a44', '#e0a811', '#7a3fb0', '#d9661c'];

/** The board laid out on the 2D canvas: px per mm, the bull's place (device px). */
export interface BoardView { s: number; ox: number; oy: number }
/** Your hand: where the dart would go now (mm), how far it's drawn back (0..1). */
export interface Hand { x: number; y: number; pull: number }

/** A dart in the air: `to` is where its point ends up (sunk in the board), `mm` the spot it scored. */
interface Flight { from: THREE.Vector3; dir0: THREE.Vector3; to: THREE.Vector3; mm: [number, number]; at: number; dur: number; done: () => void }
/** A big dart's push-in (bigShot.ts): when it was thrown, where it lands, what it scored. */
interface Push extends Shot { mm: [number, number]; done: () => void }
let kit: {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  stuck: THREE.Group[][]; hero: THREE.Group[]; flying: THREE.Group[]; flight: Flight | null; push: Push | null; pushed: number;
  lastHero: { at: number; pos: THREE.Vector3; dir: THREE.Vector3 } | null;
} | null = null;

function build(): NonNullable<typeof kit> {
  const canvas = document.createElement('canvas');
  canvas.className = 'bar-3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0807');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
  scene.add(buildBoard());
  buildCabinet(scene);
  // The bar's light on the dart in your hand (it's out of the board lamp's cone); this far from the
  // board it's next to nothing there.
  const near = new THREE.PointLight('#ffe2b8', 0.5, 0, 2);
  near.position.set(0.25, 0.35, EYE - 0.25);
  scene.add(near);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 10);
  camera.position.set(0, 0, EYE);
  const set = () => COLOURS.map((c) => { const d = buildDart(c); d.visible = false; scene.add(d); return d; });
  // Three darts stood in the board, one in your hand, one in the air: a set of each in every colour.
  const stuck = [set(), set(), set()], hero = set(), flying = set();
  return (kit = { renderer, scene, camera, stuck, hero, flying, flight: null, push: null, pushed: 0, lastHero: null });
}

/** How a dart stands in the board where it landed: tail up a little and off to a side, turned on its
 *  length (the same each time for the same spot). */
function slant(x: number, y: number): { r: number; tail: THREE.Vector3 } {
  const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = h - Math.floor(h);
  return { r, tail: new THREE.Vector3((r - 0.5) * 0.35, 0.16 + r * 0.08, 1) };
}

/** Where a dart's point is, stood in the board at (x, y) mm: sunk along its own slant, so the shaft
 *  goes in through the face exactly where it scored (a point straight in behind the spot would show
 *  2–3 mm off it: across a wire, at times). */
function pointAt(x: number, y: number): THREE.Vector3 {
  const { tail } = slant(x, y);
  return new THREE.Vector3(x / 1000 - tail.x * SUNK, y / 1000 - tail.y * SUNK, -SUNK);
}

function standIn(d: THREE.Group, x: number, y: number): void {
  const { r, tail } = slant(x, y);
  d.position.copy(pointAt(x, y));
  d.lookAt(d.position.clone().add(tail));
  spinOf(d).rotation.z = r * Math.PI * 2;
}

/** The dart in your hand: low and right of where it'd go, pointing at it, drawn back toward you. */
function heroPose(h: Hand, pos: THREE.Vector3, dir: THREE.Vector3): void {
  // (This near the camera everything's nearly three times as big: small offsets go a long way.)
  const tx = h.x / 1000, ty = h.y / 1000, back = 1.75 + h.pull * 0.1;
  pos.set(0.068 + tx * 0.08, -0.036 + ty * 0.08, back);
  dir.set(tx - pos.x, ty - pos.y, -pos.z).normalize();
  pos.addScaledVector(dir, -h.pull * 0.05);
}

/** A dart thrown to (x, y) mm: from your hand if it was in it just now, else from the oche below the
 *  camera; `done` once it's in the board. A big one (`big`: what it scored) a touch slower, the camera
 *  pushing in on it as it lands (bigShot.ts), `done` once it's back. */
export function launchDart(x: number, y: number, done: () => void, big = '', thud = () => {}): void {
  const k = kit ?? build(), now = performance.now() / 1000, lh = k.lastHero;
  const from = lh && now - lh.at < 1.5 ? lh.pos.clone() : new THREE.Vector3(0.02, -0.16, EYE - 0.35);
  const dir0 = lh && now - lh.at < 1.5 ? lh.dir.clone() : new THREE.Vector3(0, 0.08, -1).normalize();
  k.lastHero = null;
  k.flight?.done();
  k.push?.done();
  const to = pointAt(x, y);
  k.push = big ? { at: now, to, mm: [x, y], label: big, done } : null;
  k.flight = { from, dir0, to, mm: [x, y], at: now, dur: big ? FLY_S * 1.25 : FLY_S, done: big ? thud : done };
}

const show = (set: THREE.Group[], i: number) => set.forEach((d, k) => { d.visible = k === i; });

/** Draws the board under `over` (the 2D canvas): the darts in it (mm, the thrower's colour), your hand
 *  (null: not your throw, or not aiming), a dart in the air. */
export function drawDarts3d(over: HTMLCanvasElement, v: BoardView, stuck: [number, number][], colour: number, hand: Hand | null): void {
  const k = kit ?? build();
  const { renderer, camera } = k, el = renderer.domElement, now = performance.now() / 1000;
  if (el.nextElementSibling !== over) over.before(el);
  const cw = over.width, ch = over.height;
  if (el.width !== cw || el.height !== ch) { renderer.setPixelRatio(1); renderer.setSize(cw, ch, false); }
  camera.fov = (2 * Math.atan(ch / (v.s * 1000) / 2 / EYE) * 180) / Math.PI;
  camera.aspect = cw / ch;
  // At the oche, the board framed where the canvas's millimetres are; or pushing in on a big dart.
  const p = k.push, impact = p ? FLY_S * 1.25 : 0;
  k.pushed = shotCamera(camera, EYE, [cw / 2 - v.ox, ch / 2 - v.oy], [cw, ch], p, now, impact);
  if (p && shotOver(now - p.at)) { k.push = null; k.pushed = 0; shotCamera(camera, EYE, [cw / 2 - v.ox, ch / 2 - v.oy], [cw, ch], null, now, 0); p.done(); }
  const c = colour % COLOURS.length;
  k.stuck.forEach((set, i) => { const at = stuck[i]; show(set, at ? c : -1); if (at) standIn(set[c], at[0], at[1]); });

  // In the air: along its arc, turning from how it left the hand to the way it's going, spinning.
  const f = k.flight, fly = k.flying[c];
  show(k.flying, f || k.push ? c : -1);
  // (A big one held on after it's stopped shivering: in the board until the camera's back.)
  if (!f && k.push) standIn(fly, k.push.mm[0], k.push.mm[1]);
  if (f) {
    const u = Math.min(1, (now - f.at) / f.dur), s = Math.min(1, (now - f.at - f.dur) / 0.35);
    const p = new THREE.Vector3().lerpVectors(f.from, f.to, u);
    p.y += RISE * 4 * u * (1 - u);
    const head = new THREE.Vector3().subVectors(f.to, f.from).normalize();
    head.y += RISE * 4 * (1 - 2 * u) / Math.max(0.3, f.from.distanceTo(f.to));
    const dir = f.dir0.clone().lerp(head.normalize(), Math.min(1, u * 3)).normalize();
    if (u >= 1) {
      // Stuck: it shivers to a stop.
      standIn(fly, f.mm[0], f.mm[1]);
      const t = now - f.at - f.dur, wob = 0.08 * Math.exp(-t * 7) * Math.sin(t * 75);
      fly.rotateX(wob); fly.rotateY(wob * 0.6);
      if (s >= 1) { k.flight = null; if (!k.push) show(k.flying, -1); f.done(); }
    } else {
      fly.position.copy(p);
      fly.lookAt(p.clone().sub(dir));
      spinOf(fly).rotation.z = (now - f.at) * 26;
    }
  }

  // In your hand.
  show(k.hero, hand && !f && !k.push ? c : -1);
  if (hand && !f && !k.push) {
    const d = k.hero[c], pos = new THREE.Vector3(), dir = new THREE.Vector3();
    heroPose(hand, pos, dir);
    d.position.copy(pos);
    d.lookAt(pos.clone().sub(dir));
    spinOf(d).rotation.z = 0.6 + Math.sin(now * 0.8) * 0.08;
    k.lastHero = { at: now, pos, dir };
  }
  renderer.render(k.scene, camera);
}

/** A dart's in the air. */
export const flying = () => !!kit?.flight;

/** How far the camera's pushed in on a big dart (0: at the oche), and its call over the board. */
export const pushedIn = () => kit?.pushed ?? 0;
export function bigCall(): { text: string; a: number; pop: number } | null {
  const p = kit?.push;
  const n = p && callNow(performance.now() / 1000 - p.at, FLY_S * 1.25);
  return p && n ? { text: callOf(p.label), ...n } : null;
}
