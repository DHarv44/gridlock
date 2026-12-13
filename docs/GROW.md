# Grow operation (the weed side hustle)

A grow-and-sell side hustle in the genre Schedule I made popular: buy the gear, plant, grow, harvest,
dry, bag, sell to regulars who text you, hire people, scale up, fight off rivals. We borrow the loop
and real-world grow gear; Bayhaven's names, look, people and places are its own (none of that game's
items, mixes, map or characters).

## Playtest build #593 · December 13, 2026

The original roadmap loop is playable in Bayhaven. The sections below this update preserve the
larger design. Some details are still proposals.

1. Press **P → Grow → Start an operation**. Use Sellow to rent or buy a walk-in interior.
   The founder places equipment from Bag. A corner store sells the hardware. The nightly market
   uses a rotating corner-store entrance from 6 PM until 6 AM. Find both pins in Supplies.
2. Stand within 3 m of your gear and open Workroom. Use Refresh after moving or waiting.
   Growth follows the running city clock, including when the owner is away. When the simulation
   stops, progress stops. The app shows light, moisture and the next available action.
3. Harvest, transfer to a rack, then use an empty trimming table in the same room. A mixing
   bench unlocks three fictional effects. Wired shortens the wait for a repeat order, Couch-lock
   trades a longer wait for a higher premium, and Chatty can introduce another customer. A custom
   batch name stays on the table. Inventory goods stack by grade, effect and package size.
4. Take a single bag for a sample. Customers marks doors and lists orders. Regulars text a
   deadline. Deliver on foot for ordinary game cash. Every third sale calls for three units.
5. Staff take eight-hour shifts. A resident can take a second shift around an existing job.
   Hiring covers the first day. Fund payroll before midnight or unpaid workers leave. Growers
   tend lit pots, trimmers move batches, runners fill unanswered orders and guards defend the room.
6. Invite a player in Contacts, enable sharing in Crew and have the player join through Grow.
   The founder must be online. The founder controls the seller’s cut and staff.
7. Rivals can undercut prices, intercept runner orders at the customer door, sabotage nearby
   crops, steal packed stock or report a rival. A guard or filter reduces exposure. Resolve an
   alert before the deadline or lose batches on equipment across the operation. Purchased gear stays.

The first version simulates staff work, delivery windows and police seizures through the room
clock and phone. Dedicated shop buildings, walking delivery and police scenes, extra equipment,
customer reaction animations, laundering and other products remain design proposals.
Run `node --import tsx scripts/weed-grow.ts` for the room regression.

## Decided with the user (2026-12-04)

1. **Weed first.** Other products come later as content.
2. **A player starts their own operation** and invites crew members into it.
3. **Staff are hired residents**: the census's people, with their own homes, shifts and families.
4. **Players can sabotage each other**: rob runners, raid grows, poach regulars, tip off the police.
5. **A side hustle, not the story.** Many players won't play the story, so nothing here is gated on
   a mission. Smoke (1.10) can be one way in; there are others.
6. **Very much like the genre's grow loop**: planting and growing by hand, with all the props
   (planters, soil, grow lights...) placed in your own space.
7. **A hardware store** for the legal gear, and **a black market** for the illegal stuff (Shopping).
8. **Mixers**: make your own strain by mixing things into your weed, with a GTA spin (Mixing).

## The loop

```
hardware store ─► pots, soil, lights      black market ─► seeds, rare mixers
     place them in a space you have
     plant ─► water ─► light ─► grow (stages) ─► harvest ─► dry ─► trim and bag
     mix: your bud + a mixer ─► a new strain with your name on it
     sell: a regular texts an order ─► meet them ─► hand it over ─► cash
     scale: more pots, better gear, a bigger space, hired growers and runners
```

Every step is something you do with your hands at first (a watering can, a pair of shears, the
bagging table), and later something you pay a resident to do.

## Growing

All numbers are RULES entries; these are starting values. A game day is 24 real minutes.

- **Stages**: seed → seedling → leafy → flowering → ready. Each shows on the plant (four models,
  scaled with growth inside a stage), so a room of plants reads at a glance.
- **Time**: about half a game day (12 real minutes) seed to ready under a good light. No light, no
  growth. A plant by a window grows by day only, at half speed.
