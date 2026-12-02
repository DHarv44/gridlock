// What changed, newest first: the lobby shows players the entries they haven't seen yet after an
// update reloads the game (lobby/whatsNew.ts). Every push that changes the game adds one entry at
// the top, with the next id: a short title and a few plain lines a player would care about.
export interface ChangeEntry { id: number; date: string; title: string; items: string[] }

export const CHANGELOG: ChangeEntry[] = [
  { id: 2, date: '2026-12-02', title: 'Health bars and a bloody screen', items: [
    'Hurt players now show a health bar over their head, like everyone else does.',
    'Below 30% health the edges of your screen go blood red and pulse, stronger the closer you are to dying.',
  ] },
  { id: 1, date: '2026-12-02', title: 'Car damage and repairs', items: [
    'Cars now track their parts: engine, radiator, brakes, steering and each tyre. Hits damage the side they land on, and bullets can blow a tyre.',
    'Damage shows in how it drives: bent steering pulls, a flat front tugs its way, worn brakes stop late, both rear tyres gone and you\'re on the rims.',
    'A smashed radiator leaks: drive on it and the engine overheats, steams and loses power until it seizes.',
    'Mechanics (Auto Repair, the R on the map): pull onto the pad and choose what to fix, or fix everything.',
    'Paint shops are now Paint & Body: new paint and the dents knocked out. Engines and parts are the mechanic\'s job.',
    'Duct tape patches a car up to 40%, a toolkit to 75%. Neither fixes tyres or bodywork.',
  ] },
];
