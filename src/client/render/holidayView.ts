// December's decorations drawn (render/holidayLights.ts places them): up from the first of December,
// gone in January. The strings of lights are three clouds of soft points, one steady and two that
// twinkle turn about, lit at dusk; the trees and wreaths are the Blender models (art/holiday.py),
// instanced a map tile at a time, their bulbs (material role `bulb`) glowing in their own colors and a
// soft halo around each. The town squares' big tree stands in for the monument, hidden meanwhile. A
// house the story decorates has its laser projector (render/holidayLaser.ts). A building's lights and
// wreath go with it when the walk-in cutaway hides it (render/hideable.ts). Yard and park snowmen
// (art/snowmen.py) are instanced the same way, standing whenever snow lies, December or not.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Breakables } from '../../shared/world/breakables';
import type { City } from '../../shared/world/cityTypes';
import { hiddenOwners, ownInstance } from './hideable';
import { LaserView } from './holidayLaser';
import { type Bulb, holidayDecorations, type Put } from './holidayLights';
import { buildHolidayStreets } from './holidayStreet';
import { byTile, TILE } from './instancing';
import { holidayModel, type Model, snowmanModel } from './models';
import { lightHalo } from './lightHalo';
import { HolidayLightGeometry } from './holidayLightGeometry';
import type { Eave } from './houseModels';
import { instancedLevels } from './instancedLevels';

/** A bulb's halo (m across). */
const HALO = 0.6;
/** Bulbs on a model this close together are one bulb (m): one halo each. */
const BULB_CELL = 0.22;
/** The models are instanced this many map tiles square at a time (few, small, and up one month). */
const PATCH = TILE * 2;

const uGlow = { value: 0 }, uTime = { value: 0 };
/** The models' material: in their own colors, the bulbs (vertex `glow` > 0, its value their phase)
 *  lit in theirs, softly pulsing. */
const modelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
modelMat.onBeforeCompile = (s) => {
  s.uniforms.uGlow = uGlow;
  s.uniforms.uTime = uTime;
  s.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = glow;');
  s.fragmentShader = 'uniform float uGlow;\nuniform float uTime;\nvarying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n  if (vGlow > 0.0) totalEmissiveRadiance += diffuseColor.rgb * uGlow * (0.75 + 0.25 * sin(uTime * 2.3 + vGlow * 2.1));');
};
modelMat.customProgramCacheKey = () => 'holiday';

/** A model's parts as one geometry, each vertex in its part's color, `glow` set on its bulbs; and
 *  its bulbs' middles (model space) with their colors, for the halos. */
