# Starting a character over

A player can start one of their characters over. The character keeps its name, look and voice and
loses everything it has earned or bought, in every game. Because the player chooses this, it is the
one exception to the rule that what's bought is never lost. (docs/PLAN-DONE.md section O, "Reset a
character's progress", done #338; decided 2026-12-04.)

## Where it is
- Characters screen, beside Delete: **Start <name> over**. Hold to confirm, like Delete.
- The card says plainly that everything earned and bought goes, in every game, and that this can't be
  undone.
- While the character is serving time (Jail Time), the row is grayed out. A character dead under One Life
  isn't playable, so they never get the row.

## What stays
- Name, look, voice, and the character's id.
- Their hardcore rules: One Life and Jail Time carry over.
- When they were made, play time and days played.

## What goes
- **In the browser, at once** (`lobby/characterStore.ts startOverCharacter`): cash and bank (back to the
  starting cash), cars, car insurance, record and crime stats, deaths, XP and level, pool and darts
  skill, respect, gear (back to the starter kit), horse tack, robot record, and last spot (so there's no
  Continue). Also the games list, and the phone callers they've met (callers introduce themselves
  again).
- **In every game they've played in**, everything held under `character:<id>`:
  - Property goes back on the market, its safe emptied.
  - Homes are listed again. One let to a tenant stays that tenant's to rent.
  - A home they rent goes back up for rent.
  - Firms go back to a holding company.
  - A zoo or a ranch goes back up for sale, its till emptied.
  - Their listings come down. Offers other players made on them go back to those players. Their own
    offers, and money owed to them, are gone.
  - They leave their crew.
  - Their cars go, with what's in the trunks.
  - Their stashes and safe deposit box are emptied.
  - Things they set down are removed. Anything another player stood on top of those goes to that
    player's deposit box.
  - Townsfolk forget how they felt about them.
  - Nothing is refunded.
- The game profile starts again. It is marked with the time of the reset (`SavedProfile.reset`), so it's
  cleared only once.

## How
- The browser asks the server first: `POST /api/start-over { id, universe }`. The server refuses if
  the character:
  - is dead under One Life,
  - is serving time,
  - or is in a game right now, because that game would save the old progress back over the reset.
- On success the server writes the time to a file of the character's own (`server/startOver.ts`), the
  same way it keeps the One Life / Jail Time file (`server/fate.ts`). Then the browser clears its copy.
- Each game checks that time:
  - when it opens, for everyone in its profiles,
  - and when the character comes in (`Room.clearStartedOver`).
  If the reset is newer than the game's own mark, `clearHoldings` releases everything the character
  held there. Each piece goes the way its own sale releases it, without the payout.
- A game that's running when the character starts over clears up when they next come into it, or
  when it next opens.
- Checked by `scripts/start-over.ts`.
