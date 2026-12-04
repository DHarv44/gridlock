# Own the zoo

PLAN.md "Own the zoo". Bayhaven Zoo (`places.ts` SERVICES `zoo`, laid out by `world/grounds.ts`) can be
bought, and its owner runs it as a light zoo-management game from the office in the keepers' yard.
It's in the genre of the zoo tycoon games, but the design, names, art and numbers are our own.

## Pieces

- **Nouns in the pack.** `ServiceSpec.zoo` (`ZooSpec`) holds:
  - the price to buy, the ticket price and the opening hours;
  - the species catalogue: the price, feed cost and draw of each, and its wants (ground, pool,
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
  - On the left, a plan of the grounds is drawn on a canvas: the pens in their ground colours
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
   - **2b (next).** The world draws the book: each pen's sign, ground colour, pool, shelter and
     glass or railing front. It waits on the ranch work in `zooView.ts`, `groundsPaint.ts` and
     `grounds.ts`.
3. **Staff and wellbeing.** Keepers feed and clean, so without enough of them, wellbeing falls.
   A vet keeps sickness down. Guards stop escapes and robbers. Wages come out of the takings at
   midnight, and staff quit if they aren't paid. An unhappy animal paces, falls sick, and may get
   out into the city. The till can be held up.
   - **3a (done).**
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
   - **3b (next): escapes.** Each hour, an owned pen whose animals fare badly may lose one, a live
     one with a player near enough to see it. Guards make it less likely. The animal walks out of
     its pen into the city, loose (no longer kept penned), and comes off the book. The owner and
     the street hear about it.
   - **3c: the till held up.** A keeper stands at the office window. Cover them with a gun (as a
     shop's clerk, `systems/robbery.ts`) and the till comes out. The zoo's guards come for the
     robber, and the alarm brings the police. The owner hears what was taken.
4. **Visitors and stands.**
   - Stands (food, drink, toilets, benches, a gift shop) go in slots along the promenade, appear in
     the world, and add to what each visitor spends and how long they stay.
   - Residents and tourists walk the zoo by day, as many as the book says are in.
