// Sidewalk robots (packs PedArchetype `rover`; server systems/rovers.ts), drawn as their Blender model
// (art/swifty.py, render/models.ts robotModel) in place of a body: its six wheels turn as it rolls
// (wheelSpin.ts), its eyes are lit, and the status light on its brow blinks the look's color once
// every few seconds (an awake one's flashes its own color twice). Knocked down it tips onto its side; wrecked, it lies there dark; robbed, its
// broken lid hangs open. Until the model
// has loaded a plain box in its colors stands in.
import * as THREE from 'three';
import { ActorRoot } from './actorRoot';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Model, robotModel } from './models';
import { hubbed, roll, spinMesh, type WheelSpin, wheelSpin } from './wheelSpin';

type Look = { style?: string; trim?: string; model: string; blink: string; awake?: { blink: string } };

/** Seconds between blinks, and how long the light's on for one (an awake one's flashes twice, this
 *  far apart); the eyes' light, lit and out. */
const PERIOD = 4, BLINK = 0.18, TWICE = 0.36, EYES = '#d8f4ff', OUT = '#20232a';
/** How far over (rad a second) a knocked-down robot tips, and its body's half width (m). */
const TIP = 7, HALF_W = 0.275;
/** A broken lid hangs back on its hinge this far (rad), swinging there at this rate (rad a second). */
const LID_OPEN = 2.1, LID_SWING = 6;

interface View {
  root: THREE.Group; tilt: THREE.Group; pixels?: THREE.InstancedMesh[]; model: boolean; phase: number; over: number; lid?: THREE.Group;
  status: THREE.MeshBasicMaterial; eyes: THREE.MeshBasicMaterial; spin?: WheelSpin; wheels?: THREE.BufferGeometry;
}

const flat = new Map<string, THREE.MeshLambertMaterial>();
const paint = (c: THREE.Color) => {
  const key = c.getHexString();
  let m = flat.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); flat.set(key, m); }
  return m;
};

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** The model's pieces into the tilt group: static parts painted, the moving ones at their pivots. */
function build(v: View, model: Model): void {
  for (const p of model.parts) v.tilt.add(mesh(p.geometry, paint(p.color)));
  for (const a of model.anim) {
    const g = new THREE.Group();
    g.position.copy(a.pivot);
    v.tilt.add(g);
    if (a.tag === 'lid') v.lid = g;
    if (a.tag === 'wheels' && a.hubs) {
      const geos = a.parts.map((p) => {
        const geo = p.geometry.clone(), n = geo.attributes.position.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set([p.color.r, p.color.g, p.color.b], i * 3);
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return geo;
      });
      const merged = mergeGeometries(geos);
      for (const geo of geos) geo.dispose();
      if (!merged) continue;
      v.wheels = hubbed(merged, a.hubs);
      v.spin = wheelSpin();
      const wheels = spinMesh(v.wheels, v.spin);
      wheels.castShadow = true;
      g.add(wheels);
      continue;
    }
    const mat = a.tag === 'status' ? v.status : a.tag === 'eyes' ? v.eyes : undefined;
    for (const p of a.parts) g.add(mesh(p.geometry, mat ?? paint(p.color)));
  }
}

/** A navy box with its band, till the model's loaded. */
function standIn(v: View, look: Look): void {
  const body = mesh(new THREE.BoxGeometry(0.7, 0.42, 0.55), paint(new THREE.Color('#1c2a4a')));
  body.position.y = 0.3;
  const band = mesh(new THREE.BoxGeometry(0.72, 0.06, 0.57), paint(new THREE.Color(look.blink)));
  band.position.y = 0.3;
  v.tilt.add(body, band);
}

