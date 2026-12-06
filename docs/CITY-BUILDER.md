# City builder mode

Moved verbatim out of docs/PLAN.md section O on 2026-12-06; PLAN.md keeps a short summary in its place.

> **Status (2026-12-06):** idea and partial design only; no code exists and nothing is scheduled.
> The product owner has to finish the design with whoever picks this up before any work starts.
> "The coordinator session" below means that design conversation, not an active worker.

- **City builder mode** (asked 2026-12-04; DESIGN WITH THE USER, NOT ASSIGNED). A SimCity-style
  game mode: a player builds their own city and attracts a population. In multiplayer, every
  player can start building their own city. It needs a fuller design first and is not to be
  assigned to a session. The design is being worked out with the user in the coordinator
  session. Don't start it until this entry has a full design and the user says go.
  Decided so far (user, 2026-12-04):
  - **Where.** A shared region map split into plots. Neighboring players' cities sit side by
    side, joined by highways, so trade, commuters and crime spill over.
  - **How.** A top-down planner view (zoning, roads, utilities, budget), then drop into the street
    as your character to live in your city.
  - **Live.** A built city is a full GRIDLOCK city: census people move in, with traffic, police,
    gangs, shops and jobs. You can drive and do crime in it like any other city.
  - **The mayor's game.** Everything is on the table: zoning and land value, budget and taxes,
    utilities and services (power, water, sewage, garbage, police, fire, hospitals, schools with
    coverage), and disasters and crime waves.
  - **Buildings.** Zones grow ordinary buildings by demand and land value (the lot generator).
    Certain buildings must be placed by hand: civic and service buildings, utilities and
    landmarks.
  - **Time.** The city keeps running while you're offline, caught up from the clock when you
    return, but you're never punished for being away or taking a break.
    While you're offline it can only hold or grow: no disasters, no bankruptcy, no decline.
  - **Neighbors.** Everything: trade and deals (selling power, water and garbage disposal,
    shared highways and transit), competing for residents and businesses, crime across borders
    (drive into a rival's city to wreck it, run gangs there, steal), and merging or annexing (join
    up, or buy out a bankrupt neighbor). The user asked for more on top. Proposed: a regional
    rail line, sister-city deals, border tolls, poaching businesses with tax breaks, joint projects
    both pay for (an airport, a stadium), sports rivalries, embargoes, disaster aid, smuggling
    routes, and police hot pursuit across borders.
  - **Start.** The player's choice: bare land (terrain, a highway link, starting cash or a loan),
    a small seeded town to grow, and easier or harder starts.
  - **Mode.** Its own room type: a "Region" game created from the games screen. The story and
    campaign stay in the normal cities.
  - **The mayor.** The user asked for elections, the mayor's office, corruption and unlocks by
    size, plus anything else.
    - Elections: residents vote, and a badly run city can vote its mayor out (another player or an
      NPC challenger takes over).
    - An office in city hall: the planner opens from the desk, or anywhere from the phone.
    - Corruption: kickbacks, rigged contracts and deals with gangs, with scandals and
      investigations.
    - SimCity-style milestones: a bigger population unlocks bigger buildings, rewards and
      landmarks.
    - Proposed on top: city ordinances that change street play (curfews, legal weed, gun laws,
      speed limits), appointing the police chief, the local paper's approval rating, ribbon
      cuttings and the key to the city, protests, strikes by city workers, recall petitions, a
      motorcade, and attempts on the mayor's life.
  - **Scale (left to the coordinator).** More plots than players: a
    3x3 region of 9 plots, each about half the size of today's city, with up to 6 players
    claiming one each. Unclaimed plots are NPC towns or open land to expand or annex into. Only
    plots with a player nearby run the full street sim; the rest tick in summary (census counts,
    budgets, growth), as off-screen residents already do (transit.ts). Confirm sizes with a perf
    check before building.
  Still to design with the user: the road and transit tools, zone types and densities, utilities
  as physical networks or coverage areas, the disaster list, the planner UI, and how much of
  today's city generator becomes the zone grower.
  - **Cities in the cloud, joined by a shared highway** (the user's idea, 2026-12-05; roadmap, not
    designed). Besides the shared region map, a player can build their own city and keep it in the
    cloud, and other players' cities link to it along one long shared highway (a named route,
    something like "Highway 99"). Leaving your city on the highway, the game hands over to the
    highway itself: open road with small things along the way (gas stations, diners, billboards,
    rest stops, scenery). Further on, an off-ramp leads into another player's city. To design with
    the user alongside the region map: how cities are stored and hosted in the cloud, the order and
    spacing of cities along the route, what lives on the highway stretch, and visiting a city whose
    owner is offline.
