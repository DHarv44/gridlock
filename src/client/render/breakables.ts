// Street furniture vehicles knock over (shared/world/breakables.ts, packs/streetProps.ts): drawn
// standing, or lying where it fell, the way it was hit. The server says what's down; your own car
// knocks things over at once in the prediction (game/predict.ts) and the server confirms. Lamp
// posts light the street at night while standing (`lamps`). A prop with a Blender model (packs
// `model`, art/street.py) is drawn as that, turned to face its road; the rest as their box parts.
import * as THREE from 'three';
import { STREET_PROPS } from '../../shared/packs';
import type { Breakables } from '../../shared/world/breakables';
import { groundAt } from '../../shared/world/terrain';
import { byTile, TILE, UNIT } from './instancing';
import { lampHeadMaterial } from './lampLight';
import { propPieces, stopSign } from './propParts';
import { batch, type BatchSlot, type TileBatches } from './tileBatches';

/** How much of a street lamp's light a lamp on a wall gives (lampLight.ts `dim`). */
const WALL_LAMP_DIM = 0.15;
const WHITE = new THREE.Color(1, 1, 1);
/** How far past a tile's standing props one can lie, fallen (m): a lamp post's height and its arm. */
const FALL_REACH = 10;
/** How far off a tile's props still draw (m, across the ground to the tile's edge): ones low to the
 *  ground, and the tall ones (a lamp post, a signal's mast) that still show as a line past them. */
const NEAR_DRAW = 240, FAR_DRAW = 450;

/** One instance of a part: a box part (`part`), or a piece of a model (`turn`: its heading, rad);
 *  where it's drawn (its tile's batch, render/tileBatches.ts, or a tile's stop signs). */
interface Slot { at: BatchSlot; part?: (typeof STREET_PROPS)[number]['parts'][number]; turn?: number; back?: boolean }
/** What the distance cull switches: a tile's mesh, or some of the instances in a batch. */
interface Shown { visible: boolean }

export class StreetPropsView {
  /** Lamp heads, for the night glows: `off` once the post is down. */
  readonly lamps: { x: number; y: number; off?: boolean; h?: number; dim?: number }[] = [];
  private slots: Slot[][] = [];
  private lampOf = new Map<number, number>();
  /** Down, from the server: prop → the way it fell. */
  private down = new Map<number, number>();
  /** Knocked by your own car, before the server has said so. */
  private mine = new Map<number, number>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();

