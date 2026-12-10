// Bayhaven's Temperate Atlantic trees (art/trees.py -> trees.glb): ten Mid-Atlantic / New England
// species (12 models including maple & plane variants), picked deterministically by habitat
// (inland parks & freshwater ponds get weeping willows — never coastal oceanfronts; historic town
// squares favor elms & oaks; plazas get planes, hornbeams & flowering cherries; suburbs get rich
// neighborhood variety). Each species uses its own leaf/bark palette and seasonal profile.
import * as THREE from 'three';
import type { Rng } from '../../shared/rng';
import { LAND0, LAND_X1, LAND_Y1, type City, type Lot, type Tree } from '../../shared/world/cityTypes';
import { groundUnder } from '../../shared/world/terrain';
import { Batch, lambert } from './instancing';
import { treeModel, type Model } from './models';
import { playerFade } from './playerFade';
import { deciduousLeaves, withSnow } from './seasonLook';
import { type LeafProfile, speciesLeafDepth, withEvergreenNeedles, withSpeciesLeaves } from './treeSeasonLook';
import { twigDepth, twigWood, withTwigs } from './twigCards';

type Habitat = 'pond' | 'inlandPark' | 'coastalPark' | 'square' | 'plaza' | 'yard' | 'wild';

interface SpeciesSpec {
  id: string;
  evergreen?: boolean;
  profile: LeafProfile;
  scale: number;
  greens: string[];
  barks: string[];
  weights: Record<Habitat, number>;
}

const BROWN = ['#564336', '#4c3c31', '#604e42'];

const SPECIES: SpeciesSpec[] = [
  { id: 'tree_round', profile: 1, scale: 1.0, greens: ['#467536', '#52823d', '#3e6b31', '#5f8a3c'], barks: BROWN,
    weights: { pond: 0.06, inlandPark: 0.08, coastalPark: 0.08, square: 0.09, plaza: 0.0, yard: 0.12, wild: 0.10 } },
  { id: 'tree_round_b', profile: 1, scale: 1.0, greens: ['#4a7838', '#568540', '#416e33', '#628d3e'], barks: BROWN,
    weights: { pond: 0.05, inlandPark: 0.07, coastalPark: 0.07, square: 0.07, plaza: 0.0, yard: 0.11, wild: 0.08 } },
  { id: 'tree_broad', profile: 0, scale: 1.02, greens: ['#4d7c3c', '#5a8742', '#477239', '#638c40'], barks: ['#867d6a', '#7a7260', '#908875'],
    weights: { pond: 0.0, inlandPark: 0.03, coastalPark: 0.08, square: 0.12, plaza: 0.18, yard: 0.07, wild: 0.0 } },
  { id: 'tree_broad_b', profile: 0, scale: 1.02, greens: ['#507e3e', '#5d8a44', '#49753b', '#668f42'], barks: ['#827966', '#766e5d', '#8c8471'],
    weights: { pond: 0.0, inlandPark: 0.02, coastalPark: 0.06, square: 0.10, plaza: 0.14, yard: 0.06, wild: 0.0 } },
  { id: 'tree_elm', profile: 2, scale: 1.06, greens: ['#437037', '#4f7d3d', '#3a6432', '#568341'], barks: ['#52463c', '#483e35', '#5d5044'],
    weights: { pond: 0.06, inlandPark: 0.16, coastalPark: 0.12, square: 0.28, plaza: 0.0, yard: 0.10, wild: 0.06 } },
  { id: 'tree_oak', profile: 3, scale: 1.06, greens: ['#3c6531', '#355c2d', '#476e33', '#4e6c2f'], barks: ['#4f463d', '#595047', '#463d34'],
    weights: { pond: 0.10, inlandPark: 0.15, coastalPark: 0.18, square: 0.22, plaza: 0.0, yard: 0.11, wild: 0.22 } },
  { id: 'tree_tall', profile: 0, scale: 1.0, greens: ['#375f31', '#3f6a36', '#31562d'], barks: ['#5a5550', '#4f4b46', '#645e58'],
    weights: { pond: 0.0, inlandPark: 0.0, coastalPark: 0.0, square: 0.0, plaza: 0.24, yard: 0.08, wild: 0.0 } },
  { id: 'tree_birch', profile: 2, scale: 1.0, greens: ['#688f3b', '#769a45', '#5d8639'], barks: ['#d7d2c5', '#cdc7b8', '#dfdace'],
    weights: { pond: 0.12, inlandPark: 0.10, coastalPark: 0.06, square: 0.0, plaza: 0.18, yard: 0.11, wild: 0.10 } },
  { id: 'tree_ornamental', profile: 5, scale: 0.88, greens: ['#53813e', '#5f8c45', '#598541', '#4c7839'], barks: ['#4b3b33', '#40322b', '#56453c'],
    weights: { pond: 0.0, inlandPark: 0.08, coastalPark: 0.06, square: 0.12, plaza: 0.26, yard: 0.10, wild: 0.0 } },
  { id: 'tree_willow', profile: 4, scale: 1.12, greens: ['#6c8e43', '#77984b', '#60833d', '#7da052'], barks: ['#584a3c', '#4d4135', '#625445'],
    // Inland freshwater ponds & inland parks ONLY — strictly 0 near coastal oceanfronts!
    weights: { pond: 0.55, inlandPark: 0.16, coastalPark: 0.0, square: 0.0, plaza: 0.0, yard: 0.0, wild: 0.0 } },
  { id: 'tree_pine', evergreen: true, profile: 0, scale: 1.04, greens: ['#2e5434', '#2a4d36', '#345a3b'], barks: ['#684430', '#5c3c2a', '#724d36'],
    weights: { pond: 0.06, inlandPark: 0.08, coastalPark: 0.16, square: 0.0, plaza: 0.0, yard: 0.07, wild: 0.24 } },
  { id: 'tree_spruce', evergreen: true, profile: 0, scale: 1.04, greens: ['#294a38', '#2d533f', '#254233', '#315847'], barks: ['#4b3a30', '#42332a', '#534136'],
    weights: { pond: 0.0, inlandPark: 0.07, coastalPark: 0.13, square: 0.0, plaza: 0.0, yard: 0.07, wild: 0.20 } },
];

