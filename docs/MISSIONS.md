# Making story missions

How scenes and missions get made, one after another, without touching engine code each time.
The story itself is in [STORY.md](STORY.md); Act 1's missions are specced in
[ACT1-MISSIONS.md](ACT1-MISSIONS.md). This is the pipeline that turns a spec into a playable mission.

## The idea

A mission is **content**: one JSON file of steps. The engine has a small set of **verbs**, one file
each, that run those steps. Writing a mission is writing JSON. A new verb is only built when a
mission needs something no verb does, and then every later mission gets it too.

- Nouns (who, where, what's said, which van) live in the universe's content.
- Verbs (spawn someone, play a scene, run a delivery route) live in the engine.
- The engine never names a character, a place or a mission.

## Where things live

| What | Where |
| --- | --- |
| Mission files | `content/story/act1/1.1.json` (one per mission, `act.scene` ids) |
| Mission list (play order) | `src/universes/bayhaven/story.ts` |
| Step and mission types | `src/shared/story/types.ts` |
| Verbs (server) | `src/server/game/story/verbs/` (`talk.ts`, `cast.ts`, `go.ts`, `deliver.ts`, `truck.ts`, `heat.ts`…, registry and what ticks in the background in `index.ts`) |
| Runner (markers, start, steps, pass/fail) | `src/server/game/story/story.ts`, `run.ts` |
| Panels, scenes, markers (client) | `src/client/story/` (`storyView.ts`, `panels.ts`, `panelArt.ts`, `story.css`) |
| Cast looks | `src/universes/bayhaven/peds.ts` (one archetype per character, end of the list) |
| Lint + play-through test | `scripts/story.ts` (1.3 on: `scripts/story-<id>.ts`) |

## A mission file

```json
{
  "id": "1.1", "title": "Four Minutes", "giver": "Swifty", "color": "#f08a24",
  "needs": [],
  "start": { "at": "place:swiftbox", "text": { "from": "Swifty", "body": "..." } },
  "cast": { "benny": { "arch": "benny", "name": "Kenny Butz", "color": "#1f2f4f" } },
  "steps": [ { "do": "panels", "panels": [ ... ] }, ... ],
  "pay": 120
}
```

- `needs`: missions passed first. A mission's marker shows once they are. `gap`: game days that go
  by after they're passed before it opens (1.2 has 1: a day to drive around after 1.1). When each
  mission was passed is kept with the character (`storyAt:<id>:<game minute>`).
- `start.at`: where its marker stands. `start.text`: a phone text sent when the marker appears; it
  also sends you there (your objective, with a route, the edge arrow and "Go to ..." on the job
  panel, until you start it). `start.urgent`: and no crew calls or payphones ring with other work
  meanwhile (1.1 has it: Swifty wants you now).
- `pay`: paid to everyone on it when it's passed (less what was docked, plus what was handed in:
  `handin`). `xp`: XP to everyone on it (else RULES.xp.story).
- `repeat`: a job, not a chapter (`shift.json`, the Swiftbox shift): open again as soon as it's
  done, no story credit, any number of players running it at once; `until`: the mission whose
  passing ends it (`"1.6"`, being fired). A marker never starts under someone who just finished a
  mission there: they step away first.
- Played with your crew: they're asked along by phone and brought to its start (docs/ACT1.md,
  Multiplayer); one run of a (non-repeat) mission at a time in a room. A crewmate busy with their
  own story mission or a job is still rung, told answering drops it: picking up is choosing to
  (`scripts/crew-story.ts`).
- `checkpoints` lists zero-based step indices. The first must be the first boarding step. On a
  retry the host returns to the marker and the crew can rejoin until boarding. The engine sets up
  the original cast and vehicle, then restores the last checkpoint. Only spawn, dismiss, dog and
  meter setup steps are reconstructed between boarding and the checkpoint. Pick steps that can
  start without prior pickups or other temporary entities. Check indices after reordering steps.
  Delivery routes retain completed stops, signatures, remaining time and deductions. The latest
  retry is available until the host leaves or starts another chapter. Repeat shifts are separate.
- Phone → Story pins a retry or completed chapter at its original marker. Unpin restores normal
  markers. Completion still requires playing the mission. Replay pays the crew without changing
  the original completion time. Hold E or the skip button to finish watching a scene early.
