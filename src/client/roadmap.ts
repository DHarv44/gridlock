// What's coming to the game, for the front end's Roadmap (front/screens/roadmap.ts), grouped by the
// part of the game it's in. Each item: a short title, one plain line (the list), a paragraph on what
// it is and what it adds (the panel), and its progress: the updates that have already shipped a piece
// of it (a changelog id, src/client/changelog.ts, and a line on what that piece was). Leave `progress`
// empty until something has gone out. No dates and no promises, nothing that's already finished
// (that's What's new), and nothing that gives a story away.
export type RoadmapState = 'In progress' | 'Planned';
/** A piece of an item that has shipped: the update it came in, and what it was. */
export interface RoadmapProgress { change: number; line: string }
export interface RoadmapItem {
  /** Stable, for links and saves: kebab-case. */
  id: string;
  /** The part of the game it's in: the list's group heading (groups show in the order they first appear). */
  group: string;
  title: string;
  state: RoadmapState;
  /** One line, under the title in the list. */
  summary: string;
  /** What it is and what it adds, in the panel. */
  details: string;
  progress: RoadmapProgress[];
}

export const ROADMAP: RoadmapItem[] = [
  // Driving
  { id: 'shooting-from-a-car', group: 'Driving', title: 'Shooting from a car', state: 'In progress',
    summary: 'Lean out of a car window to shoot while someone else drives.',
    details: 'Passengers lean out of their windows to shoot, and the driver can put an arm out with a pistol, one hand still on the wheel. Everyone else sees who is leaning out, and where the shots come from.',
    progress: [{ change: 396, line: 'Shots leave from the tip of the gun\'s barrel, the groundwork for shooting out of a window.' }] },
  { id: 'tuning-garage', group: 'Driving', title: 'A tuning garage', state: 'In progress',
    summary: 'Fit your car out: tires, engine, suspension, nitrous, armor and paint.',
    details: 'A garage where you change how your car looks and drives: tires for the weather (chains and studs too), a stronger engine, stiffer suspension or a lift kit, nitrous, armor, decals, and metallic or matte paint. What you fit stays on the car.',
    progress: [] },
  { id: 'locked-cars', group: 'Driving', title: 'Locked cars', state: 'Planned',
    summary: 'Cars that are locked, and the lock picking and hot-wiring to get one going.',
    details: 'Not every parked car opens when you pull the handle. Pick the lock or break a window to get in, then hot-wire it to get it started, with the owner or a passerby maybe watching.',
    progress: [] },
  { id: 'street-races', group: 'Driving', title: 'Street races', state: 'Planned',
    summary: 'Races through the streets, across the city.',
    details: 'Races laid out through the city\'s streets, against other players and the city\'s own racers, in whatever you can get your hands on.',
    progress: [] },
  { id: 'speedway', group: 'Driving', title: 'A speedway', state: 'Planned',
    summary: 'A stock-car oval, with road courses for open-wheel and GT racing.',
    details: 'A racetrack with a stock-car oval and road courses winding around it, for open-wheel and GT cars as well as stock cars.',
    progress: [] },
  // Winter
  { id: 'snow-plows', group: 'Winter', title: 'Snow plows', state: 'In progress',
    summary: 'A city utilities depot whose plows go out to clear the streets after a snowfall.',
    details: 'After a snowfall, plows leave the city\'s utilities depot and work their way along the streets, pushing the snow to the curb and leaving the roads clear and easier to drive.',
    progress: [{ change: 399, line: 'Snow builds up on the streets and makes driving harder, for the plows to clear.' }] },
  { id: 'snowmobiles', group: 'Winter', title: 'Snowmobiles', state: 'In progress',
    summary: 'Snowmobiles to ride across the snow.',
    details: 'A rider and one passenger, astride. Fast and sure-footed on deep snow, slow and scraping on bare road. Sold in winter, and found parked out in the suburbs and the country when the snow is down.',
    progress: [] },
  { id: 'christmas-lights', group: 'Winter', title: 'Christmas lights', state: 'In progress',
    summary: 'Christmas lights in December, and a tree in the town square.',
    details: 'Through December, houses and streets put up their lights, and a big tree goes up in the town square.',
    progress: [] },
  { id: 'skating-rinks', group: 'Winter', title: 'Skating rinks', state: 'In progress',
    summary: 'An ice rink you can skate on, and a roller rink in the warmer months.',
    details: 'A rink in one of the parks, with ice in winter and roller skating the rest of the year. Rent skates or buy a pair to keep, and glide around with the city\'s skaters in the evenings.',
    progress: [] },
  // The city
  { id: 'bigger-bayhaven', group: 'The city', title: 'A bigger Bayhaven', state: 'In progress',
    summary: 'Countryside to the east, with farms, trailer parks and a junkyard.',
    details: 'The city spreads out east into open country: farms and fields, trailer parks, a junkyard and the back roads between them.',
    progress: [] },
  { id: 'hedges', group: 'The city', title: 'Hedges', state: 'In progress',
    summary: 'Hedges you can push through on foot, and crash through in a car.',
    details: 'Hedges around yards and parks that you can force your way through on foot, or plow straight through in a car, leaving a gap behind you.',
    progress: [] },
  { id: 'staying-dry', group: 'The city', title: 'Staying dry', state: 'Planned',
    summary: 'Rain that stops under bridges and overhangs.',
    details: 'Rain and snow that don\'t fall under bridges, overpasses and awnings, so there\'s somewhere to shelter.',
    progress: [] },
  { id: 'residents-health', group: 'The city', title: 'Residents\' health', state: 'Planned',
    summary: 'Residents with health conditions of their own.',
    details: 'The people of the city with health of their own: some get sick, some need their medicine, and it shows in how they go about their day.',
    progress: [] },
  { id: 'telescopes', group: 'The city', title: 'Telescopes', state: 'Planned',
    summary: 'Buy a telescope and look out over the city.',
    details: 'Buy a telescope for your place and look out over the city, or up at the night sky.',
    progress: [] },
  // Crime and the law
  { id: 'state-prison', group: 'Crime and the law', title: 'A state prison', state: 'In progress',
    summary: 'A state prison to serve long sentences in, and breakouts.',
    details: 'Longer sentences are served out at a state prison instead of the city jail, with a way out over the wall for anyone who plans it well.',
    progress: [{ change: 408, line: 'Bail: post your own from your cell, or have a friend or a bondsman bail you out.' }] },
  // Work and money
  { id: 'ranching', group: 'Work and money', title: 'Ranching', state: 'In progress',
    summary: 'Ranching, a livestock auction and a meat-packing plant.',
    details: 'Raise livestock on a ranch, sell them at the livestock auction, and see them on to the meat-packing plant.',
    progress: [] },
  { id: 'weed-grow', group: 'Work and money', title: 'Weed grow', state: 'Planned',
    summary: 'Set up a grow, tend the plants and sell the harvest as a business.',
    details: 'Set up a grow room, keep the plants watered and lit, and sell what you harvest as a business of your own.',
    progress: [] },
  { id: 'farm', group: 'Work and money', title: 'A farm', state: 'Planned',
    summary: 'A farm out in the countryside to run.',
    details: 'A farm out in the country to run: plant, tend and bring in the crops, and sell what you grow.',
    progress: [] },
  { id: 'swiftbox-warehouse', group: 'Work and money', title: 'The Swiftbox warehouse', state: 'Planned',
    summary: 'Run the floor of the Swiftbox warehouse.',
    details: 'Work the floor of the Swiftbox warehouse, picking and packing orders and keeping the robots moving.',
    progress: [] },
  { id: 'ships', group: 'Work and money', title: 'Ships', state: 'Planned',
    summary: 'Cruise ships and cargo ships you can work on.',
    details: 'Cruise ships and cargo ships coming in to the harbor, with jobs on board to sign on for.',
    progress: [] },
  { id: 'fishing', group: 'Work and money', title: 'Fishing', state: 'Planned',
    summary: 'A fishing game, and fishing boats to take out on the water.',
    details: 'Cast a line from the piers and the shore, or take a fishing boat out on the water, and sell your catch.',
    progress: [] },
  { id: 'send-cash', group: 'Work and money', title: 'Send cash', state: 'Planned',
    summary: 'A phone app to send cash to someone.',
    details: 'A phone app for sending cash to another player, wherever they are in the city.',
    progress: [] },
  // Game modes
  { id: 'build-a-city', group: 'Game modes', title: 'Build a city', state: 'Planned',
    summary: 'Lay out a city of your own, joined to other players\' by a shared highway.',
    details: 'Lay out a city of your own: its streets, districts and buildings. Online, players\' cities are joined by a shared highway you can drive from one to the next.',
    progress: [] },
  { id: 'life', group: 'Game modes', title: 'Life', state: 'Planned',
    summary: 'A server mode made for role-playing an everyday life in the city.',
    details: 'A kind of game made for role-playing an everyday life in the city: a job, a home, bills to pay, and the people around you.',
    progress: [] },
];

/** The groups, in the order they first appear. */
export const ROADMAP_GROUPS: string[] = [...new Set(ROADMAP.map((it) => it.group))];
