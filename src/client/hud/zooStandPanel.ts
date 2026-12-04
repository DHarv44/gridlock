// The zoo office's stands (hud/zooOffice.ts; docs/ZOO.md slice 4): the promenade's slots, picked on
// the plan (hud/zooPlan.ts) or from the row of chips. An empty one can have any of the pack's stands
// put up in it; one with a stand can have it pulled down. What each brings (shared/zoo/stands.ts):
// visitors drawn, a longer stay, the counter's takings and its vendor's wage. The server
// (game/zoo/zooStands.ts) checks it and takes the money.
import type { ZooSpec } from '../../shared/packs/zooTypes';
import { standOf, standWages, type ZooStands } from '../../shared/zoo/stands';
import type { TGroup } from './cardTable';
import { money as $ } from './tableFelt';
import { planUi } from './zooPlan';

export type StandSend = (slot: number, id: string) => void;

const label = (spec: ZooSpec, id: string | null) => standOf(spec, id)?.name ?? 'Empty';

/** The stands' groups for the owner's side of the office. */
export function standGroups(spec: ZooSpec, stands: ZooStands, money: number, send: StandSend): TGroup[] {
  if (!stands.length) return [];
  if (planUi.stand >= stands.length) planUi.stand = -1;
  const up = stands.filter(Boolean).length, wages = standWages(spec, stands);
  const groups: TGroup[] = [{
    name: `Stands · ${up} of ${stands.length} spots` + (wages ? ` · vendors ${$(wages)} a day` : ''), chips: true,
    btns: stands.map((id, k) => ({ text: `${k + 1}. ${label(spec, id)}`, on: k === planUi.stand, act: () => { planUi.stand = k; } })),
  }];
  const k = planUi.stand;
  if (k < 0) return groups;
  const here = standOf(spec, stands[k]);
  if (here) {
    const what = here.sell ? `${Math.round(here.sell.share * 100)}% buy, ${$(here.sell.spend)} each · vendor ${$(here.sell.wage)} a day` : 'nothing sold: they stay longer';
    groups.push({ name: `Spot ${k + 1} · ${here.name}`, btns: [
      { text: here.name, sub: what, off: true, act: () => {} },
      { text: `Pull down the ${here.name.toLowerCase()}`, sub: here.sell ? 'its vendor is let go' : undefined, act: () => send(k, '') },
    ] });
    return groups;
  }
  const have = new Set(stands);
  groups.push({ name: `Spot ${k + 1} · empty`, btns: spec.stands.map((s) => ({
    text: `Put up a ${s.name.toLowerCase()}`,
    sub: (have.has(s.id) ? 'another: more served, no more drawn' : `+${s.draw} visitors a day, ${s.stay}h longer stays`) + (s.sell ? ` · vendor ${$(s.sell.wage)} a day` : ''),
    price: $(s.price), off: money < s.price, act: () => send(k, s.id),
  })) });
  return groups;
}
