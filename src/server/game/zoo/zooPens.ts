// A zoo's pens as its book keeps them (docs/ZOO.md slice 2): each pen's animals and habitat, starting
// from the city's layout (world/grounds.ts), and the owner's works on them from the office. Buying
// animals in, selling them out, a new floor, a pool, a shelter, a glass front. The pens' wellbeing
// is the shared rule (shared/zoo/wellbeing.ts).
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { Grounds } from '../../../shared/world/grounds';
import { mostIn, RESALE_SHARE, speciesOf, wellbeing, type ZooPen } from '../../../shared/zoo/wellbeing';

/** A pen as it's saved: animal, count, ground, pool, shelter, glass, how many sick. */
export type SavedPen = [string, number, string, boolean, boolean, boolean, number?];

const $ = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const areaOf = (g: Grounds, p: number) => { const r = g.pens[p].rect; return (r.x1 - r.x0) * (r.y1 - r.y0); };

/** The pens as the city lays them out (the exhibits' animals, floors, pools, shelters, fronts), or as saved. */
export function startPens(spec: ZooSpec, g: Grounds, exhibits: { dressing?: string[]; barrier?: string }[], saved?: SavedPen[]): ZooPen[] {
  const pens = g.pens.map((pen, p): ZooPen => {
    const s = saved?.[p], e = exhibits[p % Math.max(1, exhibits.length)];
    const ground = spec.grounds.find((x) => x.color === pen.ground)?.id ?? spec.grounds[0].id;
    return s
      ? { animal: s[0], count: s[1], ground: s[2], pool: s[3], shelter: s[4], glass: s[5], area: areaOf(g, p), well: 1, sick: s[6] ?? 0 }
      : { animal: pen.animal, count: pen.count, ground, pool: !!pen.pool, shelter: !!e?.dressing?.includes('shelter'), glass: e?.barrier === 'glass', area: areaOf(g, p), well: 1, sick: 0 };
  });
  for (const pen of pens) pen.well = wellbeing(spec, pen).well;
  return pens;
}

export const savePens = (pens: ZooPen[]): SavedPen[] => pens.map((p) => [p.animal, p.count, p.ground, p.pool, p.shelter, p.glass, p.sick]);

/** Buys `n` of `animal` into the pen (n < 0 sells that many back). `pay`: takes the money (false: not
 *  enough). An error, or null. */
export function stock(spec: ZooSpec, pen: ZooPen, animal: string, n: number, pay: (cost: number) => boolean, earn: (sum: number) => void): string | null {
  const sp = speciesOf(spec, animal);
  if (!sp || !Number.isInteger(n) || n === 0) return 'No such animal.';
  if (n < 0) {
    if (pen.animal !== animal || pen.count < -n) return 'There aren\'t that many to sell.';
    earn(Math.round(sp.price * RESALE_SHARE) * -n);
    pen.count += n;
    pen.sick = Math.min(pen.sick, pen.count); // the healthy ones go first, but there's only so many
    pen.well = wellbeing(spec, pen).well;
    return null;
  }
  if (pen.count > 0 && pen.animal !== animal) return 'Sell what\'s in this pen first.';
  if (sp.wants.glass && !pen.glass) return 'Too dangerous behind a railing: glaze the front first.';
  if (pen.count + n > mostIn(sp, pen.area)) return `There's no room for more than ${mostIn(sp, pen.area)} here.`;
  if (!pay(sp.price * n)) return `${n === 1 ? 'One' : n} costs ${$(sp.price * n)}. The zoo can't afford it.`;
  pen.animal = animal;
  pen.count += n;
  pen.well = wellbeing(spec, pen).well;
  return null;
}

/** Works on the pen: `what` 'ground:<id>' lays a new floor; 'pool', 'shelter', 'glass' build one (or
 *  take it out, free; a dangerous animal's glass stays while it's in). An error, or null. */
export function works(spec: ZooSpec, pen: ZooPen, what: string, pay: (cost: number) => boolean): string | null {
  if (what.startsWith('ground:')) {
    const id = what.slice(7);
    if (!spec.grounds.some((x) => x.id === id)) return 'No such ground.';
    if (pen.ground === id) return 'It has that already.';
    if (!pay(spec.build.ground)) return `A new floor is ${$(spec.build.ground)}.`;
    pen.ground = id;
  } else if (what === 'pool' || what === 'shelter' || what === 'glass') {
    if (pen[what]) {
      if (what === 'glass' && pen.count > 0 && speciesOf(spec, pen.animal)?.wants.glass) return 'Not with dangerous animals in.';
      pen[what] = false;
    } else {
      if (!pay(spec.build[what])) return `That's ${$(spec.build[what])}.`;
      pen[what] = true;
    }
  } else return 'No such works.';
  pen.well = wellbeing(spec, pen).well;
  return null;
}