- **Water**: each pot holds water that runs down as the plant grows. Dry, it stops growing and
  wilts; left dry long enough, it dies. A watering can (a hand tool, refilled at any tap or sink)
  tops a pot up.
- **Harvest**: shears on a ready plant: fresh buds (a stack in your grid). The pot keeps its soil if
  the soil has grows left in it; otherwise it's empty again.
- **Drying**: fresh buds hang on a drying rack for a few game hours. Fresh sells for little; dried
  sells at full price.
- **Bagging**: the trimming table turns dried buds into bags (one unit) or jars (several). Bags and
  jars are the product.
- **Yield**: buds per plant, from the pot, the soil, nutrients and how well it was lit.
- **Quality**: five grades: *Schwag, Mids, Good, Top Shelf, Fire*. It comes from the strain, the
  soil, the light, and care (how long it went dry, whether it got nutrients). Quality is fixed at
  harvest and printed on the bag.
- **Strains** (seed packets, Bayhaven's own): three to start, each a trade-off of grow time, yield
  and the quality it can reach (e.g. *Tidewater Haze*: slow, the best quality; *Gallows Gold*:
  quick, big yield, middling; *Brickfield Bush*: cheap, forgiving, low). More strains later.
- **Offline**: plants grow on the room's clock, whoever is on (rooms already persist ownership).
  Open question 2.

## The props

Bought at the **hardware store** (seeds at the black market: Shopping, below), carried in your grid
like anything else, then placed in your space (Placement, below). Bought gear is never lost, by a death, a bust or a raid (the
inventory rule): what police take is plants and product.

| Prop | Does | Grid / floor | Tier |
| --- | --- | --- | --- |
| Plastic pot | one plant; small yield; dries quickest | 1×1 tile | starter |
| Fabric pot | one plant; more yield; holds water longer | 1×1 | upgrade |
| Raised bed | three plants in a row; one watering for all three | 3×1 | upgrade |
| Potting soil (bag) | fills a pot for one grow | 2×2 in the grid | starter |
| Rich soil | +quality; two grows | 2×2 | upgrade |
| Living soil | +quality; three grows | 2×2 | top |
| Nutrients (bottle) | one dose a plant: +yield, +quality | 1×2 | upgrade |
| Watering can | tops up pots; refilled at a tap | hand tool | starter |
| Shears | harvest (and trimming, faster with them) | hand tool | starter |
| Clamp lamp | lights one pot | clips to a pot | starter |
| LED panel | lights a 2×2 of pots, hangs from the ceiling | 2×2 above | upgrade |
| High-power lamp | lights a 3×3; growth bonus; runs hot and uses power (an electric bill) | 3×3 above | top |
| Grow tent | a 2×2 or 3×3 enclosure: lamps inside it light better; plants inside it can't be seen from the door | 2×2 / 3×3 | upgrade |
| Extractor and carbon filter | cuts the smell of a room (Heat, below) | 1×1, on a wall or tent | upgrade |
| Drip irrigation | waters every pot it's run to from a tank you fill | tank 1×1 + a run | top |
| Drying rack | dries a stack of fresh buds | 1×2 | starter |
| Trimming table | turns dried buds into bags or jars; a scale on it | 2×1 | starter |
| Baggies, jars | packaging, consumed when bagging | 1×1 stacks | starter |
| Mixing bench | a blender and a bowl on a bench: bud + a mixer → a new strain (Mixing) | 2×1 | starter |
| Lockbox | a locked stash grid of its own (slower to break into than the property stash) | 1×1 | upgrade |
| Camera | texts you when someone who isn't crew walks in | wall | upgrade |

Every prop is a model built in Blender by script like the rest (`art/grow.py` → `grow.glb`, sizes
from the packs), with the plant's four stages as models of their own.

### Items (pack nouns)

Seed packets (per strain), soil bags, nutrients, baggies, jars, fresh buds, dried buds, bags and jars
of product (per quality). Fresh buds, dried buds and product are `contraband`: taken in a bust.

## Shopping

- **Hardware store** (a new place, `commercial` and `industrial`, walk-in, a counter): everything
  legal. Pots, beds, soil, nutrients, the watering can and shears, lamps and panels, tents, fans
  and filters, drip kits, the drying rack, trimming table and mixing bench, baggies and jars,
  lockboxes and cameras, plus the household mixers (motor oil, paint thinner...). Paying with cash
  is fine; buying a lot of lamps at once gets you noticed (a later heat hook).
- **Black market** (new): the illegal side. Seed packets for every strain (seeds are the illegal
  part), the rare mixers, lockpicks, a police scanner (raids and patrols near your spaces show on
  your map), guard dogs. It doesn't stand still: a handful of vans and a table or two in an empty
  lot, somewhere different each night. You get the address by text once you know someone (Smoke,
  a regular, a crew member who's been). Open from dusk; now and then the police sweep it, and
  everyone scatters.
- **Everyday shops** sell the everyday mixers: the corner store (energy drinks, mints, cough syrup,
  hot sauce), the diner (coffee), the gas station.

## Mixing (your own strains)

Put a bag of your weed and one mixer in the mixing bench: out comes a new strain, which you name. It
keeps the bud's quality and grade, and gains an effect from the mixer. Mix that strain again with
another mixer and it gains another, up to four. Some mixers react with an effect already there and
turn it into a different one, so the order you mix in matters, and players find recipes by trying.
The reaction table is pack content, written for Bayhaven.

**The GTA spin: the city acts it out.** An effect isn't just a price. The residents you sell to
act it out where you can see it, and a strain gets a reputation:

| Effect | Price | In the city |
| --- | --- | --- |
| Munchies | + | regulars head for food after a buy: diners and corner stores (yours, if you own one) take more |
| Chatty | + | a regular brings a friend: a new customer texts you |
| Wired | + | orders come more often |
| Couch-lock | + | they order less often, but bigger |
| Giggles | + | they laugh at everything, including the police |
| Road rage | − | they drive like maniacs: crashes, fights, a wanted resident |
| Paranoid | − | they're jumpy: sometimes they call the police on the meet |
| Glowing | ++ | it glows in the dark (the bay's water did it); police notice anyone glowing at night |
| Big Spender | ++ | they tip, and pay more next time |
| Sleepy | − | they nod off where they are: on a bench, at the wheel |

Mixers are Bayhaven's own products, with satire on the label:

| Mixer | Where | Adds |
| --- | --- | --- |
| Swiftbox Prime Fuel (energy drink, "Delivering Energy") | corner store | Wired |
| Ice Breaker mints | corner store | Chatty |
| Night-Nite cough syrup | corner store | Sleepy |
| Los Reyes Fuego hot sauce | corner store | Road rage |
| Diner coffee | diner | Paranoid |
| Motor oil | hardware store | Couch-lock |
| Craft glitter | hardware store | Giggles |
| Bay water (a jar from the harbor) | the docks, free | Glowing |
| Heritage Society "Freedom Seasoning" | black market | Big Spender |
| Pharmacy-grade anything | black market | rare reactions |

(A starting set; names and the reaction table get a writing pass. Getting your own strain smoked by
yourself is a later idea: the effect on your own screen and driving.)

A strain's name is yours: it's on the bag, in the regulars' texts ("got any more of that *Kevin's
Revenge*?"), and in the phone's strain list. A regular who likes a strain asks for it by name, and a
rival who poaches them has to match it.

## Where you grow

Anywhere you have a walk-in interior you own, or rent:

- **A rented room** (new, open question 1): the cheapest way in, a room in an apartment paid by the game
  week, room for about four pots. Without it, the first grow needs a $30,000 apartment, which isn't
  a side hustle.
- **Homes**: an apartment fits a handful of pots; a loft or a family home a proper grow.
- **Businesses**: a warehouse is a farm. A grow in a business's back room can hide behind its front.
- Space is the interior's floor, in 1 m tiles. Bungalows, family homes and lofts have no walk-in
  interior yet; they need one before anyone can grow in them.

## Placement (new engine system)

A build mode inside a space you can build in (yours, or the founder's if you're their crew):

- Pick a prop from your grid, see its ghost on the floor tiles (green fits, red doesn't), rotate it,
  put it down. Pick it back up into your grid. Lamps and panels go on the ceiling over the floor
  tiles; filters and cameras on walls.
- Server-authoritative; placed props are kept with the property (as stashes are), so a rejoin or a
  restart finds them where they were.
- Props are solid (people walk round them, bullets stop at them) and some are usable at a key: plant,
  water, harvest, hang, bag.
- One system for every prop, so later furniture, decorations and other products' stations use it too.

## Selling

- **Customers are residents.** Hand a bag to a resident as a free sample; if they like it they become
  a regular. Their means (M7) set what they'll pay, their taste sets the lowest quality they'll take,
  their habits (M1) where they like to meet.
- **Orders are texts.** "You holding? 2 bags, after 9, by the laundromat." Accept, turn up in the
  window, hand it over, get paid. Late or short, they like you less; often let down, they go to
  someone else. (The `handoff` verb Act 1 needs is this.)
- **Prices**: you set your price per bag and per jar on the phone. A regular buys or haggles by their
  means and the quality.
- **Risk**: a customer can be an undercover cop (already planned for weed in ACT1.md); selling on a
  gang's turf without their say-so costs respect there, and enough of it sends a trouble crew (D2).
- **Bulk**: a gang that works with you buys in quantity at the club's back room (D3), cheaper.

## Staff (hired residents)

- **Hiring**: on the phone, from residents who'll take it (the unemployed and the hard-up first,
  M7 means). They come on their shift from their own home (M2) and go home after.
- **Jobs**: *grower* (waters, plants and harvests the pots you give them), *trimmer* (dries and bags),
  *runner* (takes stock out and fills your regulars' orders, brings the cash back), *guard* (stays
  at the space, armed).
- **Pay**: wages on the midnight payroll (M6); unpaid, they walk out.
- **People, not machines**: each has reliability (shows up), honesty (skims a little) and nerve
  (holds their tongue). A runner can be robbed, busted or flip; a fired or unpaid worker who knows
  where your grow is may tell someone. Needs NPC arrests (not built yet: M3).
- Engine: a work task for the AI: go to a prop, do its action, go to the next; driven by the same
  prop actions players use.

## Crew

- The founder owns the operation and invites crew on the phone. Crew can use and place props in the
  founder's spaces, take stock, sell to the operation's regulars.
- The founder sets each member's cut of what they sell.
- Open question 3: whether crew can keep it running while the founder's offline.

## Heat and sabotage

- **Smell**: a room of flowering plants smells. Neighbors (residents in the building) notice; an
  extractor and filter cut it. Enough smell for long enough and a neighbor calls it in: police come
  to the door (a raid).
- **Raids**: police take the plants and product, leave the bought gear (the inventory rule), and
  whoever's there is wanted.
- **Rivals**: break into a rival's space (a lockpick, or the door), steal their stock, cut down their
  plants; rob their runners on the street; undercut their prices to poach regulars; tip off the
  police about their grow (a payphone or your phone: a raid there). Only spaces with an active grow
  can be raided, so a player who isn't doing this isn't a target.

## Money

Sales pay cash like everything else to start. Dirty money (sales can't buy property until washed
through a business you own, the car wash first) is a later slice, if the game wants it then
(open question 4).

## Slices

1. **Placement** (done 2026-12-04): build mode in owned interiors, props as pack nouns, saved with
   the room. First props: a pot and a clamp lamp (models in `art/grow.py`). Built on a 0.5 m grid
   (pots are small), not 1 m. Sold at the corner store until the hardware store (slice 3).
   docs/STATUS.md "Placing things in your rooms".
2. **Growing**: plant, water, light, stages, harvest; the drying rack and trimming table; product
   items. Sell to a pawn shop for little, so the loop closes.
3. **A way in**: the hardware store, the black market (and its nightly address), the rented room,
   Smoke's text for story players.
4. **Regulars and orders**: samples, texted orders, meets, prices, the undercover risk.
5. **Mixing**: the bench, mixers in the shops, effects and reactions, naming strains, the city
   acting the effects out.
6. **Gear tiers and quality**: soils, nutrients, panels and lamps, tents, extractor (smell).
7. **Staff**: hiring residents as growers, trimmers, runners and guards.
8. **Crew and sabotage**: invites and cuts, break-ins, raids, tip-offs, robbing runners.
9. **Dirty money and laundering** (if wanted).
10. **More products** (later, as content on the same props and placement).

## Original design questions (playtest defaults above)

1. A cheap rented room as the way in, or the first grow needs a bought home?
2. Do plants grow with nobody in the room, and on whose clock?
3. Can crew run the operation while its founder is offline?
4. Dirty money at all, and when?
5. The black market moving every night (found by a text), or a fixed spot in one district?
