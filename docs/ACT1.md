# Act 1: Valued Family

The first act of Bayhaven's story, written up with the user on 2026-12-02. The world, Swiftbox and
the crews are in docs/STORY.md; each mission, step by step, is in docs/ACT1-MISSIONS.md; how the
engine runs missions and scenes is docs/PLAN.md Q. Rex Swift and the Swifty robots are kept for
later acts (STORY.md, "Kept for later") and are not in Act 1.

> **Status (2026-12-06):** this is the design. Missions 1.1 to 1.6 are built (content/story/act1/
> 1.1.json to 1.6.json); 1.7 onward, the side jobs and the finale are not. Read "What Act 1 needs
> from the engine" as a wish list, not as what exists: check the code before assuming a piece is
> there. Nothing on Act 1 is in progress; it's in docs/PLAN.md section Q.

## The act in one paragraph
You start the game as a Swiftbox delivery driver, hired by app in four minutes, riding along with
Benny, a driver Swiftbox has fired six times and rehired under six names. You drop boxes off for a
while. Then you find out where Benny's "missing" packages go, he shows you how to get a truck's back
doors open with a pistol, and a call to the "How's my driving?" hotline gets you both fired. Benny
says sorry the only way he knows: a night at Peaches, where he introduces you to Hacksaw, who runs a
chop shop. From there, one Benny favor at a time, you meet the city: Hacksaw's car orders, Smoke
and the Sixty Block Kings, Lupe and Los Reyes, and the Heritage Society, who everyone hates. Then
Benny's grift hits the wrong truck. A locked case in the back belonged to the Vescari family, the
mob, and Frankie Two Coats comes for Benny. With help from everyone Benny ever introduced you to, you
get him out, get the case's ledger back from the Heritage Society, and sit down to dinner with Sal
Vescari. He lets you live. Now you owe the mob a job.

## Where you stand at the start and the end
| | Start | End |
|---|---|---|
| Job | Swiftbox driver | none; you owe the Vescari family a job |
| Money | a driver's pay | enough for a car and a gun; most of it went on Benny |
| Contacts | Benny, Swifty (the app) | Benny, Hacksaw, Smoke, K.T., Lupe, Nico, Linda, Frankie Two Coats |
| Crews | nobody knows you | the Kings like you, Los Reyes know you, the Vescaris own you, the Heritage Society wants you dead |
| Skills taught | none | driving, deliveries on foot, shooting, losing heat, stealing cars to order, towing, dealing, gang turf |

## How it flows
Missions are numbered act.scene. Each starts at a marker with the giver's face on the map, opens
with a short scene, and is never forced or on a timer to start. Side jobs (S) open along the way and
stay open after the act.

```
1.1 Four Minutes ─ 1.2 Time Off Task ─ 1.3 Leave With Neighbor ─ 1.4 Special Handling
                                              │                         │
                                       S: Linda (Kevin)          1.5 Gravity
                                                                        │
                                                              1.6 How's My Driving?
                                                                        │
                                                                 1.7 Severance
                                                                        │
                        ┌───────────────────────────────┬──────────────┴───────────────┐
                  1.8 Order Sheet                 1.10 Just Weed                 1.12 Parts Run
                        │                               │                              │
                  1.9 Impound                     1.11 Corner Work              1.13 Pink Slip
                  S: Hacksaw's orders             S: Benny's runs, Smoke's      S: Lupe's races
                        └───────────────────────────────┴──────────────┬───────────────┘
                                                                        │
                                       1.14 Return to Sender ─ 1.15 Two Coats ─ 1.16 Lie Low
                                                                        │
                                              1.17 Leverage ─ 1.18 Dinner at Vescari's
```

- 1.1 to 1.7 are one line: the Swiftbox days.
- After 1.7 three threads open at once, in any order: Hacksaw (cars), Smoke and K.T. (the Kings),
  Lupe and Nico (Los Reyes). Benny rings with the first job of each.
- The finale (1.14 to 1.18) opens when all three threads are done: it needs everyone you've met.
  It's a chain with a checkpoint at the start of each mission.

