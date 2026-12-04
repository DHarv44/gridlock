// The zoo office's staff (hud/zooOffice.ts; docs/ZOO.md slice 3): who's on for each job, what they
// cost a day, and whether the keepers are enough for the animals (shared/zoo/staff.ts). Take one on
// or let one go; the server (game/zoo/zooBook.ts) checks it. The wages come out of the till at
// midnight (what it can't cover, out of the owner's own money), so a short till is flagged here.
import type { ZooSpec } from '../../shared/packs/zooTypes';
import { careFor, wageBill, type ZooStaff } from '../../shared/zoo/staff';
import type { ZooPen } from '../../shared/zoo/wellbeing';
import type { TGroup } from './cardTable';
import { money as $ } from './tableFelt';

export type StaffSend = (job: string, n: 1 | -1) => void;

/** The staff's groups for the owner's side of the office. */
export function staffGroups(spec: ZooSpec, staff: ZooStaff, pens: ZooPen[], till: number, send: StaffSend): TGroup[] {
  const animals = pens.reduce((n, p) => n + p.count, 0), sick = pens.reduce((n, p) => n + p.sick, 0);
  const cares = careFor(spec, staff), bill = wageBill(spec, staff);
  const head = `Staff · wages ${$(bill)} a day` + (till < bill ? ' · the till is short: the rest comes from you' : '');
  return [{
    name: head,
    btns: spec.staff.flatMap((j) => {
      const on = staff[j.id] ?? 0;
      const what = j.does === 'care' ? `care for ${cares} of ${animals} animals` : j.does === 'cure' ? (sick ? `${sick} sick` : 'nobody sick') : 'watch the grounds';
      return [
        { text: `Take on a ${j.name.toLowerCase()}`, sub: `${on} on · ${what}`, price: `${$(j.wage)} a day`, off: on >= j.most, act: () => send(j.id, 1) },
        { text: `Let a ${j.name.toLowerCase()} go`, off: on <= 0, act: () => send(j.id, -1) },
      ];
    }),
  }];
}
