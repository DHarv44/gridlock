# Act 1 missions

Every mission in Act 1 (docs/ACT1.md has the overview, the flow and the cast). Each one: who gives
it, the opening scene, what you do, what goes wrong, how it can fail, a few lines to set the voice,
what it teaches and what it opens. Lines are drafts to rewrite when they're voiced; they never
assume whether you're a man or a woman. "Scene" means an in-engine cutscene; "panels" the comic
panels (docs/PLAN.md Q4).

> **Status (2026-12-06):** only 1.1 to 1.6 are built (content/story/act1/). Where a mission has an
> "As built" note, it records how the shipped version differs from the draft here, and the shipped
> version wins. 1.7 onward is design only. Nothing here is in progress.

## Part one: the Swiftbox days

### 1.1 Four Minutes
*Swifty (the app) · the Swiftbox depot · first mission of the game*
- **Panels**: a phone screen. "Apply now!" Four minutes on a clock. "Congratulations, valued family
  member!" The training video: a cartoon box with a smile, walking itself to a door. The end card:
  "You are now a Swiftbox Delivery Associate."
- **Scene**: the depot yard at dawn. A man in a bucket hat leans on a van eating cereal from the box.
  His badge says KENNY BUTZ. It's Benny. He's been told to show you the ropes.
- **Play**: get in your van (Benny in the passenger seat); the Swifty app sets a route of four
  drops; drive to each, stop at the marker, carry the box on foot to the door, back to the van.
  The last drop is upstairs in an apartment block (stairs).
- **Goes wrong**: nothing, nearly. At the last door nobody answers; Benny says leave it on the mat;
  Swifty marks it "Delivered" before you've put it down.
- **Fails**: none; it's the tutorial.
- **Lines**:
  - Benny: "Rule one, pal. The app's always watching. Rule two, the app's an idiot."
  - Swifty: "Great job! Your rating today is 4.2 stars. Valued family members average 4.8."
- **Teaches**: driving, the map and route, deliveries on foot, stairs. **Opens**: 1.2.

### 1.2 Time Off Task
*Swifty · a midtown route · timed*
- **Scene**: the depot's break room: one microwave, forty people. A poster: "Hydrate on your own
  time." Benny's badge now reads BENNY LUTES; he says it's a typo.
- **Play**: eight drops against the app's clock, with a toilet-break meter on the HUD that fills as
  you drive. Stop at a gas station or diner to empty it; every second inside counts as "time off
  task". Two drops are "signature required": the customer comes down slowly.
- **Goes wrong**: halfway, the meter's nearly full and the next drop is across town. Benny: "Bottle's
  under the seat. Don't ask whose."
- **Fails**: none; a late route just costs rating and pay.
- **Lines**:
  - Swifty: "We noticed four minutes of time off task. We're not angry. We're just noting it."
- **Teaches**: timed routes, stopping at places, the phone's texts. **Opens**: 1.3.

### 1.3 Leave With Neighbor
*Swifty · Maple Court · meets Linda*
- **Scene**: a cul-de-sac in the suburbs. Linda's on her porch with a mug, watching your van come in.
  Linda Live is on your radio, then cuts to a rerun while she's "away from the studio".
- **Play**: five drops on Maple Court. Three customers aren't in; the app says leave with a
  neighbor. Every neighbor is trouble: one with a dog that chases you, one who won't open the
  door, and Linda, who takes every package and says she'll hold them "for safety".
