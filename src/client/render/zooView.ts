// A zoo drawn (world/grounds.ts lays it out; its benches, lamps and trash cans are drawn with the parks',
// render/parkView.ts): the railing, pen fences and viewing barriers as Blender panels repeated down
// each run (stretched a little to fit it exactly), brick piers at the corners and every so often
// down the railing, the gate, booths, keepers' hut and each pen's dressing (art/park.py), and every
// exhibit's sign lettered with its animal's name. Everything but the plinths is see-through above
// knee height, so the animals show from the path and from above. A ranch (world/ranch.ts) is drawn
// the same way: its fences as panels, its buildings and yard pieces as props.
import * as THREE from 'three';
import { VEHICLES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import type { Barrier, Grounds } from '../../shared/world/grounds';
import { cutAway, cutPart } from './groundsCutaway';
import { parkModel } from './models';
import { PropBatches } from './propBatches';
import { startZooPens } from './zooPens';

/** A barrier panel's length (art/zoo_pieces.py; a round pen's pipe panel, art/ranch_pieces.py), and
 *  a pier every this many railing panels. */
const PANEL = 3, PIPE_PANEL = 4.2, PIER_EVERY = 8;
const MODEL: Record<Barrier['kind'], string> = { rail: 'zoo_rail', fence: 'pen_fence', front: 'pen_front', glass: 'pen_glass', pier: 'zoo_pier',
  board: 'ranch_board', post: 'ranch_rail', pipe: 'round_panel' };
/** The sign board's face (art/zoo_buildings.py sign_board): its size, how far in front, how high. */
const FACE_W = 1.2, FACE_H = 0.8, FACE_OUT = 0.046, FACE_Y = 1.3;
const LEAVES = ['#7d8a3c', '#6f7f36', '#8a9445'];

const signMats = new Map<string, THREE.MeshLambertMaterial>(), plate = new THREE.PlaneGeometry(FACE_W, FACE_H);

/** An exhibit sign's lettered face (one material a name, kept), stood at a sign board. */
export function signFace(name: string, s: { x: number; y: number; angle: number }): THREE.Mesh {
  let mat = signMats.get(name);
  if (!mat) signMats.set(name, (mat = new THREE.MeshLambertMaterial({ map: signTexture(name) })));
  const m = new THREE.Mesh(plate, mat);
  m.position.set(s.x + Math.cos(s.angle) * FACE_OUT, FACE_Y, s.y + Math.sin(s.angle) * FACE_OUT);
  m.rotation.y = Math.PI / 2 - s.angle;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  return m;
}

/** A barrier's panels down its run (stretched a little to fit), as `kind`, with piers down a railing. */
export function addRun(props: PropBatches, b: Barrier, kind: Barrier['kind'] = b.kind): void {
  const P = kind === 'pipe' ? PIPE_PANEL : PANEL;
  const len = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y), n = Math.max(1, Math.round(len / P)), s = len / (n * P);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = b.a.x + (b.b.x - b.a.x) * t, y = b.a.y + (b.b.y - b.a.y) * t;
    props.add(MODEL[kind], x, y, b.face, 1, 1, s);
    if (kind === 'rail' && i % PIER_EVERY === PIER_EVERY - 1 && i < n - 2) {
      const tp = (i + 1) / n;
      props.add(MODEL.pier, b.a.x + (b.b.x - b.a.x) * tp, b.a.y + (b.b.y - b.a.y) * tp, b.face);
    }
  }
}

/** The pen of a zoo's (not a ranch's or a works') that a point's in, if any: its pieces are the book's to draw. */
export function penAt(g: Grounds, x: number, y: number): number {
  if (g.kind) return -1; // a ranch's or a works' pens are the city's
  return g.pens.findIndex((p) => x > p.rect.x0 - 0.4 && x < p.rect.x1 + 0.4 && y > p.rect.y0 - 0.4 && y < p.rect.y1 + 0.4);
}

function signTexture(name: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f1ecdd'; g.fillRect(0, 0, 384, 256);
  g.fillStyle = '#3f6a2a'; g.fillRect(0, 0, 384, 58);
  g.fillStyle = '#f1ecdd'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('BAYHAVEN ZOO', 192, 30);
  g.fillStyle = '#26301f';
  let size = 64;
  do { g.font = `bold ${size}px serif`; size -= 4; } while (g.measureText(name.toUpperCase()).width > 350 && size > 20);
  g.fillText(name.toUpperCase(), 192, 150);
  g.fillStyle = '#3f6a2a'; g.fillRect(40, 212, 304, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const LEAF_TINTS = LEAVES;

/** The grounds' fixed pieces. A zoo's pens (their fronts, signs, floors and dressing) are its book's
 *  to draw, as the owner changes them: render/zooPens.ts. */
export function buildZoos(scene: THREE.Scene, city: City): void {
  const grounds = city.grounds ?? [];
  if (!grounds.length) return;
  const props = new PropBatches(parkModel);
  for (const g of grounds) {
    const zoo = !g.kind;
    for (const b of g.barriers) {
      if (b.kind === 'pier') { props.add(MODEL.pier, b.a.x, b.a.y, 0); continue; }
      if (zoo && (b.kind === 'front' || b.kind === 'glass')) continue;
      addRun(props, b);
    }
    g.props.forEach((p, k) => {
      if (penAt(g, p.x, p.y) >= 0) return;
      // A walk-in building's roof and loft, each in a group of its own to come off (render/groundsCutaway.ts).
      if (cutAway(p.id)) {
        const part = new PropBatches(parkModel), group = new THREE.Group();
        part.add(p.id, p.x, p.y, p.angle);
        part.build(group);
        scene.add(group);
        cutPart(p.id, p.x, p.y, group);
        return;
      }
      props.add(p.id, p.x, p.y, p.angle, 1, 1, p.s ?? 1, 0, LEAVES[k % LEAVES.length]);
    });
    if (zoo) continue;
    for (const s of g.signs) {
      props.add('sign_board', s.x, s.y, s.angle);
      scene.add(signFace(VEHICLES.find((v) => v.id === s.animal)?.name ?? s.animal, s));
    }
  }
  props.build(scene);
  startZooPens(scene, city);
}
