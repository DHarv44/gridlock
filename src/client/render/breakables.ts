// Street furniture vehicles knock over (shared/world/breakables.ts, packs/streetProps.ts): drawn
// standing, or lying where it fell, the way it was hit. The server says what's down; your own car
// knocks things over at once in the prediction (game/predict.ts) and the server confirms. Lamp
// posts light the street at night while standing (`lamps`). A prop with a Blender model (packs
// `model`, art/street.py) is drawn as that, turned to face its road; the rest as their box parts.
import * as THREE from 'three';
import { STREET_PROPS } from '../../shared/packs';
import type { Breakables } from '../../shared/world/breakables';
import { groundAt } from '../../shared/world/terrain';
import { byTile, lambert, TILE, UNIT } from './instancing';
import { lampHeadMaterial } from './lampLight';
import { propPieces, stopSign } from './propParts';

/** How much of a street lamp's light a lamp on a wall gives (lampLight.ts `dim`). */
const WALL_LAMP_DIM = 0.15;
/** How far past a tile's standing props one can lie, fallen (m): a lamp post's height and its arm. */
const FALL_REACH = 10;
/** How far off a tile's props still draw (m, across the ground to the tile's edge): ones low to the
 *  ground, and the tall ones (a lamp post, a signal's mast) that still show as a line past them. */
const NEAR_DRAW = 240, FAR_DRAW = 450;

/** One instance of a part: a box part (`part`), or a piece of a model (`turn`: its heading, rad). */
interface Slot { mesh: THREE.InstancedMesh; index: number; part?: (typeof STREET_PROPS)[number]['parts'][number]; turn?: number }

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
  private meshes: THREE.InstancedMesh[] = [];

  constructor(scene: THREE.Scene, readonly props: Breakables) {
    // Lamp heads are their own boxes, to glow at night (lampLight.ts).
    const kind = (part: (typeof STREET_PROPS)[number]['parts'][number]) => (part.lamp && part.shape === 'box' ? 'head' : part.shape);
    // A modeled prop's pieces (propParts.ts), shared by the kinds drawn with the same model.
    const modelOf = (k: number) => STREET_PROPS[k].model;
    const piecesOf = (k: number) => { const id = modelOf(k); return id ? propPieces(id) : undefined; };
    // Shared by every tile: the shapes and their materials.
    const plain = lambert(), stop = props.list.some((p) => STREET_PROPS[p.kind].parts.some((pt) => pt.shape === 'stopFace')) ? stopSign() : undefined;
    const unit = { cyl: UNIT.cyl(8), box: UNIT.box() };
    // One set of meshes per map tile (instancing.ts), so the tiles out of view, and out of the sun's
    // shadow box, are skipped: drawn as one set the whole city's props went through both passes.
    for (const ids of byTile(props.list.map((_, i) => i), (i) => [props.list[i].x, props.list[i].y]).values()) {
      const count = { cyl: 0, box: 0, stopFace: 0, head: 0 }, ofModel = new Map<string, number>();
      for (const i of ids) {
        const k = props.list[i].kind, id = modelOf(k);
        if (id && piecesOf(k)) ofModel.set(id, (ofModel.get(id) ?? 0) + 1);
        else for (const part of STREET_PROPS[k].parts) count[kind(part)]++;
      }
      const tile: THREE.InstancedMesh[] = [];
      const make = (geo: THREE.BufferGeometry, n: number, material: THREE.Material | THREE.Material[]) => {
        if (!n) return undefined;
        const mesh = new THREE.InstancedMesh(geo, material, n);
        mesh.castShadow = true; mesh.receiveShadow = true;
        scene.add(mesh);
        tile.push(mesh);
        return mesh;
      };
      const meshes = { cyl: make(unit.cyl, count.cyl, plain), box: make(unit.box, count.box, plain), head: make(unit.box, count.head, lampHeadMaterial),
        stopFace: stop && make(stop.geometry, count.stopFace, stop.materials) };
      const used = { cyl: 0, box: 0, stopFace: 0, head: 0 };
      const pieces = new Map<string, THREE.InstancedMesh[]>(), usedOf = new Map<string, number>();
      for (const [id, n] of ofModel) pieces.set(id, propPieces(id)!.map((pc) => make(pc.geometry, n, pc.material)!));
      for (const i of ids) {
        const p = props.list[i], slots: Slot[] = [], id = modelOf(p.kind) ?? '';
        const own = pieces.get(id);
        if (own) {
          const index = usedOf.get(id) ?? 0;
          usedOf.set(id, index + 1);
          // Its +x out toward the road.
          for (const mesh of own) slots.push({ mesh, index, turn: Math.atan2(-p.oy, p.ox) });
        }
        for (const part of STREET_PROPS[p.kind].parts) {
          if (!own) {
            const k = kind(part), mesh = meshes[k]!, index = used[k]++;
            mesh.setColorAt(index, this.col.set(part.color));
            slots.push({ mesh, index, part });
          }
        }
        this.slots[i] = slots;
      }
      this.meshes.push(...tile);
      const p0 = props.list[ids[0]];
      for (const mesh of tile) this.tileOf.set(mesh, [p0.x, p0.y]);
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
    for (const mesh of this.meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // Round its props standing, and wide enough for one lying where it fell (the tallest, a lamp).
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius += FALL_REACH;
      // A modeled prop low to the ground (a hydrant, a bin) goes at the near distance; the poles and
      // everything built of boxes (posts, signals, lamp heads) at the far one.
      mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
      const low = mesh.geometry !== unit.cyl && mesh.geometry !== unit.box && mesh.geometry !== stop?.geometry && mesh.geometry.boundingBox!.max.y < 3;
      const [x, y] = this.tileOf.get(mesh)!;
      this.follow([mesh], x, y, low ? NEAR_DRAW : FAR_DRAW);
    }
    this.tileOf.clear();
  }

  /** Draws `meshes` only while the map tile holding (`x`, `y`) is within `far` of the camera, like
   *  this tile's own props: a traffic light's heads (render/signalHeads.ts) go with their posts. */
  follow(meshes: THREE.Object3D[], x: number, y: number, far = FAR_DRAW): void {
    // The whole tile's square (and a fallen prop past its edge): every mesh of a tile is judged alike.
    const cx = (Math.floor(x / TILE) + 0.5) * TILE, cz = (Math.floor(y / TILE) + 0.5) * TILE;
    for (const mesh of meshes) this.reach.push({ mesh, x: cx, z: cz, r: TILE * Math.SQRT1_2 + FALL_REACH, far });
    this.seenFrom.set(Infinity, Infinity);
  }

  /** Each tile's meshes and how far off they still draw (m, to the tile's nearest edge). */
  private reach: { mesh: THREE.Object3D; x: number; z: number; r: number; far: number }[] = [];
  private tileOf = new Map<THREE.InstancedMesh, [number, number]>();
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
        s.mesh.setMatrixAt(s.index, this.m.premultiply(pivot));
        s.mesh.instanceMatrix.needsUpdate = true;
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
      s.mesh.setMatrixAt(s.index, this.m.premultiply(pivot));
      s.mesh.instanceMatrix.needsUpdate = true;
    }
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