- `cast`: everyone who speaks or appears. `arch` is their ped archetype, `name` is what their bubbles
  say (an alias badge counts: Benny is "Kenny Butz" in 1.1).
- Passed missions are kept with the character (as `story:<id>` in their saved contacts).

### Spots

| Ref | Means |
| --- | --- |
| `place:<id>` | the nearest place of that kind (a service or property id from `places.ts`) |
| `you` | the player who started it |
| `actor:<id>` | a cast member, once spawned |
| `vehicle:<id>` | a mission vehicle, once spawned |
| `district:<name>` | the middle of a district (`district:brickfield`) |
| `house:<id>` `lawn:<id>` `yard:<id>` `kerb:<id>` `inside:<id>` | one of a `street`'s houses: its front step, front yard, back yard, the curb outside, its front room (a `walkIn` house) |

### Lines

`["benny", "Rule one, pal..."]`: who (`you` or a cast id) and what. A cast member who isn't spawned
(Swifty, the app) speaks beside you with their name. `\n` breaks a bubble's line.

## The verbs

| Verb | Does | Waits for |
| --- | --- | --- |
| `panels` | full-screen comic panels (art, caption, text) | everyone to read them (click / Space / E, or time) |
| `scene` | letterbox, camera on `focus` pushed in by `zoom`, the lines as bubbles | everyone to see it through |
| `say` | bubbles while you play; `any`: one of several exchanges, at random | nothing |
| `text` | a text to your phone | nothing |
| `wait` | a pause, `s` seconds | the time |
| `spawn` | puts a cast member on the sidewalk at a spot (one riding with you close by gets out and walks there) | nothing |
| `vehicle` | parks a mission vehicle at the curb near a spot | nothing |
| `board` | get in the vehicle (yours to drive); `riders` get in beside you (and wait in it while you're out at a drop) | you in it |
| `go` | get to a spot, on foot or `driving` and stopped | you there |
| `deliver` | a route of `drops` homes (`upstairs` of them in an apartment; either a number or `[least, most]`), picked at random from all the city's homes so no two routes match: park, take the box from the back, carry it to the door; `arrive` / `say` lines per drop, in order (apartments last), or `shuffle`: lines drawn at random and apartments anywhere | the last box at its door |
| `dismiss` | cast members go about their business | nothing |
| `clock` | a clock on the rest of the run (`s`; `dock` $ a minute over); `stop` keeps how late as the var `late` | nothing |
| `meter` | a need on the job panel (`label`) that fills as you drive (`fill` s), empties inside `empty` places (`rest` s), each second in there kept as the var `id` and docked (`dock` $ a minute); `warn` / `full` lines; `stop` | nothing |
| `street` | a row of `houses` side by side on one street (ids for the spots above), the same row every time (nearest `near`, at least `min` m off, in a `zone`): somewhere a character lives | nothing |
| `door` | one box from the `vehicle` to a door (`at`): grab it (unless you're holding one), carry it, `knock` s; `who` answers (walks over if they're out nearby), or nobody does; `keep`: you're still holding it | the box at the door, the knock out |
| `pickup` | pick something up at a spot (then a `door` hands it over) | you there |
| `dog` | an animal (`model`, default `dog`) at `at` guarding `guard`: goes for anyone on foot within `range` m, nips (`bite` hp a second), gives up past `leash` m; `barks` once; till the end, or `stop` | nothing |
| `watch` | a cast member watching from `at`, sweeping their gaze (`sweep`, `period`); seeing anyone in the mission (`range`, `cone`, nothing in the way) inside `area`'s lot sets the var `id`, docks `dock` $, says `seen`, texts `text` (once). The client draws what they can see on the ground; `stop` | nothing |
| `loop` | a vehicle (`id`, `model`, default `swiftbox_truck`) on the road in a `zone`, at least `min` m off, a cast member (`driver`) at the wheel going round that part of town (shot at, they drive on); its back doors shot open, `notice` s later they notice and radio it in: `stars`, `lines`, `text`, the var `noticed`; `stop` | nothing |
| `tail` | follow a vehicle: `s` seconds within `near` m of it all told; once caught up, `lose` m behind fails it | the time |
| `doors` | shoot a truck's back doors open (`cargoDoors` on its spec: a few bullets in them); `tyres` lines if a tire goes instead | the doors open |
| `collect` | pick up what falls out of it (the objective counts it) | nothing left there or in it, or `least` got and driven off; none fails it |
| `arm` | a gun (`weapon`, `ammo`) for everyone in it | nothing |
| `escape` | lose the police (and a `loop` driver who's yet to notice will first) | nobody wanted |
| `handin` | every `item` anyone has, handed over at a spot: the var `id`, `each` $ a one on top of the pay | someone there on foot; none fails it |

`deliver` also takes `clock` (the route against the clock: `s` + `perDrop` + `perKm` + the
signature waits, so a long route isn't an unfair one; late is the var `late`, `dock` $ a minute) and
`sign` (`drops` where the customer takes `wait` s to come down; `who`: the cast member who does,
in turn; `lines`: what's said then).

`objective` (on `board`, `go`) is the line in the job panel. Steps with no objective clear it.

Any step takes `if`: only when the run's var is set (`"late"`), or isn't (`"!offtask"`). Lines can
say a var as a time: `"We noticed {offtask} of time off task."` reads "4 minutes". Docked $ comes
off the mission's pay when it's passed.

A repeat job's marker gives way to a story mission's at the same spot (the shift, while 1.2–1.6
are next at the depot).

Panel art names: `phone`, `clock`, `confetti`, `screen`, `badge`, `box`, `microwave`, `poster`, `stash`. Each is a generic drawing in
the mission's color; the caption and text say what it's about. New drawings go in `panelArt.ts`.

## Making the next one: the loop

1. **Spec**: the mission's entry in `ACT1-MISSIONS.md` (scene, play, goes wrong, fails, lines,
   teaches, opens). Agreed with the user before writing it.
2. **Gap check**: walk the spec against the verb table. Anything no verb does becomes a verb to build
   first, as its own small change (one file in `verbs/`, its type in `types.ts`, a line in the lint).
3. **Cast**: anyone new gets a ped archetype (one fixed look, appended at the end of `PEDS`), then
   their proper model and profile image (see Characters below).
4. **Write the JSON**: steps in order, lines in the cast's voices (STORY.md has who they are). Add it to
   `story.ts`.
5. **Lint + play-through**: `npx tsx scripts/story.ts` lints every mission (verbs, cast, vehicles,
   spots, panel art, needs) and plays 1.1, 1.2 and the shifts. Later missions get a play-through
   script of their own (`scripts/story-1.3.ts`).
6. **Play it**: `npm run dev`, then in chat `/story 1.1` (or `/story 1.1 6` to start at step 6: the
   cast and vehicles before it are put out, the board is done for you). Watch the scenes, read the
   bubbles out loud for rhythm, fix the JSON, `/story` again. JSON edits need a server restart.
7. **Ship**: changelog entry, commit, push.

One mission per change. A mission that needs a new verb is two changes: the verb (with its test),
then the mission.

## Cadence

- Write specs a few missions ahead; build one at a time.
- Each new verb pays for itself across the act: build the general one (`deliver`, not "the Swiftbox
  route"), with options rather than a second verb.
- Verbs Act 1 still needs, roughly in the order its missions want them: `chase` (catch or lose
  someone), `steal` (a marked vehicle), `drop` (a vehicle at a spot, e.g. the chop shop), `fight` (a
  set-piece brawl), `timer` (a step with a clock), `choose` (a two-way choice in a scene), `handoff`
  (a package between people). (`tail`, `escape` and `pickup` are in.)

## Characters

Every named character gets, in this order:

1. A ped archetype with their fixed look (placeholder until the model lands).
2. A proper model (Blender pipeline), the same proportions as everyone else.
3. A profile image (their phone contact and bubble portrait).

Benny's archetype is in; his model (the bucket hat is not a hat shape the ped builder has yet) and
portrait are still to make.

## Voice (later)

Lines are bubbles only for now, timed by length. When voices come, each line gets a clip id and the
bubble waits for the clip instead of the timer (the talk bubbles already work that way for phone
calls). Nothing in the mission files has to change except adding the clip ids.

## Multiplayer

Whoever walks into the marker hosts it; other players within 30 m who haven't passed it are in it
too. Panels and scenes wait for all of them (or time out). Everyone in it is paid and has it marked
passed. The host leaving or dying fails it; anyone else dropping out leaves it running.
