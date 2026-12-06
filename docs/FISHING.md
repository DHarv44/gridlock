# Fishing boats and a fishing game

Moved verbatim out of docs/PLAN.md section O on 2026-12-06; PLAN.md keeps a short summary in its place.
The fishing district it builds on (Herring Quay) is done: see docs/PLAN-DONE.md.

> **Status (2026-12-06):** not started. None of the six slices exists: there is no fish pack, no
> `shared/world/waters.ts` and no angling code. It is in the backlog (docs/PLAN.md and
> docs/BACKLOG-LEFTOVERS.md), and nobody is working on it. The "Redrock" slice (6) no longer applies,
> since only Bayhaven is developed.

- **Fishing boats and a fishing game** (asked 2026-12-04; after the district). Fishing as a hobby and
  a trade, in the genre of the realistic angling sims (Call of the Wild: The Angler and the like) but
  our own design and look:
  - **Angling.** Rods, reels, line weights, hooks, lures and baits as items, each suited to some fish.
    Cast from the shore, a pier or a boat; the bite comes from what's there, the bait, the depth, the
    time of day and the weather. Playing the fish: line tension, drag, reeling against its runs, the
    line snapping if you overdo it, landing it with a net. Each catch has a species, a weight and a
    length, kept in your log with records and trophies.
  - **Where the fish are.** Species live in their own waters (river, ponds, harbor, the reef, deep
    sea), move with the time of day and season; a fish finder on a boat shows depth and shoals.
  - **Fishing boats.** From a dinghy and a bass boat to a sport-fishing boat and a trawler, bought at
    the boatyard (owned for good) and moored at your berth. Commercial fishing: nets, longlines and
    lobster pots worked from the bigger boats, the hold filling, back to sell at the fish market at
    the day's prices. Crews of players can work one boat together.
  - **Shrimp boats** (the user's ask, 2026-12-04). Shrimp trawlers you can buy and shrimp for a living:
    outrigger booms, nets dragged on the shrimp grounds, the catch sorted and iced in the hold, sold at
    the dock by the pound. A boat of its own in slice 4 and a trade of its own in slice 5.
  - **Selling.** Fish to the market, the cannery or a restaurant; licenses and size limits (a
    warden checks), with illegal catches sold on the side.
  Nouns (species, gear, boats, waters, prices) in the pack; the verbs (bites, the fight, the hold,
  selling) in the engine, so Redrock fishes a river with a cane pole.
  **Slices (planned 2026-12-04):**
  1. **Fish and their waters.** Pack FISH: species, the waters each lives in, its depth band, hours,
     seasons, weight range and length-for-weight, fight, price a kilo and legal minimum. Engine
     shared/world/waters.ts: what water a point is (river, pond, the harbor basin, inshore, deep sea
     by distance off the coast, a reef where the pack places one) and its depth. A catch is an item
     with its species, weight and length; the profile keeps a log with records. A headless script
     checks which fish bite where and when.
  2. **Angling.** Rods, reels, lines, hooks, lures and baits as items, sold at the Bait & Tackle and
     the chandlery. Cast from the shore, a pier or a boat: the float or lure lands where you aim and
     how hard you throw. The bite comes from the water, the bait, the depth, the hour and the
     weather. The fight shows on the rod's bend and the line, in-world (no web panel): the fish runs,
     you reel against it under the drag, and too much tension snaps the line. Land it with a net.
     Catches go in your bag and the log.
  3. **Selling and the rules.** The fish market, the cannery and the seafood shacks buy at the day's
     price, which drifts day to day. A fishing license from the harbormaster's office, with size
     and bag limits. A fisheries warden (a census profession on shifts) checks catches, and
     undersized or unlicensed fish are a crime. They sell on the side at a back door for less.
  4. **Boats of your own.** A dinghy, a bass boat and a sport-fishing boat, modeled through the Blender
     pipeline, alongside the trawler and lobster boat. They're bought at the boatyard, owned for good,
     and moored at a berth of yours. A fish finder in the wheelhouse shows depth and shoals.
  5. **Commercial fishing.** Lobster pots set with a buoy, left to soak and hauled; longlines; the
     trawler's net. The catch fills the hold (crates aboard), and you sell it at the market at the
     day's prices. A crew of players works one boat: the skipper at the wheel, the rest on deck gear.
  6. **Redrock.** Its river fished with a cane pole and worms: pack nouns only, proving the split.
