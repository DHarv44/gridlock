// Head-and-shoulders pictures of people for the phone's contacts, from the game's own ped models
// (pedMesh.ts) seen face on: a caller as the person you meet in the street (the archetype that talks
// for them), a gang as one of its members, anyone else as a passer-by. Made once each and kept.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { hash32 } from '../../shared/math';
import { CALLERS, CHARACTER_LOOKS, type CharLook, DEFAULT_LOOK, FACTIONS, type LookKey, PEDS, PLAYER_ARCHETYPE } from '../../shared/packs';
import { WOMENS_HAIR } from '../../shared/packs/hairstyles';
import { makePed, PED_S } from './pedMesh';

const SIZE = 96;
const faces = new Map<string, string>();
let kit: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; canvas: HTMLCanvasElement } | null = null;

/** A number from a contact id, so the same contact always has the same face. */
const seed = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 100000 + 1; };

/** The archetype a contact looks like: whoever talks for them, their gang's people, or anyone. */
function archOf(id: string): number {
  // A dancer who gave you her number (server systems/dancerNumbers.ts).
  if (id.startsWith('dancer:')) return Math.max(0, PEDS.findIndex((p) => p.digits));
  const talker = PEDS.findIndex((p) => p.talker === id);
  if (talker >= 0) return talker;
  const crew = CALLERS.find((c) => c.id === id)?.crew ?? id;
  const member = FACTIONS.some((f) => f.id === crew) ? PEDS.findIndex((p) => p.faction === crew && p.behaviour !== 'player') : -1;
  return member >= 0 ? member : Math.max(0, PLAYER_ARCHETYPE);
}

/** A named caller's own look (a man's or a woman's hair; their gang's colour on, where they have
 *  one), from the character creator's choices; others keep their archetype's. */
function lookOf(id: string, n: number, arch: number): CharLook | undefined {
  const c = CALLERS.find((x) => x.id === id);
  if (!c) return undefined;
  const L = CHARACTER_LOOKS, pick = (k: LookKey, salt: number) => (hash32(n + salt) >>> 0) % Math.max(1, L[k].length);
  const styles = c.who === 'woman' ? WOMENS_HAIR : [0, 1];
  // The shirt nearest their gang's.
  const want = new THREE.Color(PEDS[arch].look.top[0] ?? '#808080'), col = new THREE.Color();
  let topColor = pick('topColor', 2), best = Infinity;
  if (c.crew) L.topColor.forEach((hex, i) => { col.set(hex); const d = Math.hypot(col.r - want.r, col.g - want.g, col.b - want.b); if (d < best) { best = d; topColor = i; } });
  // Men sometimes with a beard; anyone sometimes in glasses.
  const beard = c.who === 'woman' || hash32(n + 11) % 3 ? 0 : 1 + (hash32(n + 12) >>> 0) % (L.beard.length - 1);
  const eyewear = hash32(n + 13) % 4 ? 0 : 1 + (hash32(n + 14) >>> 0) % (L.eyewear.length - 1);
  return { ...DEFAULT_LOOK, skin: pick('skin', 1), hair: pick('hair', 6), hairStyle: styles[(hash32(n + 8) >>> 0) % styles.length],
    top: pick('top', 9), topColor, bottomColor: pick('bottomColor', 3), beard, eyewear, chain: pick('chain', 15) };
}

function setup(): NonNullable<typeof kit> {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(SIZE, SIZE, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight('#ffffff', 2);
  key.position.set(4, 5, 2);
  scene.add(key, new THREE.HemisphereLight('#e6ecf2', '#2a2622', 1));
  // The face looks along +x: the camera stands in front of it, a touch above, at head height.
  const cam = new THREE.PerspectiveCamera(14, 1, 0.1, 20);
  cam.position.set(1.75 * PED_S, 1.78 * PED_S, 0.3 * PED_S);
  cam.lookAt(0, 1.66 * PED_S, 0);
  return { r, scene, cam, canvas };
}

/** The picture (an image URL) for contact `id`, or '' where there's no WebGL. */
export function faceOf(id: string): string {
  const have = faces.get(id);
  if (have !== undefined) return have;
  let url = '';
  try {
    kit ??= setup();
    const n = seed(id), arch = archOf(id);
    const v = makePed(n, arch, null, lookOf(id, n, arch));
    kit.scene.add(v.root);
    kit.r.render(kit.scene, kit.cam);
    url = kit.canvas.toDataURL('image/png');
    kit.scene.remove(v.root);
    v.dispose();
  } catch { /* no WebGL: the contact keeps its colour dot */ }
  faces.set(id, url);
  return url;
}