- **Goes wrong**: the last customer comes home and wants their parcels. Linda says she never had
  them. Get them back without her seeing: around the back, over the fence, through her garage (where
  there's a camel).
- **Fails**: Linda catches you in her garage: she calls it in, and your rating drops (no fail).
- **Lines**:
  - Linda: "I'm not taking them. I'm protecting them. There's a difference, sweetie."
  - Linda, later, on air: "A delivery person was in my garage today. Kevin was very upset. So was I."
- **Teaches**: on foot round houses, sneaking past someone looking. **Opens**: 1.4, and Linda's side
  jobs (Kevin first).
- **As built** (content/story/act1/1.3.json): Maple Court is a straight row of eight houses (the
  city has no cul-de-sacs). Houses have no garages, fences or back doors yet, so the parcels are in
  her back yard with Kevin: around the side of a house, out of her sight (a cone on the ground shows
  where she's looking). Caught: $40 docked and Swifty texts that she reported you. The radio lines
  are bubbles from "103.3 Linda Live" (a mission can't put a clip on a station yet).

### 1.4 Special Handling
*Benny · his place in Brickfield · you find the grift*
- **Scene**: Benny hands you three boxes with no route stickers. "Do me a favor, these go to my
  place. Special handling."
- **Play**: drive the boxes to Benny's (a rundown house with a garage). Carry them in. The garage is
  floor to ceiling Swiftbox boxes, opened and resealed, sorted by what's in them, a price list on the
  wall. Benny turns up and gives you the tour.
- **Goes wrong**: a neighbor's kid films you carrying boxes in. Benny pays the kid off in sneakers.
- **Fails**: none.
- **Lines**:
  - Benny: "Everything falls off a truck eventually, pal. I just help gravity."
  - Benny: "You ever wonder why they never find half the packages? Because I'm not stupid enough to
    take half. I take a quarter."
- **Teaches**: nothing new; it's the turn. **Opens**: 1.5.
- **As built** (content/story/act1/1.4.json): Brickfield is all apartments and offices, so Benny's place
  is a house on the suburb row nearest it ("by Brickfield"), and with no garages yet the boxes go
  into his front room. The stash and the price list are panels; the kid lives next door.

### 1.5 Gravity
*Benny · the industrial loop · first crime*
- **Scene**: Benny in your passenger seat, a pistol in a Swiftbox bag. "Big trucks don't stop for
  anything. Doesn't mean their doors have to stay shut."
- **Play**: follow a Swiftbox box truck on its loop; Benny tells you when it's quiet; shoot the back
  doors (they take a few hits) and they swing open; boxes tumble out behind it; stop and grab what
  you can before the driver notices and the police turn up. Take it all back to Benny's garage.
- **Goes wrong**: the truck's driver is someone from the depot, who radios it in. One star. Lose it.
- **Fails**: you die, or are busted with the boxes (retry from the start).
- **Lines**:
  - Benny: "Not the tires! The doors! The tires just make it stop, and then there's a guy."
- **Teaches**: shooting, pickups, wanted stars and losing them. **Opens**: 1.6; the truck-door trick
  works on any Swiftbox truck from now on.
- **As built** (content/story/act1/1.5.json): Benny's car is a hatchback from the depot lot. The
  truck (`swiftbox_truck`, navy with the orange band) is put out on the industrial roads with Dwayne
  driving it round; four bullets in its back doors and they swing open, and its eight parcels
  (a new item, "Swiftbox parcel", that a fence buys) tumble out one by one while it moves (stopped,
  you can reach in at the back). Shots in the cargo doors aren't felt in the cab, so Dwayne drives
  on; 14 s after the doors open he notices and radios it in (one star, and a Swiftbox "fleet
  incident" text). However fast you are, he calls it in, so there's always a star to lose. Benny
  pays $40 a parcel on top of the $150, in his front room (no garages yet). The doors trick is
  general (any vehicle with `cargoDoors`), and Swiftbox trucks run in the industrial and docks
  traffic, a courier at the wheel (the firm's, not a household's: `firm` on the role crew), so it
  works on any of them (`scripts/swiftbox-trucks.ts`).

### 1.6 How's My Driving?
*Swifty · an ordinary shift · you're both fired*
- **Scene**: the van's back door has a sticker: "How's my driving? Call 1-800-SWIFTBOX." Benny
  peels a corner. "Nobody calls that."
- **Play**: an ordinary route, except the app keeps adding drops. Somewhere on it a car cuts you
  up, or you clip a mailbox: whatever happens, the radio (Linda Live, back from her "break") takes a
  caller describing a navy van "driving like a maniac" with a bucket hat in the passenger seat.
  Finish the route anyway, then return the van to the depot.
- **Goes wrong**: both phones buzz in the yard. Swifty fires you both, by text, "for excessive
  customer feedback". Security walks you out. Benny's seventh firing.
- **Fails**: none; you can't drive well enough to stop it.
- **Lines**:
  - Swifty: "I understand your frustration. Your position has been eliminated. Your feedback matters
    to us."
  - Benny, outside the gate: "Seven. That's a personal best."
- **Teaches**: nothing; it's the end of the job. **Opens**: 1.7.
- **As built** (content/story/act1/1.6.json): the sticker is a panel. The route is three
  `deliver` steps (four drops, then Swifty adds two, then one), each picked from where the van is.
  Nothing on the road triggers the caller: Linda Live takes the call between the second and third
  legs whatever you did. Swifty's firing is a text once the van's back in its bay; depot security
  is a scene by the van (the lot has no gate to walk you to), and Benny's "personal best" is said
  there. Passing it ends the Swiftbox shifts. Paid $120, the last pay packet.

## Part two: Benny's apology

### 1.7 Severance
*Benny · Peaches, the dive strip club · meet Hacksaw*
- **Scene**: Benny pulls up in a wreck of a car. New shirt, same hat. "I feel bad. Let me make it up
  to you."
- **Play**: Benny drives you to Peaches. Inside, he runs a tab he can't pay, buys you a dance, and
  waves over a huge, quiet man at the bar: Hacksaw. Benny used to bring Hacksaw Swiftbox deliveries
  of car parts. Hacksaw says little except about cars, then gives you his number and an order sheet.
- **Goes wrong**: the tab. Benny's card is declined. Hacksaw pays it without a word. Benny now owes
  Hacksaw too.
- **Fails**: none (it's a night out).
- **Lines**:
  - Benny: "Hacksaw, this is my associate. Associate, Hacksaw. You two are gonna love each other."
  - Hacksaw: "You drive?" (you answer) "Good. Don't scratch them."
- **Teaches**: walking a club, the dances and money there. **Opens**: 1.8, 1.10 and 1.12 (all three
  threads).

## Part three: three threads (any order)

### 1.8 Order Sheet
*Hacksaw · across the city · stealing to order*
- **Scene**: the chop shop at night, sparks and a radio. Hacksaw hands you a list of three cars.
- **Play**: find each car (the map marks where one was last seen), steal it, and bring it to the
  shop. Pay goes down with every dent and damaged part (the game already tracks them). One car is in
  a lot with a guard; one is outside a house with the owner washing it.
- **Goes wrong**: the third car has a passenger asleep in the back, who wakes up halfway.
- **Fails**: a car destroyed (that order is gone; carry on with the others).
- **Lines**:
  - Hacksaw: "That's a dent." (pause) "I'll take it."
- **Teaches**: stealing cars, condition, the respray. **Opens**: 1.9, and Hacksaw's orders board.

### 1.9 Impound
*Hacksaw · the police impound lot · towing*
- **Scene**: Hacksaw's own tow truck got impounded with a customer's car on the back.
- **Play**: steal a tow truck, drive into the impound lot after dark, hook the customer's car and
  tow it out (towing exists), then come back for Hacksaw's truck.
- **Goes wrong**: the lot's night guard wakes up; the second trip is with the gate shut.
- **Fails**: either vehicle destroyed.
- **Teaches**: towing, getting through a gate. **Opens**: the Hacksaw thread is done.

### 1.10 Just Weed
*Benny · the projects · meet Smoke, and the Heritage Society*
- **Scene**: Benny on the phone: "You busy, pal? I need a ride. It's just weed."
- **Play**: drive Benny to the Pits to pick up from Smoke. Smoke's stash has just been stolen out of
  his car by three men in a pickup with a made-up flag on it: the Heritage Society. Chase the pickup
  through the suburbs and get the bag back.
- **Goes wrong**: at their lodge (a double-wide), there are more of them. Get the bag and get out.
- **Fails**: the pickup gets to the lodge with the bag (retry from the chase).
- **Lines**:
  - Smoke: "They hate us, but they love our product. Make it make sense."
  - Travis (shouting): "This is a drug-free community!"
- **Teaches**: chasing, the Heritage Society as everyone's enemy. **Opens**: 1.11, Benny's runs.

### 1.11 Corner Work
*K.T. · the Pits and Ashgrove · the Kings*
- **Scene**: Smoke introduces you to K.T. at Deacon's Cuts. She writes your name in her notebook.
- **Play**: collect from three of the Kings' corners before the rounds come by. At the third, two of
  Los Reyes are leaning on the corner. Talk them off it (you have Benny's name, and Benny once
  delivered their car parts) or fight them off (Kings' respect up, Los Reyes' down).
- **Goes wrong**: a patrol car parks at the second corner. Wait it out or lead it away.
- **Fails**: the cash lost, or the corner boys hurt.
- **Lines**:
  - K.T.: "Smoke says you're alright. Smoke says a lot of things."
- **Teaches**: gang turf and respect, choices with consequences. **Opens**: Smoke's deliveries; the
  Kings' thread is done.

### 1.12 Parts Run
*Benny · San Isidro · meet Lupe*
- **Scene**: Benny still has a few boxes in his garage addressed to a body shop in San Isidro. "Lupe
  paid for these. She'll kill me if they don't show. Literally, maybe."
- **Play**: deliver the parts to Lupe's body shop (one last Swiftbox delivery, for nobody). Lupe
  opens them: one is wrong. Find the right one: it's on a Swiftbox truck on its round right now. Get
  it the way Benny taught you.
- **Goes wrong**: nothing much; Lupe is short on words and long on judgment.
- **Lines**:
  - Lupe: "Benny. Six names and not one of them can read a part number."
- **Teaches**: nothing new. **Opens**: 1.13.

### 1.13 Pink Slip
*Lupe and Nico · San Isidro and the docks · a street race*
- **Scene**: Nico's lost his lowrider's pink slip in a bet to a racer from the docks. Lupe wants it
  back without Nico finding out it was her idea to send you.
- **Play**: race the docks racer through San Isidro and along the waterfront: checkpoints, traffic,
  a train crossing. Win and the slip's yours to give back.
- **Goes wrong**: the racer's friends try to box you in on the last stretch.
- **Fails**: losing the race (retry).
- **Lines**:
  - Nico: "Órale, who's this? Lupe, who's this? Why does everybody know this person but me?"
- **Teaches**: races. **Opens**: Lupe's races; Los Reyes' thread is done.

## Part four: Return to Sender (the finale, a chain with a checkpoint at each mission)

### 1.14 Return to Sender
*Benny · the docks road · the big score*
- **Scene**: Benny's heard about a Swiftbox truck out of the docks that's "carrying something nice".
  Sealed cases, no route stickers. "One last one, pal. Then I go legit. Again."
- **Play**: the truck-door trick on a truck with an escort car. Boxes, and a locked steel case. Benny
  grabs the case and hugs it. Lose the escort and the police.
- **Goes wrong**: the escort car's driver is wearing a good suit. That should have been the sign.
- **Lines**:
  - Benny: "It's heavy. Heavy means valuable. That's just physics, pal."
- **Opens**: 1.15 (a scene that night: Benny pawns the case at Second Chance Pawn without opening
  it; Joey Vescari, on the phone in a car outside the docks, learns his case is gone).

### 1.15 Two Coats
*Benny (panicking) · Benny's place, then the docks · rescue*
- **Scene**: Benny rings from inside a porta-potty: Frankie Two Coats' men have his house. Then the
  call cuts off: they've got him.
- **Play**: chase the Vescari car from Brickfield to the docks; at the family's meat locker, get past
  Frankie's men and get Benny out of the cold. Benny is hurt and slow: get him to the car and away.
- **Goes wrong**: Frankie isn't there. His men are. Frankie rings Benny's phone while you're driving.
- **Fails**: Benny dies (checkpoint at the locker).
- **Lines**:
  - Frankie: "Benny. Or Kenny. Or whatever it is this week. You have something of ours."
  - Benny (in the back seat, shaking): "I don't even know what was in it! I didn't even look!"
- **Teaches**: escorting someone hurt. **Opens**: 1.16.

### 1.16 Lie Low
*K.T. and Hacksaw · the projects · defending the hideout*
- **Scene**: Hacksaw takes your car into the shop and gives you another. K.T. puts Benny in an empty
  apartment in Ashgrove ("one night"). Deacon Hale, seen for the first time, nods from the barbershop.
- **Play**: Smoke brags about the hideout at the barbershop and it gets back to the Vescaris. That
  night their soldiers come to Ashgrove. Hold the stairs and the courtyard with K.T.'s people.
- **Goes wrong**: during the fight, Benny admits he pawned the case.
- **Fails**: Benny or K.T. dies (checkpoint).
- **Lines**:
  - K.T.: "This is my building. They came to my building."
  - Benny: "In my defense, the guy at the pawn shop seemed really trustworthy."
- **Opens**: 1.17. The Kings' respect jumps (it was their turf they hit).

### 1.17 Leverage
*Benny · Second Chance Pawn, then the Heritage Society's lodge · the ledger*
- **Scene**: the pawnbroker opened the case: cash, and a ledger of everyone in the city who owes the
  Vescari family. He sold the ledger on, to a man in a fleece vest who said "leverage" a lot: Wade
  Pruitt.
- **Play**: drive out to the Heritage Society's lodge. Nico and Chato come along (nobody turns down a
  chance at them); K.T. sends two of hers. Get into the double-wide and take the ledger from Dale
  Kruger's safe while the crews keep the Society busy outside.
- **Goes wrong**: Dale is reading the ledger out loud on a livestream when you come in.
- **Fails**: you die (checkpoint at the lodge).
- **Lines**:
  - Wade: "Okay, so, we're actually a heritage organization now. It's on the website."
  - Dale: "This is private property! I have a newsletter!"
- **Opens**: 1.18. Every crew's respect goes up a little (you hit the Society).

### 1.18 Dinner at Vescari's
*Frankie Two Coats · Vescari's, Exchange Row · the end of Act 1*
- **Scene**: Frankie meets you outside Vescari's. Benny waits in the car. Inside, the back room:
  Sal Vescari at a table set for two, a napkin tucked in, Joey standing behind him.
- **Play**: walk in, hand over the ledger and the cash you got back. Sal talks. You answer (your
  lines: a couple of choices, none of them win you anything; it's how you sound). Joey wants you
  dead. Sal says no.
- **The end**: Sal: you brought back what was taken, and you didn't read it (or you did; either way,
  he says you didn't). Now you owe the family a favor, and the family remembers favors. Frankie
  hands you a phone number on a matchbook. Outside, Benny is asleep in the car. His new badge, for a
  job he's applied for, is on the dashboard: BENITO LUTZINI.
- **Lines**:
  - Sal: "My son thinks you should be in the river. My son thinks a lot of things. Sit. Eat."
  - Sal: "Nobody does anything for nothing. So now, you'll do something for me."
- **Opens**: Act 2 (to write). The Vescari family's number in your phone.

### Planned Swiftbox rehire Easter egg

After *How's My Driving?* (1.6), the depot remembers the name on the termination paperwork. A character who returns under a different name can apply again. During the rehire mission, Swifty recognizes the former employee. Keep the reveal out of the public roadmap.

Mission authors can set `"needs": ["1.6"]` and `"aliasAfter": "1.6"` on the new mission. The comparison uses the current name and the name recorded at dismissal for the same character. A rename before the firing, a change in capitalization, or switching back to the dismissed name does not qualify.
