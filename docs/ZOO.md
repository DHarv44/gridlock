# Own the zoo

PLAN.md "Own the zoo". Bayhaven Zoo (`places.ts` SERVICES `zoo`, laid out by `world/grounds.ts`) can be
bought, and its owner runs it as a light zoo-management game from the office in the keepers' yard.
It's in the genre of the zoo tycoon games, but the design, names, art and numbers are our own.

Status (2026-12-06): all four slices are built and shipped (1 and 2a/2b through #242, 3a-3d from #250,
4a and 4b after). Nothing here is open or assigned; known zoo bugs are in docs/PLAN.md.

## Pieces

- **Nouns in the pack.** `ServiceSpec.zoo` (`ZooSpec`) holds:
  - the price to buy, the ticket price and the opening hours;
  - the species catalog: the price, feed cost and draw of each, and its wants (ground, pool,
    shelter, glass front, room each, a herd size);
  - the staff roles and their wages;
  - the stands.

  Another universe could make the same verbs a wildlife park or a circus menagerie.
- **Verbs in the engine.**
  - `shared/zoo/` holds the rules that the server runs and the office previews: attendance, a
    pen's wellbeing, and its appeal.
  - `server/game/zoo/` holds the zoo's book: owner, ticket, till, the day's accounts, the pens'
    stock, and later staff and stands. It is saved in RoomSave.
- **The office.** A spot in front of the keepers' hut (`Grounds.office`). E there opens the bar
  games' box (`hud/tableRoom.ts`):
  - On the left, a plan of the grounds is drawn on a canvas: the pens in their ground colors
    with their animals and how they're doing, the paths, the gate and the hut, and visitors
    walking the promenade (as many as are in).
  - On the right are the controls, which change with the slice. Anyone can look; only the owner
    can change anything.