  /** Builds `batches` (render/tileBatches.ts) with the props in it, after what's already asked for a
   *  place there (render/signalHeads.ts: a traffic light's heads go in its post's tile). */
  constructor(scene: THREE.Scene, readonly props: Breakables, batches: TileBatches) {
    // Lamp heads are their own boxes, to glow at night (lampLight.ts).
    const kind = (part: (typeof STREET_PROPS)[number]['parts'][number]) => (part.lamp && part.shape === 'box' ? 'head' : part.shape);
    // A modeled prop's pieces (propParts.ts), shared by the kinds drawn with the same model.
    const piecesOf = (k: number) => { const id = STREET_PROPS[k].model; return id ? propPieces(id) : undefined; };
    const stop = props.list.some((p) => STREET_PROPS[p.kind].parts.some((pt) => pt.shape === 'stopFace')) ? stopSign() : undefined;
    const unit = { cyl: UNIT.cyl(8), box: UNIT.box() };
    // A modeled prop low to the ground (a hydrant, a bin) goes at the near distance; the poles and
    // everything built of boxes (posts, signals, lamp heads) at the far one.
    const low = (g: THREE.BufferGeometry) => (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!)).max.y < 3;
    // The stop signs' faces, a picture on the front: one batch for the city, each shown with its tile.
    const faceCount = props.list.reduce((n, p) => n + (piecesOf(p.kind) ? 0 : STREET_PROPS[p.kind].parts.filter((pt) => pt.shape === 'stopFace').length), 0);
    const faces = stop && faceCount ? batch([stop.face], faceCount, stop.material) : undefined;
    const face = faces ? faces.addGeometry(stop!.face) : -1;
    const shown: { slots: BatchSlot[]; x: number; y: number; far: number }[] = [];
    for (const ids of byTile(props.list.map((_, i) => i), (i) => [props.list[i].x, props.list[i].y]).values()) {
      const p0 = props.list[ids[0]], nearHere: BatchSlot[] = [], facesHere: BatchSlot[] = [];
      for (const i of ids) {
        const p = props.list[i], slots: Slot[] = [], pieces = piecesOf(p.kind);
        // Its +x out toward the road.
        if (pieces) for (const pc of pieces) {
          const at = batches.add(p.x, p.y, pc.material === lampHeadMaterial ? 'lamp' : 'solid', pc.geometry);
          slots.push({ at, turn: Math.atan2(-p.oy, p.ox) });
          if (low(pc.geometry)) nearHere.push(at);
        } else for (const part of STREET_PROPS[p.kind].parts) {
          const k = kind(part);
          if (k === 'stopFace') {
            const at = { mesh: faces!, id: faces!.addInstance(face) };
            facesHere.push(at);
            slots.push({ part, at }, { part, at: batches.add(p.x, p.y, 'solid', stop!.back), back: true });
          } else slots.push({ part, at: batches.add(p.x, p.y, k === 'head' ? 'lamp' : 'solid', k === 'cyl' ? unit.cyl : unit.box) });
        }
        this.slots[i] = slots;
      }
      if (nearHere.length) shown.push({ slots: nearHere, x: p0.x, y: p0.y, far: NEAR_DRAW });
      if (facesHere.length) shown.push({ slots: facesHere, x: p0.x, y: p0.y, far: FAR_DRAW });
    }
    if (faces) { faces.castShadow = faces.receiveShadow = true; scene.add(faces); }
    batches.build(scene);
    for (const slots of this.slots) {
      for (const s of slots ?? []) if (s.part) s.at.mesh.setColorAt(s.at.id, this.col.set(s.part.color).multiply(s.back ? stop!.metal : WHITE));
    }
    props.list.forEach((p, i) => {
      for (const part of STREET_PROPS[p.kind].parts) {
        if (!part.lamp) continue;
        this.lampOf.set(i, this.lamps.length);
        // A lamp on a wall hangs lower than a street lamp's head, a dim bulb lighting a small pool.
        const h = STREET_PROPS[p.kind].onWall ? { h: part.y ?? 0, dim: WALL_LAMP_DIM } : {};
        this.lamps.push({ x: p.x + p.ox * (part.out ?? 0), y: p.y + p.oy * (part.out ?? 0), ...h });
      }
      this.place(i);
    });
    // Round a tile's props standing, and wide enough for one lying where it fell (the tallest, a lamp).
    const round = (mesh: THREE.BatchedMesh) => { mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += FALL_REACH; };
    for (const t of batches.built) { round(t.mesh); this.follow([t.mesh], t.x, t.y, FAR_DRAW); }
    if (faces) round(faces);
    // A tile's low props in its batch, and its stop signs' faces in theirs: shown or not one by one.
    for (const t of shown) {
      let on = true;
      this.follow([{ get visible() { return on; }, set visible(v: boolean) { if (v !== on) { on = v; for (const a of t.slots) a.mesh.setVisibleAt(a.id, v); } } }], t.x, t.y, t.far);
    }
  }

  /** Shows `meshes` (anything with a `visible` switch) only while the map tile holding (`x`, `y`) is
   *  within `far` of the camera. */
  private follow(meshes: Shown[], x: number, y: number, far: number): void {
    // The whole tile's square (and a fallen prop past its edge): every mesh of a tile is judged alike.
    const cx = (Math.floor(x / TILE) + 0.5) * TILE, cz = (Math.floor(y / TILE) + 0.5) * TILE;
    for (const mesh of meshes) this.reach.push({ mesh, x: cx, z: cz, r: TILE * Math.SQRT1_2 + FALL_REACH, far });
    this.seenFrom.set(Infinity, Infinity);
  }

  /** Each tile's meshes and how far off they still draw (m, to the tile's nearest edge). */
  private reach: { mesh: Shown; x: number; z: number; r: number; far: number }[] = [];
  private seenFrom = new THREE.Vector2(Infinity, Infinity);

  /** Draws only the tiles near enough to see their props (across the ground from the camera):
   *  past that a hydrant is a pixel or two under the fog, and every tile was a draw in both passes. */
  private cull(eye: THREE.Vector3): void {
    if (this.seenFrom.distanceToSquared(this.v2.set(eye.x, eye.z)) < 64) return;
    this.seenFrom.copy(this.v2);
    for (const t of this.reach) t.mesh.visible = Math.hypot(t.x - eye.x, t.z - eye.z) - t.r < t.far;
  }
  private v2 = new THREE.Vector2();

  /** Something was knocked over: by your own car (`mine`, at once), or by anyone else (the server's
   *  word). The game plays the hit and jolts your car (game/propHits.ts). */
  onHit: (i: number, mine: boolean) => void = () => {};

  /** A traffic light went down (or up): its live lamp face goes with it (render/streetProps.ts). */
  onSignal: (k: number, down: boolean) => void = () => {};

  /** Down props that gush water out of the stub (packs fx 'jet': hydrants). */
  *jets(): Iterable<{ x: number; y: number }> {
    for (const i of new Set([...this.down.keys(), ...this.mine.keys()])) {
      const p = this.props.list[i];
      if (STREET_PROPS[p.kind].fx === 'jet') yield p;
    }
  }

  /** Standing (as far as this client knows)? */
  standing(i: number): boolean { return !this.down.has(i) && !this.mine.has(i); }

  /** Your own car knocked it over: it starts to fall at once, ahead of the server. */
  knock(i: number, angle: number): void {
    if (!this.down.has(i) && !this.mine.has(i)) { this.falling.set(i, 0); this.onHit(i, true); }
    this.mine.set(i, angle);
    this.place(i);
  }

  /** The server's list of what's down. Newly down ones fall (not the ones already lying there
   *  when you arrive). */
  setDown(list: [number, number][]): void {
    const before = new Set([...this.down.keys(), ...this.mine.keys()]);
    this.down = new Map(list.map(([i, a]) => [i, a / 100]));
    this.mine.clear();
    for (const i of this.down.keys()) if (!before.has(i) && this.synced) { this.falling.set(i, 0); this.onHit(i, false); }
    for (const i of before) if (!this.down.has(i)) this.falling.delete(i);
    this.synced = true;
    for (const i of new Set([...before, ...this.down.keys()])) this.place(i);
  }

  /** Every frame: the tiles in reach of the camera (at `eye`), and props on their way down. */
  update(dt: number, eye: THREE.Vector3): void {
    this.cull(eye);
    if (!this.falling.size) return;
    for (const [i, t] of this.falling) {
      const done = t + dt >= this.fallTime(i) + BOUNCE;
      if (done) this.falling.delete(i); else this.falling.set(i, t + dt);
      this.place(i);
    }
  }

  /** Props falling: how long since they were hit (s). */
  private falling = new Map<number, number>();
  /** The server's first list has come (props already down then just lie there). */
  private synced = false;

  /** A tall pole takes longer to come down than a trash can (like a toppling rod, ~√height). */
  private fallTime(i: number): number {
    const h = Math.max(...STREET_PROPS[this.props.list[i].kind].parts.map((p) => (p.y ?? 0) + p.h));
    return 0.25 + 0.2 * Math.sqrt(h);
  }

  /** How far over (0 upright .. π/2 flat): speeding up as it goes, then a little bounce. */
  private tilt(i: number): number {
    const t = this.falling.get(i);
    if (t === undefined) return Math.PI / 2;
    const T = this.fallTime(i);
    if (t < T) { const u = t / T; return (Math.PI / 2) * u * u; }
    const b = (t - T) / BOUNCE;
    return Math.PI / 2 - 0.12 * Math.sin(Math.PI * b) * (1 - b);
  }

  /** Puts a prop's parts standing, or tipped over about its foot the way it was hit. */
  private place(i: number): void {
    const p = this.props.list[i];
    const fell = this.down.get(i) ?? this.mine.get(i);
    const lamp = this.lampOf.get(i);
    if (lamp !== undefined) this.lamps[lamp].off = fell !== undefined;
    if (p.signal !== undefined) this.onSignal(p.signal, fell !== undefined);
    // Tipping about the foot: turn the fall direction onto +x, tip +y over toward it, turn back.
    const pivot = this.pivot.identity();
    // On the raised sidewalk where there is one (world/pavement.ts).
    const z = groundAt(p.x, p.y);
    if (fell !== undefined) {
      const th = this.tilt(i);
      pivot.makeTranslation(p.x, z + 0.12 * Math.sin(th), p.y)
        .multiply(this.r1.makeRotationY(-fell)).multiply(this.r2.makeRotationZ(-th)).multiply(this.r3.makeRotationY(fell))
        .multiply(this.r4.makeRotationY(-this.twist(i, fell) * Math.min(1, th / (Math.PI / 2))));
    } else pivot.makeTranslation(p.x, z, p.y);
    for (const s of this.slots[i]) {
      const { part } = s;
      if (!part) {
        this.m.compose(this.v.set(0, 0, 0), this.q.setFromAxisAngle(this.yAxis, s.turn ?? 0), this.sc.set(1, 1, 1));
        this.put(s, this.m.premultiply(pivot));
        continue;
      }
      const y = part.y ?? 0, reach = p.reach ?? 0;
      // A traffic light's arm spans its road; its head hangs at the tip.
      const out = part.span === 'arm' ? reach / 2 : part.span === 'end' ? reach - 0.3 : part.out ?? 0;
      const sx = part.w, sy = part.h, sz = part.span === 'arm' ? reach + 0.15 : part.d ?? part.w;
      // Standing: the part's own spot, its long side out over the road for an arm.
      const along = p.ox !== 0 ? [sz, sy, sx] : [sx, sy, sz];
      this.m.compose(this.v.set(p.ox * out, y, p.oy * out), this.q.identity(), this.sc.set(along[0], along[1], along[2]));
      if (part.shape === 'stopFace') {
        this.q.setFromEuler(this.signRotation.set(-0.12, Math.atan2(p.ox, p.oy), 0, 'YXZ'));
        this.m.compose(this.v.set(0, y, 0), this.q, this.sc.set(sx, sy, 1));
      }
      this.put(s, this.m.premultiply(pivot));
    }
  }

  private put(s: Slot, m: THREE.Matrix4): void {
    s.at.mesh.setMatrixAt(s.at.id, m);
  }

  /** A post with an arm out over the road (a lamp's, a traffic light's mast arm) turns on its foot as
   *  it goes over, so the arm lands flat beside it: toppled along the arm, the arm would end up
   *  buried in the road, or standing straight up out of it toppled away from it (rad, map angle). */
  private twist(i: number, fell: number): number {
    const p = this.props.list[i];
    if (!STREET_PROPS[p.kind].parts.some((pt) => pt.span === 'arm' || (pt.out ?? 0) > 0)) return 0;
    // The arm's way round to the nearer side square to the fall.
    let d = fell + Math.PI / 2 - Math.atan2(p.oy, p.ox);
    d = ((d % Math.PI) + Math.PI) % Math.PI;
    return d > Math.PI / 2 ? d - Math.PI : d;
  }

  private col = new THREE.Color();
  private signRotation = new THREE.Euler();
  private yAxis = new THREE.Vector3(0, 1, 0);
  private pivot = new THREE.Matrix4();
  private r1 = new THREE.Matrix4();
  private r2 = new THREE.Matrix4();
  private r3 = new THREE.Matrix4();
  private r4 = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
}

/** The little bounce when a fallen prop hits the ground (s). */
const BOUNCE = 0.22;