// The screen sits over the old visor. Share geometry across expressions and robots.
const pixel = new THREE.BoxGeometry(0.009, 0.019, 0.019);
const screen = new THREE.BoxGeometry(0.014, 0.166, 0.37);
const patch = new THREE.BoxGeometry(0.24, 0.045, 0.565);
function detail(v: View, look: Look) {
  if (look.trim) {
    const band = mesh(patch, paint(new THREE.Color(look.trim)));
    band.position.set(-0.08, 0.32, 0);
    v.tilt.add(band);
  }
  if (look.style !== 'tracked') return;
  const panel = mesh(screen, paint(new THREE.Color('#0a1521')));
  panel.position.set(0.353, 0.392, 0);
  v.tilt.add(panel);
  const faces = [
    ['  ##     ##  ', '  ##     ##  ', '             ', '   #     #   ', '    #####    '],
    ['  ##     ##  ', '  ##     ##  ', '             ', '         #   ', '    #####    '],
    ['             ', ' ###     ### ', '             ', '             ', '    #####    '],
    ['#############', ' ##### ##### ', '  ###   ###  ', '         #   ', '    #####    '],
  ];
  v.pixels = faces.map(rows => {
    const group = new THREE.InstancedMesh(pixel, v.eyes, rows.join('').split('#').length - 1);
    let i = 0;
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '#') group.setMatrixAt(i++, new THREE.Matrix4().makeTranslation(0.363, 0.4 + (2 - y) * 0.023, (6 - x) * 0.024));
    }));
    v.tilt.add(group);
    return group;
  });
}

export class RoverViews {
  private views = new Map<number, View>();
  private t = 0;

  constructor(private scene: THREE.Scene) {}

  /** Everything a picker can hit, by ped id. */
  get roots(): ReadonlyMap<number, { root: THREE.Group }> { return this.views; }

  /** One robot this frame: at ground point (x, z) at height y, facing map angle `a`, rolling at
   *  `speed` (m/s); knocked over (`down`) or wrecked (`dead`); its lid broken open (`open`); woken
   *  up (`awake`); drawn at all (`shown`); being helped back up, how far (`rise`: 0 on its side, 1
   *  on its wheels; game/righting.ts). */
  update(id: number, look: Look, x: number, y: number, z: number, a: number, speed: number, down: boolean, dead: boolean, open: boolean, awake: boolean, shown: boolean, dt: number,
    rise: number | null = null): void {
    this.t += dt / Math.max(1, this.views.size);
    let v = this.views.get(id);
    const model = robotModel(look.model);
    if (v && !v.model && model) { this.drop(id, v); v = undefined; }
    if (!v) {
      const root = new ActorRoot(), tilt = new THREE.Group();
      root.add(tilt);
      v = { root, tilt, model: !!model, phase: (id * 0.37) % PERIOD, over: dead || down ? Math.PI / 2 : 0,
        status: new THREE.MeshBasicMaterial({ color: OUT }), eyes: new THREE.MeshBasicMaterial({ color: EYES }) };
      if (model) { build(v, model); detail(v, look); } else standIn(v, look);
      this.views.set(id, v);
      this.scene.add(root);
    }
    v.root.visible = shown;
    if (!shown) return;
    v.root.position.set(x, y, z);
    v.root.rotation.y = -a;
    // Tipped onto its side (about its own length), resting on that side.
    const want = down || dead ? Math.PI / 2 : 0;
    if (rise !== null && !dead) v.over = (Math.PI / 2) * (1 - rise);
    else v.over += Math.sign(want - v.over) * Math.min(Math.abs(want - v.over), TIP * dt);
    v.tilt.rotation.x = v.over;
    v.tilt.position.y = Math.sin(v.over) * HALF_W;
    if (v.spin && !down && !dead) roll(v.spin, speed, dt);
    if (v.lid) {
      const lid = open ? LID_OPEN : 0, at = v.lid.rotation.z;
      v.lid.rotation.z = at + Math.sign(lid - at) * Math.min(Math.abs(lid - at), LID_SWING * dt);
    }
    if (v.pixels) {
      const face = down ? 2 : Math.floor(this.t / 4) % v.pixels.length;
      v.pixels.forEach((g, i) => { g.visible = awake && !dead && i === face; });
    }
    v.eyes.color.set(dead ? OUT : EYES);
    const t = (performance.now() / 1000 + v.phase) % PERIOD, woke = awake && !!look.awake;
    const lit = !dead && (t < BLINK || (woke && t >= TWICE && t < TWICE + BLINK));
    v.status.color.set(lit ? (woke ? look.awake!.blink : look.blink) : OUT);
  }

  /** Drops the robots no longer in the world. */
  prune(seen: ReadonlyMap<number, unknown>): void {
    for (const [id, v] of this.views) if (!seen.has(id)) this.drop(id, v);
  }

  private drop(id: number, v: View): void {
    v.root.removeFromParent();
    v.pixels?.forEach(g => g.dispose());
    v.status.dispose(); v.eyes.dispose(); v.wheels?.dispose(); v.spin?.material.dispose(); v.spin?.depth.dispose();
    if (!v.model) v.tilt.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.views.delete(id);
  }
}
