// Bayhaven's glue factory (VERBS `knacker`, laid out by world/knacker.ts): the old Harlan Brothers
// rendering works out toward the industrial district but well away from the zoo (`apart`), brick, two stacks steaming, its loading bays
// onto a concrete yard, and a fenced pasture of horses waiting their turn. Ride a horse up to the
// weighbridge hut at the gate and they'll buy it, a better price for one that isn't yours. Worked by
// rendering hands and a foreman from town on its shifts (professions.ts).
import type { ServiceSpec } from '../../shared/packs/types';

export const GLUE_WORKS: ServiceSpec[] = [
  { id: 'glue_works', name: 'Harlan Bros. Rendering', verb: 'knacker', zones: ['park'], count: 1, sign: '#6b3a2a', signText: 'GLUE',
    late: true, near: 'industrial', apart: { verb: 'zoo', gap: 400 }, counterHours: 'extended',
    staff: [{ profession: 'gate_clerk', count: 1 }, { profession: 'renderer', count: 2 }, { profession: 'works_foreman', count: 1 }],
    knacker: { value: 0.14, stolen: 1.75, lines: [
      'He\'ll hold a lot of furniture together.',
      'Sign here. No, don\'t read it.',
      'Lovely animal. Shame, really.',
      'We pay by the pound. Don\'t ask what for.',
      'Nobody comes looking for them. Nobody ever does.',
      'Envelopes all over town will taste of him.',
      'He goes to a better place. A lot of better places.',
      'Out the back way, please. The others get upset.',
    ] },
    exhibits: [
      { animal: 'mustang', count: 3, ground: '#7a8a4a' },
      { animal: 'quarter_horse', count: 2, ground: '#76884a' },
    ] },
];