function merged(model: Model): { geo: THREE.BufferGeometry; bulbs: { p: THREE.Vector3; color: number }[] } | null {
  const parts: THREE.BufferGeometry[] = [], bulbs: { p: THREE.Vector3; color: number }[] = [];
  model.parts.forEach((part, k) => {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    const n = g.attributes.position.count, col = new Float32Array(n * 3), glow = new Float32Array(n);
    const bulb = part.role === 'bulb';
    for (let i = 0; i < n; i++) { col.set([part.color.r, part.color.g, part.color.b], i * 3); glow[i] = bulb ? 1 + k : 0; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    parts.push(g);
    if (!bulb) return;
    const seen = new Set<string>(), pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = `${Math.round(x / BULB_CELL)},${Math.round(y / BULB_CELL)},${Math.round(z / BULB_CELL)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bulbs.push({ p: new THREE.Vector3(x, y, z), color: part.color.getHex() });
    }
  });
  const geo = parts.length ? mergeGeometries(parts) : null;
  return geo ? { geo, bulbs } : null;
}

/** Pieces shown in December only, from elsewhere (render/rural/ruralView.ts: the children's home's
 *  box tree), shown and hidden with the decorations. */
export const decemberOnly: THREE.Object3D[] = [];

export class HolidayView {
  private group = new THREE.Group();
  /** Yard and park snowmen, up while snow lies (December or not). */
  private snowmen = new THREE.Group();
  private laser: LaserView | null = null;
  private sets: THREE.PointsMaterial[] = [];
  private points: THREE.Points[] = [];
  private tree = false;
  private shown = false;
  private streetLit: (lit: number) => void = () => {};
  /** `monuments`: the squares' monuments (render/parkView.ts), hidden while the tree's up. */
  constructor(scene: THREE.Scene, city: City, private monuments: THREE.Object3D, eaves: ReadonlyMap<number, Eave[]>, props?: Breakables) {
    const deco = holidayDecorations(city, eaves);
    const halos: Bulb[] = [...deco.bulbs];
    this.models(deco.puts, holidayModel, this.group, halos);
    this.models(deco.snowmen, snowmanModel, this.snowmen, halos, (id) => snowmanModel(id + '_far'));
    this.streetLit = buildHolidayStreets(city, props, this.group, halos, deco.wire);
    this.tree = deco.puts.some((p) => p.id === 'xmas_tree');
    this.lights(scene, halos);
    if (deco.wire.length) {
      const geo = new HolidayLightGeometry(deco.wire, 2);
      const wire = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x383832 }));
      wire.onBeforeRender = (_renderer, _scene, camera) => geo.select(camera, wire.matrixWorld, hiddenOwners());
      this.group.add(wire);
    }
    if (deco.lasers.length) this.laser = new LaserView(this.group, deco.lasers);
    this.group.visible = false;
    this.snowmen.visible = false;
    scene.add(this.group, this.snowmen);
  }

  /** `puts` instanced a patch of map at a time into `into`, each model's bulbs' halos added to `halos`. */
  private models(all: Put[], modelOf: (id: string) => Model | undefined, into: THREE.Group, halos: Bulb[], farModelOf?: (id: string) => Model | undefined): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    const byId = new Map<string, Put[]>();
    for (const p of all) { const list = byId.get(p.id) ?? []; list.push(p); byId.set(p.id, list); }
    for (const [id, puts] of byId) {
      const model = modelOf(id), built = model && merged(model);
      if (!built) continue;
      const distant = farModelOf?.(id);
      const far = distant && merged(distant);
      for (const group of byTile(puts, (p) => [p.x, p.y], PATCH).values()) {
        const mesh = new THREE.InstancedMesh(built.geo, modelMat, group.length);
        group.forEach((p, i) => {
          m.compose(new THREE.Vector3(p.x, p.z, p.y), q.setFromAxisAngle(up, -p.angle), one);
          mesh.setMatrixAt(i, m);
          if (p.owner >= 0) ownInstance(p.owner, mesh, i, m);
          built.bulbs.forEach((b, j) => {
            v.copy(b.p).applyMatrix4(m);
            halos.push({ x: v.x, y: v.z, z: v.y, color: b.color, set: id === 'xmas_tree' ? j % 3 : 0, owner: p.owner });
          });
        });
        mesh.castShadow = id !== 'wreath';
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        into.add(far ? instancedLevels(mesh, far.geo) : mesh);
      }
    }
  }

  /** The bulbs' halos, a cloud of points for each set. */
  private lights(scene: THREE.Scene, bulbs: Bulb[]): void {
    for (let s = 0; s < 3; s++) {
      const mine = bulbs.filter(b => b.set === s);
      if (!mine.length) continue;
      const geo = new HolidayLightGeometry(mine);
      const mat = lightHalo(scene, { size: HALO, vertexColors: true });
      const pts = new THREE.Points(geo, mat);
      pts.onBeforeRender = (_renderer, _scene, camera) => geo.select(camera, pts.matrixWorld, hiddenOwners());
      pts.renderOrder = 2;
      this.sets[s] = mat;
      this.points[s] = pts;
      this.group.add(pts);
    }
  }

  /** Each frame: the month (1-12), `lit` 0 by day to 1 in the dark, `t` seconds, and whether snow
   *  lies on the ground (the snowmen stand while it does). */
  update(month: number, lit: number, t: number, snowLying: boolean): void {
    this.snowmen.visible = snowLying;
    const on = month === 12;
    if (on !== this.shown) {
      this.shown = on;
      this.group.visible = on;
      this.monuments.visible = !(on && this.tree);
      for (const o of decemberOnly) o.visible = on;
    }
    if (!on) return;
    uGlow.value = 0.25 + lit * 1.5;
    uTime.value = t;
    this.streetLit(lit);
    const tw = 0.5 + 0.5 * Math.sin(t * 1.7);
    this.points.forEach((p) => { p.visible = lit > 0.03; });
    this.sets.forEach((mat, i) => { mat.opacity = lit * (i === 0 ? 1 : i === 1 ? 0.3 + 0.7 * tw : 1 - 0.7 * tw); });
    this.laser?.update(lit, t);
  }
}