- **Money.** Takings come in by the hour while the gates are open and the owner is in town (as a
  business's income does). Feed and wages come out of them. They wait in the zoo's till until the
  owner collects them at the office. A full till is worth robbing (slice 3).

## Slices

1. **Buy it; the office; takings.** The zoo is for sale at the office. Its owner sets the ticket
   price, sees the plan and the accounts (visitors, takings, feed, today and yesterday), and collects
   the till. Attendance follows the animals' draw, the time of day and the ticket price against the
   pack's fair price. Feed is paid daily for each animal.
2. **Animals and habitats.** Each pen's habitat:
   - the ground (one of the pack's grounds);
   - a pool, a shelter, and a glass or railing front.

   The owner buys animals into a pen or sells them out, from the species the pack has. Each wants
   its habitat, its room and its herd size; a pen that suits them keeps them well, and a well
   animal is a draw. The real zoo follows: each pen's animals, sign, ground and front change for
   every player.
   - **2a (done, changelog #242).**
     - `shared/zoo/wellbeing.ts` rates each pen from its species' wants.
     - `server/game/zoo/zooPens.ts` buys, sells and builds works.
     - `zooStock.ts` keeps an owned zoo's animals in the world to the book. An owned zoo's dead
       animals aren't replaced.
     - The office picks a pen on the plan and runs it (`hud/zooPenPanel.ts`).
     - Test: `scripts/zoo-pens.ts`.
   - **2b (done).** The world draws the book, for every player, from the zoo view each client
     already gets (`client/game/zooState.ts` onZooView):
     - `render/zooPens.ts` redraws a zoo's pens when their looks change: each pen's viewing front
       (railing or glass), its sign ("Coming soon" while empty), its shelter, and its dressing,
       kept clear of a new pool or shelter. A shelter goes where the city put one, else across the
       back (in front of a pool).
     - `render/zooPenFloor.ts` lays the pen's floor (its ground's color, the pool where it has
       one) on a sheet just over the city's ground paint.
     - `render/zooView.ts` draws only the fixed pieces now.
     - What a pen's front collides as stays the city's: a glazed front looks like glass but still
       stops you at the railing's height.
3. **Staff and wellbeing.** Keepers feed and clean, so without enough of them, wellbeing falls.
   A vet keeps sickness down. Guards stop escapes and robbers. Wages come out of the takings at
   midnight, and staff quit if they aren't paid. An unhappy animal paces, falls sick, and may get
   out into the city. The till can be held up.
   - **3a (done, changelog #250).**
     - Staff are nouns: the pack's `ZooSpec.staff` jobs, each with a verb (`does`: care, cure or
       guard), a wage, `per`, and the `start` and `most` head counts.
     - `shared/zoo/staff.ts` holds the rules. Keepers' care covers the whole zoo; short of keepers,
       every pen's wellbeing falls. Sick animals count against their pen's wellbeing too.
     - `server/game/zoo/zooNight.ts` runs midnight, after the feed:
       - The wages come out of the till, then the owner's own money. If that can't cover them,
         staff walk out, the dearest first.
       - Vets treat up to `per` sick animals each. Untreated, a sick one may die.
       - Healthy animals fall sick more often the worse they fare.
     - The office has a Staff group (`hud/zooStaffPanel.ts`).
     - Test: `scripts/zoo-staff.ts`.
   - **3b (done): escapes** (`server/game/zoo/zooEscape.ts`).
     - Each hour, an owned pen whose animals fare below `RESTLESS` may lose one
       (`shared/zoo/staff.ts` escapeChance). Each guard on duty makes it less likely.
     - It must be a live animal in the world, with nobody within 40 m of the pen or the gate.
     - It turns up outside the gate, loose (`systems/graze.ts` turnLoose: nothing pens it back), and
       comes off the book. It's a stray after that, gone once nobody's about.
     - The office warns of restless pens. The owner and the town hear when one gets out.
     - Test: `scripts/zoo-escape.ts`.
   - **3c (done): the till held up** (`server/game/zoo/zooTill.ts`).
     - The ticket seller (the `sell` job) works the office window on their shift. Off shift
       there's nobody at the window, and the till's locked away.
     - Cover them with a gun, as at a shop counter (`systems/robbery.ts` covering), and the till
       comes out a little at a time. Some go for a gun instead (`office.fightBack`).
     - The alarm puts the robber on the police's books, and the guards on duty at the gate come
       for them.
     - The owner gets a text saying what was taken.
     - Test: `scripts/zoo-till.ts`.
   - **3d (done): the staff are census residents** (`server/game/zoo/zooCrew.ts`). A live world:
     - Each job names a pack profession (`ZooJob.profession`: zookeeper, vet, zoo_guard,
       ticket_seller), with its own dress, title and shifts.
     - Each head the book counts is a post on the city's roster (`serviceRoster.ts` addPost),
       held by a resident hired from those out of work, nearest first. They take up the trade,
       and their household's means follow it. Inspecting one shows "Name · Zookeeper".
     - They walk in for their shift and stand at their places: the seller at the window, the
       guards either side of the gate, the keepers and the vet about the yard. Off shift they go
       home, and the zoo is the quieter for it.
     - Letting one go (dropPost) leaves that resident out of work.
     - Escapes count the guards on shift; the alarm calls the guards at their places.
     - Wages are still paid by the zoo's book at midnight (`zooNight.ts`), not the firms'
       payroll: firms don't own service lots, so the zoo isn't a firm.
4. **Visitors and stands.**
   - Stands (food, drink, toilets, benches, a gift shop) go in slots along the promenade, appear in
     the world, and add to what each visitor spends and how long they stay.
   - Residents and tourists walk the zoo by day, as many as the book says are in.
   - **4a (done): stands.**
     - Nouns: `ZooSpec.stands`. Bayhaven has a food stand, a drinks kiosk, a gift shop and
       toilets. Each has its model, footprint, price, `draw` and `stay`. A stand with `sell` has a
       counter, with `share`, `spend`, `serves`, and its vendor's `profession` and `wage`. Benches
       aren't a stand: every viewing bay already has one.
     - Slots: `shared/world/groundsStalls.ts` puts them in the promenade's planted verges, their
       counters at the paving's edge. They keep clear of the viewing bays, the entrance and yard
       paths, the lamps and each other (Bayhaven has 10). The layout is pure arithmetic, so the
       server and the clients agree on it.
     - Rules (`shared/zoo/stands.ts`):
       - The first of each kind adds its `draw` to the visitors a day and its `stay` to the visit.
         A second of a kind draws no more, but it serves more.
       - Each hour, `share` of the visitors coming in buy at each kind of counter whose vendor is
         on, `spend` each, up to `serves` a counter. The money goes into the till.
       - The vendors' wages come out at midnight, before the staff's.
     - Vendors are census residents (`zooCrew.ts`, the post `zoo/stand/<slot>`, profession
       `stand_vendor`). They stand behind the counter on their shift. Pulling the stand down
       leaves them out of work.
     - The stands collide. A counter stand is a counter, its sides, and its back either side of a
       door, with room behind for the vendor. Toilets are solid. The boxes are the `'zoo'` layer of
       the world's placed boxes (`shared/world/placedBoxes.ts`). The server sets it from the book;
       clients set it from the zoo view.
     - The world draws them (`render/zooPens.ts`, models in `art/zoo_stands.py`). The office shows
       the slots on the plan, and picking one opens the Stands group (`hud/zooStandPanel.ts`).
     - Test: `scripts/zoo-stands.ts`.
   - **4b (done): visitors** (`server/game/zoo/zooVisitors.ts`, `zooTour.ts`).
     - While a player is within 200 m and the gates are open, people come in at the gate, one a
       second, up to as many as the book has in. The pack's `ZooSpec.visitors.most` (24 in
       Bayhaven) caps how many are drawn at once.
     - Residents whose day out (`game/outings.ts`) is at the zoo come first, as themselves. The
       rest are out-of-towners, dressed as the pack's `visitors.tourist` archetype.
     - They go round by way of the promenade, never across a pen. They spend a while at a pen's
       front looking in ("Looking at the lions"), or at a stand's counter.
     - A resident heads for the gate when their day out is over. Everyone does at closing, or when
       the book has fewer in. A resident goes back to the census at the gate, to go home as usual;
       an out-of-towner walks on into town.
     - With nobody near, nobody is drawn, and residents are left where the census has them.
     - Like a place's staff, visitors don't count against the street's share of people about
       (`RULES.pedCapPerPlayer`). Only the world's own limit stops them.
     - Test: `scripts/zoo-visitors.ts`.
