# Story: Bayhaven

The bigger story behind the jobs (milestones H and Q in docs/PLAN.md). Written so every call, text,
cutscene and scripted mission can come from it. The engine never names these people: they're pack
content (content/characters/ holds the cast, their conversations, recordings and reference clips;
content/README.md has the format and content/SCRIPTS.md every line, readable).

Status (2026-12-02): the city, the crews and the first nine cast members are as built. Swiftbox's
part, the new cast and the mission list are a **draft waiting on the user** (docs/PLAN.md Q, "To
decide"). Nothing below is a real company or person.

## The city
Bayhaven is a port town on an island, about two kilometres across, that's been running down for
twenty years. The yards closed, the shipping went to bigger ports, and what's left is split three
ways between crews who each came up from a different community and talk like it:

- **Varrio 22** (green, skull): a Chicano street crew. The Pits and Ashgrove, the two projects, and
  San Isidro, the barrio. Car people: boosting, street racing, chop work. Young, loud, loyal to each
  other and nobody else. Their English slides into Spanish (órale, simón, la neta, la jura, ranfla,
  jale, feria, homie).
- **Local 9** (red, cargo hook): Irish-American union muscle, a haulage and teamsters' local gone
  crooked. Foundry Lane and Tannery Flats, the industrial east: haulage, protection, anything heavy.
  They hate cops more than they hate each other. Working-class Boston Irish talk (the Local, the
  brothers, kid, fella, wicked).
- **Argo 7** (gold, dollar): a Greek-American shipping family. Saltmarsh Docks and Delancey behind
  it. The money: smuggling through their own docks, laundering through the family's businesses.
  Quiet, organised, patient, family first.

## Swiftbox
"Everything. Tonight." Swiftbox is the everything-store: you order it on your phone and a navy van
with an orange band brings it before dark. Nobody in Bayhaven remembers deciding to let it in. It's
just there: the fulfilment centre filling three blocks of the industrial district, four vans always
on their rounds, the couriers in navy polos who never look up, Swiftbox Pay Later on every
checkout, the Local Forecast sponsored by Swiftbox on every station between songs. Half the town
works there at some point. Nobody stays.

What the town sees is a delivery company. What it is, in Bayhaven, is a landlord in waiting.

**Project Tidewater.** Swiftbox wants the waterfront: a deep-water freight terminal and a "last-mile
hub" where Saltmarsh Docks and Pier Nine are now, with a truck road cut through the projects to
reach it. Ships in, vans out, no middlemen. Three crews stand on that land, and Swiftbox doesn't
negotiate with crews. So it doesn't appear at all. Tidewater Land Partners, a shell company, buys
through **Harlan Price**, a developer with a warm face and borrowed money, whose "Bayhaven
Waterfront Renewal" is the only name on the hoardings. Price pays **Det. Ray Kowalski** to point the
police where he's told. And when something needs doing that a cop can't do, Swiftbox's security
contractor, **Halyard**, does it in unmarked navy.

How Tidewater squeezes each crew, which is how each crew's story starts:
- **Local 9** loses its haulage contracts to Swiftbox's own fleet, and Swiftbox fights the union
  drive at the depot. Declan's number two, Danny, has already been bought.
- **Varrio 22** gets eviction notices: the Pits are "condemned" for the truck road. Rents in San
  Isidro double in a year.
- **Argo 7** finds its shipments coming in light and its harbour pilots refusing the family's ships:
  someone is making the docks too expensive to keep.

The plan is to let the crews tear each other apart over the shrinking pie, let Kowalski's task
force sweep up, and buy the empty land for nothing.

## The cast
Each person has one voice (a Chatterbox reference made with voice_ref) and a way of talking. Lines
are written to be read aloud: plain words, the person's rhythm in the punctuation, no stage
directions. Built: the first nine. New (draft): the last five.

| Who | Side | Voice (reference) | How they talk |
|---|---|---|---|
| **Benny Lutz** | fence at the Ironworks chop shop | `benny` (am_puck) | Fast, friendly, a salesman; calls everyone "pal". The first friendly voice. |
| **Nico Reyes** | Varrio 22, runs the crew | `nico` (am_liam) | Young, cocky, quick, Chicano street talk that slides into Spanish when he's excited. Big plans, short fuse, funny when he's winning. |
| **Lupe Reyes** | Varrio 22, Nico's sister, the mechanic | `lupe` (ef_dora) | Dry, careful, the brains; a little Spanish slips out. Cleans up Nico's messes. |
| **Declan Rourke** | Local 9, the boss | `declan` (am_onyx, -2 st) | Old-school Irish-American union boss. Deep, slow, few words. Threatens by understating. |
| **Danny Keogh** | Local 9, Declan's number two | `danny` (am_echo, +1 st) | Southie motor-mouth: wired, talks too much, laughs at his own jokes. Selling Declan out. |
| **Eleni Kouris** | Argo 7, the old man's niece and voice | `eleni` (af_heart) | Polished and controlled, never raises her voice; dry amusement, menace underneath. Family first. |
| **Kostas Andreou** | Argo 7, the old man | `andreou` (em_santa, -2 st) | Old, unhurried, courteous; Greek comes out when he's moved. Calls only when it matters. |
| **Det. Ray Kowalski** | Bayhaven PD, on Price's payroll | `kowalski` (am_michael, -1 st) | Tired, sarcastic, matter-of-fact about the things he does. |
| **Harlan Price** | the developer, Tidewater's local face | `price` (bm_fable) | Smooth, warm, British, never says what he means. |
| **Ines Marlow** | Swiftbox VP, runs Project Tidewater | (new) | Calm, upbeat corporate; talks in metrics and "we". Never threatens: she tells you what the numbers say will happen to you. |
| **Grant Calloway** | Swiftbox's founder | (new) | Heard before he's seen: the radio, the ads, a keynote. Boyish, sincere, says "obsessed with the customer". Arrives in person once, for the groundbreaking. |
| **Cole Brandt** | Halyard, Swiftbox's security contractor | (new) | Ex-military, polite, short sentences, calls you by your full name. The one who comes for you. |
| **Tam Okafor** | picker at the Swiftbox depot, organising it | (new) | Tired, funny, angry underneath; talks fast on breaks because breaks are short. The inside line. |
| **Ruth Adair** | reporter, the Bayhaven Courier | (new) | Old-school newsroom: blunt, curious, a smoker's laugh. Pays for what she can print. |

The player is your own character (any name, either voice) who just stepped off the bus, broke. The
story is told to and around you; you answer in your own lines (content/player/player.json), never
a fixed protagonist's.

## The story, in three acts
Missions are numbered act.scene (as in the Bonnie & Clyde design). Each comes from a contact,
starts at a marker with their face on the map, and opens with a short scene. Gang odd jobs from the
payphones and phones carry on between them. Where a mission leaves the island it goes to its own
mission map (see below). Draft, waiting on the user:

**Act 1: Off the bus.** Broke and new in town; the crews try you out; Swiftbox is just scenery.
- 1.1 *Last stop* (Benny): off the bus at Market Street; Benny's call; lift a car, respray it, sell
  it at the Ironworks. The basics, played, not taught.
- 1.2 *Signed for* (Benny): rob a Swiftbox van on its round for a fence's order. Halyard turns up
  faster than the police ever do. First sight of the navy.
- 1.3 *Green light* (Nico): a street race through San Isidro for Nico's pink slip; Lupe fixes what
  you broke.
- 1.4 *Dead freight* (Declan): ride shotgun on a Local 9 haul; it's hijacked halfway, by people who
  knew the route.
- 1.5 *Light cargo* (Eleni): collect a container from Saltmarsh; it's a third empty. Eleni starts
  counting.
- 1.6 *Groundbreaking* (scene): the Courier's front page: "Swiftbox Comes to Bayhaven", Calloway on
  the radio, Price shaking hands under the hoardings.

**Act 2: The squeeze.** The work starts going wrong in ways that aren't accidents.
- 2.1 *Rate card* (Declan): Swiftbox trucks are taking the Local's routes; hit a convoy. Danny tips
  Halyard: ambush.
- 2.2 *Eviction notice* (Nico): a demolition crew with a Halyard escort comes to the Pits. Hold the
  block.
- 2.3 *Manifest* (Eleni): tail a Swiftbox freight truck off the docks, across the bridge to the
  mainland. Mission map: **the Swiftbox Air Hub**. Find Tidewater's name on a crate.
- 2.4 *Favours* (Kowalski): your heat goes away if you plant a gun in a crew's car. Do it, or don't
  and have Kowalski for an enemy.
- 2.5 *On the clock* (Tam): get hired at the depot for a shift. Deliver real parcels (the cover),
  photograph the dispatch office's books on your break, walk out with everyone else.
- 2.6 *The leak* (Declan): prove it's Danny. What happens to him is your call; the Local remembers.
- 2.7 *Front page* (Ruth): get Tam's photos to the Courier alive. Halyard knows they exist.

**Act 3: The waterfront.** Price makes his move.
- 3.1 *Peak season* (scene, then city event): Swiftbox's sale week; vans and drones everywhere,
  Halyard on every corner of the depot.
- 3.2 *Task force* (all crews): Kowalski's sweep starts the war. Survive the night; get your crew's
  people out of the precinct.
- 3.3 *Larkspur Point* (Ruth / your crew): Price's house across the bay (mission map). The deeds,
  the ledger, or Price.
- 3.4 *Last mile* (your crew): Calloway's groundbreaking on the freighter *Constance* moored off
  Pier Nine (mission map). Take Tidewater apart in front of the cameras.

Ending: the crew you stood with longest holds the waterfront and its turf turns friendly to you; the
others don't forget. Siding with Price (2.4, then his offer in 3.2) is possible. He's very
generous. Right up to the end.

## Mission maps
Bayhaven stays the one open map. Some missions leave it, the GTA way: marker, a scene of the drive
out, a small mission-only map, a scene back (docs/PLAN.md Q6). Drafts:
- **The Swiftbox Air Hub**: the mainland airfield, cargo jets, sorting halls with conveyor lines and
  robot carts, a perimeter fence. (2.3; heists later.)
- **Larkspur Point**: Price's gated house on the bluff across the bay, a private dock, guards. (3.3)
- **The Constance**: a container ship's deck and holds, reached by boat. (3.4)
- **County Road 9**: a stretch of highway on the mainland for convoy jobs (the city itself keeps no
  highways, by the user's call).

## How it's told
Cutscenes are in-engine and top-down, short, and only for turns in the story; everything else is
played. Four kinds (docs/PLAN.md Q4):
- **Scenes**: the camera takes over (framing, a slow pan, a push in), letterbox bars, the cast as
  real people in the world walking to their marks and talking in voiced comic bubbles.
- **Panels**: a beat told in two to four comic panels, each a still from the game's own camera with
  a caption.
- **The Courier**: the Bayhaven Courier's front page after a big job, a photo from the scene and a
  headline (written by Ruth, mostly).
- **Calls and texts**, as now, and the radio: Linda Live and the news between songs pick up what
  you did.

## Calls (H1, first pass)
A call is a short, natural conversation between the caller and you: one turn per bubble, never
split up, 300 characters at most, and all of it voiced (your turns in the voice you picked for your
character). Nobody explains the game: they talk the way they would, and the job panel and map carry
the rest. A boss's first call runs straight from their introduction into the job. Lines never
assume whether you're a man or a woman. What a line says out loud never depends on the job's details (the
place, the payout): those are on the job panel and the map route. The caller sounds like a payphone
(narrow, analogue, a little hiss) or a cell (wider, a digital edge) by how the call came in, done
live in the browser from one clean recording.

First pass (voiced now): Benny's welcome; each boss's first call; a brief for each kind of job
(hit, torch, steal, courier, turf war) in each boss's voice, two takes on the words each; their
"done" and "you blew it" lines; the cell's "missed call", "busy" and "nothing right now".
