// The zoo office's pens (hud/zooOffice.ts; docs/ZOO.md slice 2): pick one (on the plan, hud/zooPlan.ts,
// or from the row of chips) and see how its animals are and why (shared/zoo/wellbeing.ts). Buy more
// in or sell some back, give an empty pen a new kind, and do works on it: a new floor, a pool, a
// shelter, a glass front. The server (game/zoo/zooPens.ts) checks it all and takes the money.
import { VEHICLES } from '../../shared/packs';
import type { ZooSpec } from '../../shared/packs/zooTypes';
import { mostIn, RESALE_SHARE, speciesOf, wellbeing, type ZooPen } from '../../shared/zoo/wellbeing';
import type { TBtn, TGroup } from './cardTable';
import { money as $ } from './tableFelt';
import { planUi } from './zooPlan';

/** To the server: animals or works on pen `p`, (op 'staff', no pen) one more or fewer of job `s`, or
 *  (op 'stand') stand `s` up in slot `p` ('' pulls it down). */
export type PenSend = (op: 'animal' | 'habitat' | 'staff' | 'stand', p: number, s: string, n?: number) => void;

const nameOf = (id: string) => VEHICLES.find((v) => v.id === id)?.name ?? id;
const off = (text: string, sub?: string): TBtn => ({ text, ...(sub ? { sub } : {}), off: true, act: () => {} });

/** The pens' groups for the owner's side of the office. `care`: how well the keepers can look after
 *  the animals (shared/zoo/staff.ts). */
export function penGroups(spec: ZooSpec, pens: ZooPen[], care: number, money: number, send: PenSend): TGroup[] {
  if (planUi.sel < 0 || planUi.sel >= pens.length) planUi.sel = 0;
  const p = planUi.sel, pen = pens[p], sp = speciesOf(spec, pen.animal);
  const groups: TGroup[] = [{
    name: 'Pens', chips: true,
    btns: pens.map((x, k) => ({ text: x.count ? `${nameOf(x.animal)} ×${x.count}` : 'Empty', on: planUi.stand < 0 && k === p, act: () => { planUi.sel = k; planUi.stand = -1; } })),
  }];
  if (planUi.stand >= 0) return groups; // a stand's slot picked instead (hud/zooStandPanel.ts)
  // How they are, and what's wrong.
  const { notes } = wellbeing(spec, pen, care);
  if (pen.count > 0) {
    groups.push({ name: `${nameOf(pen.animal)}s · ${Math.round(pen.well * 100)}% well`, btns: notes.length ? notes.map((n) => off(n)) : [off('Thriving: nothing they want')] });
  }
  // The animals: more of the same, sell some back, or a new kind into an empty pen.
  if (pen.count > 0 && sp) {
    const most = mostIn(sp, pen.area);
    groups.push({ name: 'Animals', btns: [
      { text: `Buy another ${nameOf(pen.animal).toLowerCase()}`, price: $(sp.price), off: pen.count >= most || money < sp.price, sub: pen.count >= most ? `room for ${most}` : undefined, act: () => send('animal', p, pen.animal, 1) },
      { text: `Sell one`, price: `+${$(sp.price * RESALE_SHARE)}`, act: () => send('animal', p, pen.animal, -1) },
    ] });
  } else {
    groups.push({ name: 'Put animals in', chips: true, btns: spec.species.map((s) => {
      const need = s.wants.herd[0], cost = s.price * need, glass = s.wants.glass && !pen.glass;
      return { text: `${nameOf(s.animal)} ×${need}`, price: $(cost), sub: glass ? 'needs glass' : undefined, off: glass || money < cost || mostIn(s, pen.area) < need, act: () => send('animal', p, s.animal, need) };
    }) });
  }
  // Works.
  const b = spec.build, dangerous = pen.count > 0 && !!sp?.wants.glass;
  groups.push({ name: 'Works', btns: [
    pen.pool ? { text: 'Fill in the pool', act: () => send('habitat', p, 'pool') } : { text: 'Dig a pool', price: $(b.pool), off: money < b.pool, act: () => send('habitat', p, 'pool') },
    pen.shelter ? { text: 'Pull down the shelter', act: () => send('habitat', p, 'shelter') } : { text: 'Put up a shelter', price: $(b.shelter), off: money < b.shelter, act: () => send('habitat', p, 'shelter') },
    pen.glass ? { text: 'Back to a railing', off: dangerous, sub: dangerous ? 'not with these in' : undefined, act: () => send('habitat', p, 'glass') } : { text: 'Glaze the front', price: $(b.glass), off: money < b.glass, act: () => send('habitat', p, 'glass') },
  ] });
  groups.push({ name: `Floor · ${$(b.ground)} to change`, chips: true, btns: spec.grounds.map((g) => ({
    text: g.name, on: g.id === pen.ground, off: g.id !== pen.ground && money < b.ground, act: () => { if (g.id !== pen.ground) send('habitat', p, `ground:${g.id}`); },
  })) });
  return groups;
}
