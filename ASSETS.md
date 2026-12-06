# Third-party assets

## Sound effects

All from [Freesound](https://freesound.org), **Creative Commons 0 (public domain) only**, fetched
without an account as each sound's HQ Ogg preview. The method (from GREYLINE):

1. `python -I -X utf8 tools/audio/fs_search.py [key ...]` lists CC0 candidates (nothing downloaded).
2. The user OKs the batch; `python -I -X utf8 tools/audio/fs_fetch.py [key ...]` checks each sound's own
   page says CC0, downloads into `thirdparty/_incoming/freesound/` (quarantine, not committed), rejects
   anything that isn't really Ogg, and writes `manifest.json`.
3. `blender -b --factory-startup -P tools/blender/prep_audio.py -- [keys]` (Blender 5.2)
   trims, cuts and levels them into `src/client/sfx/<key>.ogg` (mono, 48 kHz, RMS -20 dB).
4. A row here per sound. The mix (each voice's gain) is in `src/client/audio/sound.ts`.

Test with the game muted (`?mute`); never play sounds out loud while testing.

### Ledger

| File | Source | Author | License | Date | Used for |
|---|---|---|---|---|---|
| `pistol` | [427592 "9mm pistol shot"](https://freesound.org/s/427592/) | michorvath | CC0 | 2026-11-23 | Pistol |
| `revolver` | [683186 "357 Magnum Revolver Gunshot"](https://freesound.org/s/683186/) | Shark_Anthony | CC0 | 2026-11-23 | Revolver |
| `smg`, `minigun` | [482122 "Clean Machine Gun Burst"](https://freesound.org/s/482122/) | qubodup | CC0 | 2026-11-23 | SMG, minigun, chain gun (one shot cut from the burst) |
| `shotgun` | [427595 "20 gauge shotgun gunshot"](https://freesound.org/s/427595/) | michorvath | CC0 | 2026-11-23 | Shotguns |
| `rifle` | [427596 "AR15 rifle shot"](https://freesound.org/s/427596/) | michorvath | CC0 | 2026-11-23 | Rifles |
| `sniper` | [514228 "Sniper Rifle"](https://freesound.org/s/514228/) | SuperPhat | CC0 | 2026-11-23 | Sniper rifle |
| `flame` | [260554 "Basic Fire whoosh"](https://freesound.org/s/260554/) | LookIMadeAThing | CC0 | 2026-11-23 | Flamethrower |
| `launcher` | [163458 "Grenade Launcher"](https://freesound.org/s/163458/) | LeMudCrab | CC0 | 2026-11-23 | Grenade launcher |
| `rocket` | [521377 "Rocket Launch"](https://freesound.org/s/521377/) | Jarusca | CC0 | 2026-11-23 | Rocket launchers |
| `cannon` | [448002 "cannon.mp3"](https://freesound.org/s/448002/) | Kneeling | CC0 | 2026-11-23 | Tank cannon |
| `punch` | [94778 "Punch_1-2.wav"](https://freesound.org/s/94778/) | taylorsyoung (full username on the page) | CC0 | 2026-11-23 | Fists |
| `swing` | [60013 "Whoosh"](https://freesound.org/s/60013/) | qubodup | CC0 | 2026-11-23 | Bat swing, throws |
| `slash` | [35213 "slashkut.wav"](https://freesound.org/s/35213/) | Abyssmal | CC0 | 2026-11-23 | Knife |
| `boom` | [235968 "Explosion_01.wav"](https://freesound.org/s/235968/) | tommccann | CC0 | 2026-11-23 | Explosions |
| `crash` | [151624 "Clank Car Crash Collision"](https://freesound.org/s/151624/) | qubodup | CC0 | 2026-11-23 | Collisions (sparks) |
| `splash` | [442773 "Big Water Splash"](https://freesound.org/s/442773/) | qubodup | CC0 | 2026-11-23 | Water splashes |
| `horn` | [434878 "Car Honking"](https://freesound.org/s/434878/) | MicktheMicGuy | CC0 | 2026-11-23 | Car horns |
| `siren` | [52906 "police siren.wav"](https://freesound.org/s/52906/) | vlammenos | CC0 | 2026-11-23 | Emergency sirens (a 3.2 s loop of whole wail cycles) |
| `cash` | [209578 "Cash Register Purchase"](https://freesound.org/s/209578/) | Zott820 | CC0 | 2026-11-23 | Money earned |
| `horn_small` | [94868 "small horn.wav"](https://freesound.org/s/94868/) | tm1000 | CC0 | 2026-11-23 | Small cars' and motorcycles' horn |
| `horn_deep` | [450821 "truck pickup horn honk aggressive annoyed various1.wav"](https://freesound.org/s/450821/) | kyles | CC0 | 2026-11-23 | Pickups', SUVs', vans' and muscle cars' horn (first honk) |
| `horn_air` | [131930 "Industrial Air Horn"](https://freesound.org/s/131930/) | mcpable | CC0 | 2026-11-23 | Trucks' air horn |
| `horn_bus` | [451697 "school bus truck int horn honk.flac"](https://freesound.org/s/451697/) | kyles | CC0 | 2026-11-23 | City bus horn |
| `horn_icecream` | [128573 "Ice Cream Truck - \"The Entertainer\""](https://freesound.org/s/128573/) | sndadv | CC0 | 2026-11-23 | Ice cream van's jingle (first 4.5 s) |
| `engine_car` | [269771 "car idle"](https://freesound.org/s/269771/) (2002 Mini Cooper 1.6 gas) | seth-m | CC0 | 2026-11-23 | Ordinary cars' engine loop (replaced 522225, a Peugeot 308 idle that sounded like a diesel truck) |
| `engine_suv` | [369054 "car_idle_ext_loop.wav"](https://freesound.org/s/369054/) (Honda CR-V) | AndrewAlexander | CC0 | 2026-11-23 | SUVs', pickups' and vans' engine loop |
| `engine_sport` | [585215 "Car Engine: Maserati GranTurismo Switch to Sport Mode and Launch"](https://freesound.org/s/585215/) (V8, the idle before the launch) | myeclecticself | CC0 | 2026-11-23 | Sports cars' engine loop |
| `engine_muscle` | [157142 "idle.wav"](https://freesound.org/s/157142/) (1975 Pontiac Firebird) | cr4sht3st | CC0 | 2026-11-23 | Muscle cars', lowriders' and police cruisers' engine loop |
| `phone_ring` | [456433 "Old Rotary Phone Ringing - Western Electric Bell 500 phone"](https://freesound.org/s/456433/) | mycompasstv | CC0 | 2026-11-23 | Ringing payphones (one ring) |
| `engine_diesel` | [128160 "Diesel Truck Idling Front.wav"](https://freesound.org/s/128160/) | ibirdfilm | CC0 | 2026-11-23 | Trucks', buses', the tank's and the ice cream van's engine loop |
| `engine_bike` | [119455 "Motorbike Idling.wav"](https://freesound.org/s/119455/) | lmbubec | CC0 | 2026-11-23 | Motorcycles' engine loop |
| `skid` | [71739 "Chrysler LHS tire squeal 04 (04-25-2009).wav"](https://freesound.org/s/71739/) | audible-edge | CC0 | 2026-11-26 | Tire squeal in slides (a 1.5 s loop from 5.3–7.0 s, the steadiest squeal) |
| `hydrant` | [637125 "WATRFlow_ Fire Hydrant Flushing to street MS RAW 01.wav"](https://freesound.org/s/637125/) | jdr3productions | CC0 | 2026-12-02 | Burst hydrants' gush (a 4.3 s loop, the steadiest stretch of the flow) |
| `amb_city` | [330427 "Downtown LA, Little Tokyo, late night semi distant traffic.wav"](https://freesound.org/s/330427/) | janbezouska | CC0 | 2026-12-02 | Ambience: the city's traffic hum (a 24 s bed, 3 s crossfade, 64 kbps) |
| `amb_suburb` | [518929 "Ambience - Backyard of a suburban street"](https://freesound.org/s/518929/) | khenshom | CC0 | 2026-12-02 | Ambience: yards and quiet streets by day (24 s bed) |
| `amb_night` | [333221 "Night Crickets Back Porch.aiff"](https://freesound.org/s/333221/) | hdfreema | CC0 | 2026-12-02 | Ambience: crickets after dark (20 s bed) |
| `amb_shore` | [352356 "Gentle small waves lapping on shore.wav"](https://freesound.org/s/352356/) | Alex_hears_things | CC0 | 2026-12-02 | Ambience: near open water (24 s bed) |
| `amb_harbour` | [208074 "harbour, seagulls-48k.wav"](https://freesound.org/s/208074/) | Further_Roman | CC0 | 2026-12-02 | Ambience: the docks, gulls (24 s bed) |
| `amb_crowd` | [432331 "Medium Crowd Murmering"](https://freesound.org/s/432331/) | jentlemen | CC0 | 2026-12-02 | Ambience: people close around you (20 s bed) |
| `amb_wind` | [825860 "Desert sand - Dune atmosphere"](https://freesound.org/s/825860/) | Vrymaa | CC0 | 2026-12-02 | Ambience: wind over open ground and up high (20 s bed) |
| `rain_light` | [380651 "Light rain on street.wav"](https://freesound.org/s/380651/) | BonnyOrbit | CC0 | 2026-12-02 | Weather: rain (20 s bed) |
| `rain_heavy` | [56311 "Rain_06.wav"](https://freesound.org/s/56311/) | Q.K. | CC0 | 2026-12-02 | Weather: a storm's downpour (20 s bed) |
| `thunder_close` | [840628 "Closeup Thunder Strike 01"](https://freesound.org/s/840628/) | loganzsound | CC0 | 2026-12-02 | Weather: thunder from a close strike (the crack, 4.5 s) |
| `thunder_far` | [128497 "Distant Thunder.wav"](https://freesound.org/s/128497/) | ecfike | CC0 | 2026-12-02 | Weather: distant thunder rolling (12 s) |
| `ui_move` | [348239 "MECH-KEYBOARD-01.wav"](https://freesound.org/s/348239/) | newagesoup | CC0 | 2026-12-02 | Menus: one mechanical key, moving between rows (0.12 s) |
| `ui_choose` | [278205 "Switch Flip #1"](https://freesound.org/s/278205/) | IanStarGem | CC0 | 2026-12-02 | Menus: a toggle switch flipped, choosing (0.25 s) |
| `ui_back` | [457463 "Small_Flashlight_Click_on_02.wav"](https://freesound.org/s/457463/) | Rudmer_Rotteveel | CC0 | 2026-12-02 | Menus: a small flashlight click, going back (0.15 s) |
| `pool_cue` | [42365 "pool-ball-strike.wav"](https://freesound.org/s/42365/) | mccarthy@bedmas.com | CC0 | 2026-12-03 | Pool: the cue tip on the cue ball (0.35 s) |
| `pool_clack` | [539854 "billiard ball clack"](https://freesound.org/s/539854/) | Za-Games | CC0 | 2026-12-03 | Pool: one ball on another, as loud as the hit (0.18 s) |
| `pool_break` | [204187 "pool_break.wav"](https://freesound.org/s/204187/) | reg7783 | CC0 | 2026-12-03 | Pool: the break into a full rack (0.72 s) |
| `pool_pocket` | [441857 "B_1 pool ball falling.wav"](https://freesound.org/s/441857/) | Yarmonics | CC0 | 2026-12-03 | Pool: a ball dropping into a pocket (0.7 s) |
| `dart_hit` | [62455 "dart hits.wav"](https://freesound.org/s/62455/) | bsumusictech | CC0 | 2026-12-03 | Darts: a dart into the board (the first of the recording's hits, 0.3 s) |
| `door_open` | [400329 "Door_Open.wav"](https://freesound.org/s/400329/) | N-RAZM | CC0 | 2026-12-04 | Doors: the latch going as one swings open (0.49 s) |
| `door_shut` | [266682 "door_close"](https://freesound.org/s/266682/) | wjtaylor | CC0 | 2026-12-04 | Doors: the leaf meeting its frame and latching (0.36 s) |
| `door_rattle` | [321087 "Door Locked"](https://freesound.org/s/321087/) | BenjaminNelan | CC0 | 2026-12-04 | Doors: a locked door's handle tried (0.6 s) |
| `tire_pop` | [843249 "Explosion 3 (Burning Car rec by Ñado)"](https://freesound.org/s/843249/) | qubodup | CC0 | 2026-12-05 | A tire blowing: the bang (0.44 s) |
| `tire_hiss` | [457443 "DEFLATING TYRE"](https://freesound.org/s/457443/) | SamuelGremaud | CC0 | 2026-12-05 | A tire blowing: the air rushing out (the first 1.5 s) |
| `rim_grind` | [385939 "S023_Metal_Rail_Scrape_Mono.wav"](https://freesound.org/s/385939/) | Pól | CC0 | 2026-12-05 | A car on its bare rims: metal grinding on the road (a 2.4 s loop) |
| `rustle` | [106114 "bushmovement.wav"](https://freesound.org/s/106114/) | j1987 | CC0 | 2026-12-06 | Pushing through a hedge on foot (the first 1.2 s) |
| `hedge_break` | [106113 "bushhit.wav"](https://freesound.org/s/106113/) | j1987 | CC0 | 2026-12-06 | A car breaking through a hedge (0.96 s) |
| `kid_cry_a` | [457611 "3-Year-Old crying.WAV"](https://freesound.org/s/457611/) | 20011884 | CC0 | 2026-12-06 | A kid crying (a 3.6 s loop) |
| `kid_cry_b` | [504681 "pleurs_enfant.wav"](https://freesound.org/s/504681/) | Lendewell | CC0 | 2026-12-06 | A kid crying (a 4.3 s loop) |
| `kid_cry_c` | [684941 "Female Child Crying.m4a"](https://freesound.org/s/684941/) | Mpuddler | CC0 | 2026-12-06 | A kid crying (a 3.6 s loop) |
| `kid_scream_a` | [397686 "Little girl screaming.mp3"](https://freesound.org/s/397686/) | piermic | CC0 | 2026-12-06 | A kid screaming (1.7 s) |
| `kid_scream_b` | [428508 "12-Grito niño.wav"](https://freesound.org/s/428508/) | Santiaro99 | CC0 | 2026-12-06 | A kid screaming (0.6 s) |

The kids' five were fetched as the HQ MP3 previews and turned into Ogg with ffmpeg before
prep_audio.py (`GL_SFX_SRC` names the folder they're in).

## Music

The radio stations play the user's own files (made with Suno), not anything sourced here: see README.md.
