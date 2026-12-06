// What's coming to the game, for the front end's Roadmap (front/screens/roadmap.ts): what's being
// worked on now, then what's planned. A short title and one plain line each, the way a player would
// put it. No dates and no promises, nothing that's already in the game (that's What's new), and
// nothing that gives a story away.
export type RoadmapState = 'In progress' | 'Planned';
export interface RoadmapItem { title: string; line: string }
export interface RoadmapGroup { state: RoadmapState; items: RoadmapItem[] }

export const ROADMAP: RoadmapGroup[] = [
  { state: 'In progress', items: [
    { title: 'Shooting from a car', line: 'Lean out of a car window to shoot while someone else drives.' },
    { title: 'Gurneys', line: 'Paramedics lift the hurt onto a gurney and wheel them into the ambulance.' },
    { title: 'Snow plows', line: 'A city utilities depot whose plows go out to clear the streets after a snowfall.' },
    { title: 'Slippery roads', line: 'Roads that turn slick in the snow, so cars slide and take longer to stop.' },
    { title: 'Tire tracks', line: 'Cars leave tracks behind them in fresh snow.' },
    { title: 'Riding bareback', line: 'Ride a horse with no saddle on it.' },
    { title: 'A tuning garage', line: 'Fit your car out: tires (chains and studs too), engine, suspension, lift kits, nitrous, decals, armor, and metallic or matte paint.' },
    { title: 'Snowmobiles', line: 'Snowmobiles to ride across the snow.' },
    { title: 'Hedges', line: 'Hedges you can push through on foot, and crash through in a car.' },
  ] },
  { state: 'Planned', items: [
    { title: 'Build a city', line: 'A mode for laying out a city of your own, with players\' cities online joined by a shared highway.' },
    { title: 'Life', line: 'A server mode made for role-playing an everyday life in the city.' },
    { title: 'Weed grow', line: 'Set up a grow, tend the plants and sell the harvest as a business.' },
    { title: 'Fishing', line: 'A fishing game, and fishing boats to take out on the water.' },
    { title: 'A farm', line: 'A farm out in the countryside to run.' },
    { title: 'The Swiftbox warehouse', line: 'Run the floor of the Swiftbox warehouse.' },
    { title: 'Ships', line: 'Cruise ships and cargo ships you can work on.' },
    { title: 'Telescopes', line: 'Buy a telescope and look out over the city.' },
    { title: 'Street races', line: 'Races through the streets, across the city.' },
    { title: 'Locked cars', line: 'Cars that are locked, and the lock picking and hot-wiring to get one going.' },
    { title: 'Send cash', line: 'A phone app to send cash to someone.' },
    { title: 'Residents\' health', line: 'Residents with health conditions of their own.' },
    { title: 'Staying dry', line: 'Rain that stops under bridges and overhangs.' },
  ] },
];