## The cast in Act 1
Every one of them gets a proper model and a profile image (phone contacts, call bubbles, the
marker's face).

| Who | In Act 1 | Look (for the model and portrait) |
|---|---|---|
| **Benny Lutz** | your buddy, the engine of every mistake | wiry, forties, permanent grin, a faded bucket hat he never takes off, a Swiftbox polo a size too big, then a loud bowling shirt after the firing |
| **Swifty** (the app) | hires you, rates you, writes you up, fires you by text | a voice and a phone screen only: the orange smiling box icon |
| **Linda** | a customer on Maple Court; Kevin the camel; the radio | fifties, blow-dried hair, a cardigan, reading glasses on a chain, a mug that says WORLD'S BEST |
| **Hacksaw** | Peaches regular, runs the chop shop; car orders | huge, quiet, coveralls rolled to the elbow, a welder's cap, reading glasses for the order sheet |
| **Darnell "Smoke" Webb** | Benny's weed guy; your way into the Kings | twenties, hoodie, slides, always a vape |
| **Keisha "K.T." Tate** | the Kings' lieutenant; corner work; hides Benny | thirties, tracksuit and gold hoops, a notebook she writes everything in |
| **Marcus "Deacon" Hale** | seen once, at the barbershop, in 1.16 | fifties, a barber's smock over a pressed shirt |
| **Lupe Reyes** | buys parts Benny used to deliver; races | coveralls tied at the waist, a bandana, grease to the wrists |
| **Nico Reyes** | the pink-slip race; helps at the lodge | twenties, slicked hair, a lowrider jacket |
| **Chato Medina** | at the lodge in 1.17 | big, shaved head, says nothing |
| **Frankie "Two Coats" Bruno** | comes for Benny | sixties, a camel overcoat over a second coat in any weather |
| **Joey Vescari** | the case was his | thirties, a sharp suit, a temper |
| **Sal Vescari** | the dinner | seventies, cardigan, reading glasses, a napkin tucked in |
| **Dale Kruger, Wade Pruitt, Travis** | the Heritage Society: the stolen stash, the ledger | Dale in a polo with the made-up logo; Wade in a fleece vest with a laptop; Travis in camo |

## Side jobs that open in Act 1
They repeat with variations, pay small, and keep the city busy between story missions.
- **Linda (after 1.3)**: Kevin the camel (the one that's certain), then two short ones: towing the
  neighbor's car off her cul-de-sac for "parking in her eyeline", and getting back the casserole
  dish the neighbor "stole". She talks about each on Linda Live, live, as you do it.
- **Benny's runs (after 1.10)**: Benny rings: "you busy, pal?" A weed pickup, a "returns" run
  (stolen parcels to a buyer), the truck-door trick on a named route, a car he wants wrecked for the
  insurance. Small money, and now and then he introduces someone new.
- **Hacksaw's orders (after 1.8)**: a board at the chop shop lists four or five cars wanted; bring
  one in and it pays by its condition (dents and parts, which the game already tracks). The list
  turns over each game day.
- **Smoke's deliveries (after 1.11)**: carry a bag from the projects to a buyer across town before it
  goes cold; now and then the buyer is a cop.
- **Lupe's races (after 1.13)**: street races through San Isidro and the docks for cash or pink slips.

## What Act 1 needs from the engine
New, beyond Q's mission scripts and scenes (docs/PLAN.md):
- **Swiftbox shifts**: a work van, a route of drop-offs, carrying a box on foot from the van to a
  door (and up the stairs), a rating out of five from the app, a toilet-break meter.
- **Swifty, the app**: a phone app for the job (route, rating, write-ups) and texts in its voice.
- **Truck back doors**: shoot a Swiftbox truck's back doors open; boxes tumble out as item pickups.
- **The hotline**: a "How's my driving?" sticker on the van; the call comes in on the radio.
- **Car orders**: Hacksaw's board, paying by condition.
- **Weed**: an item to buy and sell (a pack noun), a buyer who might be a cop.
- **Kevin**: a camel (a mount-style animal and its model) and a livestock trailer the trailer
  hitching can pull; the camel complains at hard braking.
- **Places**: Benny's apartment and garage full of boxes, Peaches (exists), Hacksaw's chop shop
  (exists as the Ironworks chop shop), the impound lot, Deacon's Cuts, Lupe's body shop, Second
  Chance Pawn (exists), the Heritage Society's lodge (a double-wide out in the suburbs), Vescari's on
  Exchange Row (a restaurant interior with a back room), the Vescari meat locker at the docks.

## Multiplayer
- Each character keeps their own story; friends join your missions as crew (docs/PLAN.md Q5).
  Decided with the user (2026-12-03; server game/story/join.ts):
  - Only your crew come along. Starting a mission rings your crewmates in the room ("wants you on
    ..."); those who pick up before it sets off (its first `go` or `deliver`) are brought to its
    start. Saying no leaves them free for their own missions and side jobs. A player in no crew, or
    another crew, is never pulled in.
  - It runs at the host's place in the story. Everyone is paid; story credit goes to each member
    who has done the missions before it, and the rest are there for the money (and what drops).
  - One run of a mission at a time in a room: while anyone plays it, it isn't open to anyone else
    (its marker goes) until that run ends.
- In 1.1 to 1.6 a party are all new hires on the same shift: one van each, the same route list,
  Benny riding with whoever started it. Everyone is fired in 1.6 (the hotline doesn't care who was
  driving).
- From 1.7 on, Benny rides with the host; the others follow in their own cars or ride along.
- Scenes play for the whole party; anyone outside the party just sees the people talking.