const MODEL_R = 1.15;
const COAST_BAND = 160;
const POND_BAND = 24;

function isCoastal(city: City, x: number, y: number): boolean {
  if (city.edge !== 'sea') return false;
  return x < LAND0 + COAST_BAND || x > LAND_X1 - COAST_BAND || y < LAND0 + COAST_BAND || y > LAND_Y1 - COAST_BAND;
}

export function treeHabitat(city: City, treeLots: Lot[], t: Tree): Habitat {
  if (city.ponds.some((p) => t.x > p.x0 - POND_BAND && t.x < p.x1 + POND_BAND && t.y > p.y0 - POND_BAND && t.y < p.y1 + POND_BAND)) {
    return 'pond';
  }
  const lot = treeLots.find((l) => t.x >= l.rect.x0 && t.x <= l.rect.x1 && t.y >= l.rect.y0 && t.y <= l.rect.y1);
  if (!lot) return 'wild';
  if (lot.square !== undefined) return 'square';
  if (lot.use === 'park') return isCoastal(city, t.x, t.y) ? 'coastalPark' : 'inlandPark';
  if (lot.use === 'plaza') return 'plaza';
  if (lot.use === 'yard') return 'yard';
  return 'wild';
}

function pickSpecies(kinds: { sp: SpeciesSpec }[], hab: Habitat, u: number): number {
  let total = 0;
  for (const k of kinds) total += k.sp.weights[hab];
  if (total <= 0) return Math.min(kinds.length - 1, Math.floor(u * kinds.length));
  let roll = u * total;
  for (let i = 0; i < kinds.length - 1; i++) {
    const w = kinds[i].sp.weights[hab];
    if (roll <= w && w > 0) return i;
    roll -= w;
  }
  return kinds.length - 1;
}

/** Plants the city's trees from the Blender models; false if none are loaded. */
export function modelTrees(scene: THREE.Scene, city: City, rng: Rng): boolean {
  // Keep one shared depth material per seasonal leaf profile (0..5) + one twig shadow material.
  const depths = new Map<LeafProfile, THREE.MeshDepthMaterial>();
  const depthFor = (p: LeafProfile) => {
    let d = depths.get(p);
    if (!d) depths.set(p, (d = speciesLeafDepth(p)));
    return d;
  };
  const twigShadow = twigDepth();
  const kinds = SPECIES.flatMap((sp) => {
    const m = treeModel(sp.id);
    if (!m) return [];
    const evergreen = !!sp.evergreen;
    const crown = (m as Model).parts.find((p) => p.role === 'leaf');
    const parts = (m as Model).parts.map((p) => {
      const leaf = p.role === 'leaf', twigs = !leaf && !evergreen && !!crown;
      // Keep true geometric normals (no liftUnder flip!) so withSnow only settles on true top surfaces.
      const geo = twigs ? withTwigs(p.geometry, crown!.geometry) : p.geometry;
      const mat = leaf ? playerFade.wrap(evergreen ? withEvergreenNeedles(lambert()) : withSpeciesLeaves(lambert(), sp.profile))
        : twigs ? twigWood(withSnow(lambert(), 0.04, 0.42)) : withSnow(lambert(), 0.04, 0.46);
      if (leaf && !evergreen) deciduousLeaves.push(mat);
      return {
        leaf,
        batch: new Batch(geo, mat, { cast: true, receive: !leaf }),
        depth: leaf && !evergreen ? depthFor(sp.profile) : twigs ? twigShadow : null,
      };
    });
    return [{ sp, parts }];
  });
  if (!kinds.length) return false;

  const treeLots = city.lots.filter((l) => l.use === 'park' || l.use === 'plaza' || l.use === 'yard' || l.use === 'wild');
  for (const t of city.trees) {
    const hab = treeHabitat(city, treeLots, t);
    const { sp, parts } = kinds[pickSpecies(kinds, hab, rng.next())];
    const s = (t.r / MODEL_R) * sp.scale * rng.range(0.9, 1.1);
    const z = groundUnder(t.x, t.y, 0.4), rot = rng.next() * Math.PI * 2;
    const green = rng.pick(sp.greens), bark = rng.pick(sp.barks);
    const sy = s * rng.range(0.95, 1.06);
    for (const p of parts) p.batch.add(t.x, z, t.y, s, sy, s, p.leaf ? green : bark, rot);
  }
  for (const { parts } of kinds) {
    for (const p of parts) for (const m of p.batch.build(scene)) if (p.depth) m.customDepthMaterial = p.depth;
  }
  return true;
}
