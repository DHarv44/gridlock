// What's coming to the game, for the front end's Roadmap (front/screens/roadmap.ts), grouped by the
// part of the game it's in. Each item: a short title, one plain line (the list), a paragraph on what
// it is and what it adds (the panel), and its progress: the updates that have already shipped a piece
// of it (a changelog id, src/client/changelog.ts, and a line on what that piece was).
// Use In progress for a shipped part of the feature itself. A related place or tool alone can
// have progress links and still be Planned. Leave `progress`
// empty until something has gone out. No dates and no promises, nothing that's already finished
// (that's What's new), and nothing that gives a story away. Keep a summary to about 75 characters
// (two lines at most on a small screen; the front-labels check flags longer ones).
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
  // Getting around
  { id: 'cars-that-take-off', group: 'Getting around', title: 'Cars that take off', state: 'Planned',
    summary: 'Hit a ramp, a curb or a bridge hump fast and your car leaves the ground.',
    details: 'Cars, trucks and bikes can get airborne off ramps, loading docks, a curb taken at an angle or the hump of a bridge. In the air they hold their heading and spin, and a hard landing hurts the car as much as the drop deserves. Everyone sees you fly, with your shadow on the ground below, and the monster truck gets big launches of its own.',
    progress: [
      { change: 476, line: 'Snowmobiles can jump snowbanks. Cars still stay on the road.' },
    ] },
  { id: 'drive-through-fences', group: 'Getting around', title: 'Drive through fences', state: 'Planned',
    summary: 'Hit a fence at speed and knock it down instead of stopping dead.',
    details: 'Drive into a fence fast enough and that run comes down, panels and posts falling with debris flying. Your car loses some speed and takes a little damage, and you keep going.',
    progress: [] },
  { id: 'stable-your-horse', group: 'Getting around', title: 'Stable your horse', state: 'In progress',
    summary: 'Give the horse you whistle for a permanent stall at the ranch.',
    details: 'Bring your horse into the ranch barn and stable it at the tack room. It waits in its own stall, kept with your character, until you whistle for it. At night the ranch\'s own horses fill the empty stalls.',
    progress: [
      { change: 317, line: 'The ranch barn opened up, with stalls down the aisle, a tack room and a hay loft.' },
      { change: 424, line: 'Whistle for a horse in storage or choose one in the Cars app.' },
    ] },
  { id: 'gas-station-extras', group: 'Getting around', title: 'Gas station extras', state: 'Planned',
    summary: 'A kiosk counter, a fuel gauge on the dash, and pumps that go up in flames.',
    details: 'Walk into a gas station\'s kiosk and buy from the counter, keep an eye on your fuel gauge as you drive, and give the pumps a wide berth in a gunfight: hit them hard enough and they blow.',
    progress: [] },
  { id: 'fly-your-own-plane', group: 'Getting around', title: 'Fly your own plane', state: 'Planned',
    summary: 'Buy a small plane, keep it in a hangar at the airport and fly it.',
    details: 'Small planes go on sale, kept in a hangar of your own at Bayhaven International. Take off from the runway, fly out over the city and bring it back down, or crash trying.',
    progress: [{ change: 280, line: 'Bayhaven International opened, with its runway and hangars.' }] },
  { id: 'street-races', group: 'Getting around', title: 'Street races', state: 'Planned',
    summary: 'Races through the streets, with start points all over the city.',
    details: 'Start a race and invite the other players, and everyone who accepts is brought to the start line. Routes run through the city\'s own streets, from starts scattered all over town.',
    progress: [
      { change: 481, line: 'Saltmarsh has race entries, a starting grid and a finish order for circuit races.' },
    ] },
  { id: 'speedway', group: 'Getting around', title: 'Speedway tuning and classes', state: 'In progress',
    summary: 'Tune your car in the pits and enter races based on its rating.',
    details: 'A motorsport park in the new countryside: a banked oval with a pit road and grandstands, and road courses through the infield and around the outside. Start a race or join one, with lap times and computer drivers to fill out the field. Still to come: tune your car in the pit garages, and race classes, so the car you bring decides which races you can enter.',
    progress: [{ change: 478, line: 'Saltmarsh Motor Speedway opens out in the farmland: the banked oval, its road courses, pit road and grandstands, free to drive.' },
      { change: 481, line: 'Races at the race office: pick a course, laps and field, players enter within a minute, computer drivers fill the grid, lap timing, prize money and a best-laps board.' },
      { change: 517, line: 'Computer drivers pass cleanly, checking for cars alongside before they move over.' }] },
  // Seasons and holidays
  { id: 'nicky-claus', group: 'Seasons and holidays', title: 'Nicky Claus over the city', state: 'Planned',
    summary: 'Nicky Claus over the city in December.',
    details: 'Look up on a December night and you might catch Nicky Claus and his reindeer crossing the sky over Bayhaven, with the police giving chase. Help him on his way, or bring him down.',
    progress: [] },
  { id: 'fireworks', group: 'Seasons and holidays', title: 'Fireworks', state: 'Planned',
    summary: 'Fireworks over the city on New Year\'s Eve and the Fourth of July.',
    details: 'At midnight on New Year\'s Eve, and after dark on the Fourth of July, fireworks go up over Bayhaven, bursting and crackling across the sky for everyone to watch.',
    progress: [] },
  { id: 'igloos', group: 'Seasons and holidays', title: 'Igloos in the camps', state: 'Planned',
    summary: 'When the snow lies deep, igloos go up in the homeless camps.',
    details: 'Once there\'s enough snow on the ground, the people in the camps build igloos to shelter in, and they melt away again with the thaw.',
    progress: [
      { change: 331, line: 'People living under the L sleep in shelters at their camps.' },
    ] },
  { id: 'snowmen', group: 'Seasons and holidays', title: 'Snowmen in parks', state: 'In progress',
    summary: 'Bring the snowmen from front yards to city parks.',
    details: 'Once there\'s enough snow on the ground, snowmen appear in front yards and parks around town, and melt away when the thaw comes.',
    progress: [
      { change: 486, line: 'Front yards get snowmen while snow lies on the ground.' },
    ] },
  { id: 'snowballs', group: 'Seasons and holidays', title: 'Snowballs', state: 'Planned',
    summary: 'Scoop up snow, pack a snowball and throw it.',
    details: 'Where snow is lying you can make a snowball and throw it at a friend, a passerby or a passing car. Expect some to throw one back.',
    progress: [] },
  { id: 'deep-winter-snow', group: 'Seasons and holidays', title: 'Deep-winter snow', state: 'In progress',
    summary: 'Snow that stays on the ground through the deep winter.',
    details: 'In the coldest weeks of the year the snow doesn\'t melt away between storms. It builds up and stays, so the city stays white until the thaw.',
    progress: [
      { change: 433, line: 'Snow builds up on roads and drifts against walls and parked cars.' },
    ] },
  { id: 'horse-drawn-sleighs', group: 'Seasons and holidays', title: 'Horse-drawn sleighs', state: 'Planned',
    summary: 'Sleighs pulled by horses, for a ride across the snow.',
    details: 'Hitch a horse to a sleigh and glide across the snow, with room for friends on the bench behind you.',
    progress: [] },
  // The city
  { id: 'bigger-bayhaven', group: 'The city', title: 'A bigger Bayhaven', state: 'In progress',
    summary: 'Add a village, tractors and a sheriff to the rural east.',
    details: 'The map grows east past the suburbs into open country: fields with hedgerows and fences, farmhouses, barns and silos, country roads and dirt tracks, and a small village. Out there you\'ll meet pickups and tractors on the road, fewer people, and a sheriff instead of city patrols. Trailer parks and a junkyard sit out there too.',
    progress: [
      { change: 414, line: 'The island runs on east, with new suburbs and Wolf Creek park, ready for the country beyond.' },
      { change: 436, line: 'Out east: country houses, two trailer parks, farms along paved country roads, and a junkyard.' },
      { change: 475, line: 'You can walk into farmhouses, barns and machine sheds.' },
      { change: 557, line: 'Fields of corn, wheat and sunflowers grow through the seasons.' },
    ] },
  { id: 'staying-dry', group: 'The city', title: 'Staying dry', state: 'Planned',
    summary: 'Rain that stops under the L, bridges, awnings and other cover.',
    details: 'Stand under the elevated tracks, a bus shelter or an awning and the rain stops around you, landing on top of the cover instead of falling through it.',
    progress: [
      { change: 535, line: 'Busy feeder stops have Bayhaven Transit shelters.' },
    ] },
  { id: 'lightning-bolts', group: 'The city', title: 'Lightning bolts', state: 'Planned',
    summary: 'Bolts that fork down out of a storm and strike the city.',
    details: 'In a thunderstorm, forked bolts come down out of the clouds and hit rooftops, poles, trees and now and then something unlucky in the street, lighting up the block before the thunder rolls in.',
    progress: [
      { change: 27, line: 'Storms already light up the city with flashes.' },
    ] },
  { id: 'something-at-the-salvage-yard', group: 'The city', title: 'Something at the salvage yard', state: 'Planned',
    summary: 'Something at the salvage yard.',
    details: 'Something at the salvage yard.',
    progress: [
      { change: 436, line: 'The salvage yard opened out in the country.' },
    ] },
  { id: 'corn-fields', group: 'The city', title: 'Corn fields', state: 'In progress',
    summary: 'Leave rows of cut stalks in the fields after harvest.',
    details: 'The farms grow corn, standing tall in rows through the summer, gold by the fall, and cut down to stubble after the harvest.',
    progress: [
      { change: 557, line: 'Corn sprouts in spring, grows tall in summer and turns gold in fall.' },
    ] },
  { id: 'something-in-the-corn', group: 'The city', title: 'Something in the corn', state: 'Planned',
    summary: 'Something in the corn.',
    details: 'Something in the corn.',
    progress: [
      { change: 557, line: 'Rows of corn now grow on farms east of town.' },
    ] },
  { id: 'traffic-lights-haze', group: 'The city', title: 'Traffic lights in the night haze', state: 'In progress',
    summary: 'Keep signal colors visible beyond the poles on hazy nights.',
    details: 'After dark, the traffic lights far down a long street show as colored points glowing through the haze, changing with the lights, so the city\'s grid reads all the way to the horizon.',
    progress: [
      { change: 494, line: 'Signal colors carry farther in first person and chase view.' },
    ] },
  { id: 'arcade-cabinets', group: 'The city', title: 'Arcade cabinets, upgraded', state: 'Planned',
    summary: 'More tracks and cars in the arcade racer, and a better paper route.',
    details: 'The off-road racer cabinet gets more of its tracks, a pick of vehicles and proper sound. The paper route gets arcing papers, a real jump and the week ending on Sunday with a results card.',
    progress: [
      { change: 244, line: 'Mudline opened with four dirt tracks.' },
      { change: 255, line: 'Paper Route joined the arcade with deliveries on both sides of the street.' },
    ] },
  { id: 'moon-and-planets', group: 'The city', title: 'The Moon and planets', state: 'Planned',
    summary: 'The Moon in its phases, the bright planets, and the Milky Way in Redrock.',
    details: 'The Moon rises and sets with its real phases, and lights the night a little when it\'s up. The bright planets join the stars, and out in Redrock\'s dark sky the Milky Way shows.',
    progress: [
      { change: 369, line: 'Stars fade with daylight, clouds and haze.' },
    ] },
  { id: 'telescopes', group: 'The city', title: 'Telescopes', state: 'Planned',
    summary: 'Buy a telescope and look out over the city, or up at the night sky.',
    details: 'Set one up in your yard, on a roof or in a park and look at the Moon\'s craters, the planets and the brighter stars, seeing more with a bigger telescope and a darker sky. Point it down a street instead and it\'s a spyglass for windows and rooftops, but neighbors who catch you at it may call the police. Keep it at your place, or sell it on.',
    progress: [] },
  // Crime and the law
  { id: 'state-prison', group: 'Crime and the law', title: 'State prison breakouts', state: 'In progress',
    summary: 'Find a way out of Coldwater State Prison without posting bail.',
    details: 'A state prison joins the county jail as somewhere to serve a long sentence. Get out on bail, or find a way to break out instead.',
    progress: [
      { change: 408, line: 'Bail: post your own from your cell, or have a friend or a bondsman bail you out.' },
      { change: 458, line: 'Coldwater State Prison: long sentences are served behind its double fence and towers.' },
      { change: 482, line: 'Coldwater has its own map marker.' },
    ] },
  { id: 'court-dates', group: 'Crime and the law', title: 'Court dates, fines and parole', state: 'Planned',
    summary: 'A court date or a fine after a bust, and parole for good behavior.',
    details: 'For Jail Time characters, a bust books a court date at the courthouse: pay bail and walk free until then, plead guilty for a lighter sentence, or take your chances at trial. Skip it and a warrant follows you around. Every other bust ends in a fine you have to pay, at the clerk\'s window if you\'re short. Good behavior inside can earn early release, with check-ins at the parole officer\'s.',
    progress: [
      { change: 302, line: 'The courthouse opened on the square, with a courtroom and holding cells.' },
      { change: 304, line: 'Judges, clerks, bailiffs and parole officers work at the courthouse.' },
      { change: 408, line: 'You or a friend can post bail after sentencing.' },
    ] },
  { id: 'casino-heist', group: 'Crime and the law', title: 'A casino heist', state: 'Planned',
    summary: 'Take the casino\'s cashier cage and vault, the way you can take the bank.',
    details: 'The casino keeps its money in the cashier cage and a vault behind it. Plan your way in past security with your crew, get the cash out, and get away.',
    progress: [] },
  { id: 'camp-sweeps', group: 'Crime and the law', title: 'Police sweeps of the camps', state: 'Planned',
    summary: 'Now and then the police clear a homeless camp, and it slowly comes back.',
    details: 'From time to time the police move in on a camp: the people there scatter and their shelters come down. Over the following days the camp grows back.',
    progress: [
      { change: 331, line: 'Residents have camps under the L to come back to at night.' },
    ] },
  { id: 'street-workers', group: 'Crime and the law', title: 'Street workers', state: 'Planned',
    summary: 'Sex workers on night corners and motel strips in the rough parts of town.',
    details: 'After dark, street workers keep to known corners in the rough districts, some working for a pimp tied to the local gang. Anything that happens stays off-screen. Watch out for vice stings, and for the pimps.',
    progress: [] },
  { id: 'locked-cars', group: 'Crime and the law', title: 'Locked cars', state: 'Planned',
    summary: 'Locked cars, and the lock picking and hot-wiring to get one going.',
    details: 'Parked and driven cars can be locked, and the pricier the car, the likelier it is. Learn to pick locks and to hot-wire as skills of your own, or buy a lock pick gun to help.',
    progress: [] },
  // Work and money
  { id: 'ranching', group: 'Work and money', title: 'Ranching', state: 'In progress',
    summary: 'Raise livestock on your ranch and take the animals to auction.',
    details: 'Raise livestock on a ranch of your own. Sell your animals at the livestock auction, or to the meat-packing plant.',
    progress: [
      { change: 256, line: 'Horse ranches opened with horses for sale at the barn door.' },
      { change: 277, line: 'Buy a ranch, pay the hands and collect a share of horse sales.' },
      { change: 475, line: 'The sale barn and packing plant are in place for future livestock sales.' },
    ] },
  { id: 'weed-grow', group: 'Work and money', title: 'Weed grow', state: 'In progress',
    summary: 'Set up a grow, tend the plants and sell the harvest as a business.',
    details: 'Grow in a place of your own: plant, tend, harvest, dry and bag it, and mix strains of your own. Sell to regular customers who text you, hire people from town to help, and watch out for rivals who want to wreck it.',
    progress: [{ change: 220, line: 'Set things down in your own place, starting with a plant pot and a grow lamp.' }] },
  { id: 'fishing', group: 'Work and money', title: 'Fishing', state: 'Planned',
    summary: 'Fish from the shore, a pier or your own boat, and sell the catch.',
    details: 'Pick a rod, line and bait for the fish you\'re after, cast, and play the fish on the line until you can net it. Every catch has a species, a weight and a length for your log and your records. Buy a boat at the boatyard, from a dinghy up to a shrimp trawler, and fish for a living with pots, lines and nets, with friends as your crew. Sell at the fish market, and mind the fisheries warden.',
    progress: [
      { change: 251, line: 'Herring Quay opened: a fishing harbor with a fish market and a boatyard.' },
      { change: 274, line: 'Trawlers and lobster boats tie up at the quay.' },
      { change: 287, line: 'The fish market trades at dawn, with gulls over the harbor.' },
    ] },
  { id: 'farm', group: 'Work and money', title: 'A farm', state: 'Planned',
    summary: 'Buy or rent a farm out in the country and work the fields with machines.',
    details: 'Plow, sow, spray and harvest with tractors and the machines that hitch to them, from a seeder to a combine. Each field shows what you\'ve done to it, and crops grow through the seasons. Haul the harvest to the grain elevator or the feed store at prices that move, and hire hands to help.',
    progress: [
      { change: 557, line: 'Corn, wheat and sunflowers change with the seasons.' },
    ] },
  { id: 'swiftbox-warehouse', group: 'Work and money', title: 'The Swiftbox warehouse', state: 'Planned',
    summary: 'Run the Swiftbox warehouse floor: belts, sorters and a target each shift.',
    details: 'Lay belts and place machines across the depot floor to unload the trucks, sort the parcels and load the vans. Parcels really move along the belts, and a jam stops the line until someone clears it. Hit each shift\'s target to unlock faster gear, and anyone who walks in sees what you built.',
    progress: [
      { change: 116, line: 'Swiftbox trucks travel the city.' },
    ] },
  { id: 'ships', group: 'Work and money', title: 'Ships', state: 'Planned',
    summary: 'Cruise ships and cargo ships, with work aboard and voyages out to sea.',
    details: 'Container ships and a cruise liner come and go on a schedule. Load a cargo ship in port and crew it at sea, take a job aboard the cruise ship, or sail as a passenger. While you\'re at sea the ship is a small world of its own, and you\'re back in the city when it docks.',
    progress: [] },
  { id: 'airport-work', group: 'Work and money', title: 'Work at the airport', state: 'Planned',
    summary: 'Run baggage and fuel on the apron, and fly charter and cargo flights.',
    details: 'Drive baggage and fuel out to the airliners on the apron, or fly charters and cargo in a small plane. The airport gets its own people too: controllers in the tower, gate agents, screeners, ramp crews and mechanics on their shifts.',
    progress: [
      { change: 291, line: 'The terminal opened to walk through: check-in, security, the gates and a bar.' },
      { change: 305, line: 'Airliners land, park at the gates and take off on a timetable.' },
    ] },
  // You and your phone
  { id: 'market-stalls', group: 'You and your phone', title: 'Shop at the market', state: 'In progress',
    summary: 'Buy goods from the traders who set up on market days.',
    details: 'On market days the stalls fill with traders. Walk up to one and buy what they\'re selling, from food to odds and ends.',
    progress: [
      { change: 314, line: 'Traders set up stalls on market mornings and pack up in the afternoon.' },
    ] },
  { id: 'send-cash', group: 'You and your phone', title: 'Send cash', state: 'Planned',
    summary: 'O-Me, a phone app to send cash to other players and ask them for it.',
    details: 'Pay another player straight from your bank, or send them a request for money. A feed keeps your payments, each with a short note.',
    progress: [] },
  { id: 'swiftbox-to-your-door', group: 'You and your phone', title: 'Swiftbox to your door', state: 'Planned',
    summary: 'Order at shop counters too, and have the robot bring it to your door.',
    details: 'Order at a shop\'s counter as well as on the phone, and a Swifty brings it to your home\'s front door instead of to wherever you happen to be standing.',
    progress: [
      { change: 313, line: 'Order food and supplies on the Swiftbox app, brought to you by robot.' },
      { change: 349, line: 'Watch the robot bringing your order on the map and the radar.' },
    ] },
  { id: 'walk-styles', group: 'You and your phone', title: 'Walk styles', state: 'Planned',
    summary: 'Choose how your character walks, from brisk to a swagger to a waddle.',
    details: 'Pick a walk in the character builder and watch it as you choose: casual, brisk or relaxed, a swagger or a slow roll, a strut, a waddle, a bounce, or a limp. Walking and running both follow it, and everyone else sees it.',
    progress: [] },
  // The people of Bayhaven
  { id: 'talking-with-people', group: 'The people of Bayhaven', title: 'Talking with people', state: 'In progress',
    summary: 'Ask people about their lives and town, and keep a log of who you meet.',
    details: 'Pick a topic when you talk to someone: their work and family, what happened to them lately, what\'s around here, who lives nearby, any work going, and rumors. Everyone you\'ve talked to goes in a log you can read. Some talks turn into a deal, like a job at a business you own, and that person becomes a contact you can call. Other players nearby see the answers too.',
    progress: [
      { change: 327, line: 'Walk up and talk to anyone, with a card saying who they are.' },
      { change: 371, line: 'Talk to people with a weapon in your hand.' },
      { change: 385, line: 'See someone\'s info card without talking to them.' },
      { change: 390, line: 'People remember who saved them and can thank you when you meet again.' },
    ] },
  { id: 'residents-health', group: 'The people of Bayhaven', title: 'Residents\' health', state: 'Planned',
    summary: 'Residents with conditions of their own, from a bad back to depression.',
    details: 'Some people in town live with conditions of the body or the mind, or with an addiction, and it shows only where you\'d notice: a limp, an eye patch, a change in how they talk or where they go. You learn about it by talking to them, in plain and respectful words.',
    progress: [] },
  { id: 'commuters', group: 'The people of Bayhaven', title: 'Commuters from out of town', state: 'Planned',
    summary: 'People from towns beyond the map come in to fill the city\'s open jobs.',
    details: 'When the city can\'t fill its jobs, people from nearby towns drive in, or come by train or bus, for their shifts and head home after, so the roads into town get a real rush hour. Ask one and they tell you which town they\'re from. Some buy a home in the city and become locals.',
    progress: [] },
  { id: 'moving-in-and-out', group: 'The people of Bayhaven', title: 'People moving in and out', state: 'In progress',
    summary: 'People move to town for work and a home, and leave when times are hard.',
    details: 'Over the game days people move in when there are jobs and homes they can afford, and move away after a long time out of work, unpaid rent, or a rough patch for the city. Jobs can go unfilled, so a place runs short-staffed. People can tell you when they moved here.',
    progress: [
      { change: 307, line: 'When homes run short, families sell up slower and some move out of town.' },
      { change: 331, line: 'Evicted grown-ups move into the camps, and some find work and move out.' },
    ] },
  // Story
  { id: 'story-missions', group: 'Story', title: 'Story missions', state: 'In progress',
    summary: 'Start at a story marker, retry from checkpoints and replay by phone.',
    details: 'Story missions start at a marker with the giver\'s face on the map, never on a timer. They play out with cutscenes and checkpoints, so a slip sends you back a step instead of to the start. Bring friends along as a party: everyone shares the objectives and everyone gets paid. Replay a finished mission from your phone.',
    progress: [
      { change: 76, line: 'Crew members can join a story mission by phone and share the payout.' },
      { change: 118, line: 'Ground markers show where to go and what to do during a job.' },
    ] },
  { id: 'garages-and-back-yards', group: 'Story', title: 'Garages and back yards', state: 'Planned',
    summary: 'Attached garages, back yard fences and gates, and cul-de-sacs.',
    details: 'Some suburban houses get an attached garage you can walk or drive into. Back yards get fences and gates you can hop, houses get back doors, and some streets end in a cul-de-sac.',
    progress: [
      { change: 185, line: 'Suburban homes have driveways, hedges and back yard pools.' },
    ] },
  { id: 'new-gangs', group: 'Story', title: 'New gangs', state: 'Planned',
    summary: 'New gangs take over the city\'s turf.',
    details: 'A new set of gangs moves in on Bayhaven\'s neighborhoods, each with its own turf, look and way of doing business, and its own enemies.',
    progress: [] },
  { id: 'swiftbox-secrets', group: 'Story', title: 'Swiftbox secrets', state: 'In progress',
    summary: 'There\'s more going on at Swiftbox than parcels.',
    details: 'Keep your eyes open around the delivery company and its robots. Not everything there is what it seems, and a few surprises are waiting for whoever looks closely.',
    progress: [
      { change: 378, line: 'A certain Swifty remembers if you helped it up.' },
    ] },
  // Game modes
  { id: 'dallas-1930', group: 'Game modes', title: 'Dallas, 1930', state: 'Planned',
    summary: 'A new world: Depression-era Dallas, with period cars and its own story.',
    details: 'Play in 1930s Dallas: West Dallas, the Trinity River and downtown, hand-made street by street with roads at every angle, period cars and the city police on your tail. It comes with a story of its own.',
    progress: [] },
  { id: 'build-a-city', group: 'Game modes', title: 'Build a city', state: 'Planned',
    summary: 'Lay out a city of your own, joined to other players\' by a shared highway.',
    details: 'A mode where you plan a city from above, with zoning, roads, utilities and a budget, then walk its streets as your character. People move in, and it plays as a full city, with traffic, police, gangs, shops and jobs. Your neighbors\' cities sit beside yours, and cities kept online link up along one long shared highway with stops along the way. Your city keeps running while you\'re away, but never goes downhill while you\'re gone.',
    progress: [] },
  { id: 'life', group: 'Game modes', title: 'Life', state: 'Planned',
    summary: 'A server mode made for role-playing an everyday life in the city.',
    details: 'A whole server runs as a slower, lasting city where players take the jobs: police, paramedics, mechanics, drivers, shop owners and the criminal side. Get hurt and you go down and wait for a medic. Licenses, fines, a court and an economy run by players fill in the rest, and the host sets the server\'s rules.',
    progress: [] },
  { id: '3v3-hockey', group: 'Game modes', title: '3v3 hockey', state: 'Planned',
    summary: 'Play three-on-three ice hockey at a Bayhaven rink.',
    details: 'Take the ice with two teammates. Pass the puck, shoot on goal and defend your net against the other team of three.',
    progress: [
      { change: 473, line: 'Rent or buy skates and take the ice at a park rink in winter.' },
    ] },
];

/** The groups, in the order they first appear. */
export const ROADMAP_GROUPS: string[] = [...new Set(ROADMAP.map((it) => it.group))];
