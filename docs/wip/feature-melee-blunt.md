# WIP: feature/melee-blunt (SPRINT 37)

Handoff for whoever continues this branch. Delete this file in the same commit as the next READY
merge, so it never reaches staging.

## Goal

The user's words were "game play with blunt objects is terrible... fix it up" and "the animation of
mele weapons suck". The coordinator's brief asks for:
- a wind-up, swing and recovery for each weapon weight;
- hits along the arc with honest reach;
- hit-stop and reactions that everyone sees;
- light and heavy swings;
- blocking, a dodge, and a soft lock on foot;
- NPCs and police fighting with these weapons;
- good first- and third-person animations.

System docs: `docs/MELEE.md`. My findings and the plan: notes folder,
`workerD-melee-blunt-findings.md`.

## Done (merged or READY)

- **Slice 1** (merged to staging, changelog 423, PROTOCOL 71):
  - server-timed swings (`server/game/combat/melee.ts`, `shared/meleeSwing.ts`);
  - arc sweep, reach, walls, cleave;
  - light (tap) and heavy (hold) swings; flinch, stagger and knockdown reactions;
  - the Swing and Hit events with their timelines;
  - the pipe, crowbar, club and nightstick, appended to the WEAPONS list.
- **Slice 3**, the animations: READY at 0d1c859d. The integrator was asked to merge that exact sha,
  not the tip, which carries this file. The integrator picks the changelog id at merge. It covers:
  - `render/meleePose.ts` (third-person body and weapon keys);
  - `render/fpSwing.ts` (first person);
  - `render/keyframes.ts` (the smooth key sampler);
  - `grownProgress` in meleeSwing;
  - the `scripts/melee-pose.ts` check.

## Next

1. **Slice 2: block, dodge, soft lock.**
   - Aim held with a melee weapon is a guard. It cuts damage and turns a light hit into a flinch;
     a heavy hit breaks it (stagger).
   - Jump while guarding is a dodge: a short sidestep or backstep with a few frames where you can't
     be hit.
   - On foot with a melee weapon, aim eases toward the nearest target ahead, inside the reach and
     the arc.
   - This needs a PROTOCOL bump: a guard flag on the ped, and FX for a block and a dodge. Add a
     guard pose to meleePose, and checks in a new `scripts/melee-guard.ts`.
2. **Recorded sounds.** CC0, from Freesound only. List the exact files and sizes to the user and
   get their OK before downloading. Put ids and licenses in ASSETS.md. Keep them quiet in the mix.
   No synthesized sounds. Today every hitSound is 'punch' and the whoosh is 'swing'/'slash'.
3. **Slice 4: NPCs and police.**
   - Spacing and circling; a telegraphed wind-up.
   - At most 2 swinging at once in a group.
   - `heavyWish` for heavy swings (the server already honors it).
   - The police nightstick in their loadout. Nothing hands it out yet: the integrator took it out
     of changelog 423. Mention it in this slice's changelog.
   - Block and dodge by archetype.

## Gotchas

- `heldStats(h)` returns a copy, so `WEAPONS.indexOf(spec)` gives -1. Pass the index: `melee(w, p,
  spec, aim, wi)`.
- New weapons must be appended. Weapon indices go on the wire and into saves.
- Keyframe rows (meleePose, fpSwing) follow `blowProgress`: LOADED 0.28, contact around 0.46,
  THROUGH 0.6. Both ends must equal the rest pose (melee-pose checks this).
- First person: the view's edge is close at short range. Keep the hands' x within about 0.2 at
  z -0.35, or the weapon leaves the view.
- Checks that punch must play each swing out (loop while `me.swing`). See melee.ts and combat-ai.ts.
- The hedges check "gas held, a car pushes slowly through" also fails on plain staging. It isn't
  ours.
- Browser look: use a temporary .claude/launch.json with wd-server on 5238 (GRIDLOCK_DATA
  data-smoke/wd-preview) and wd-client on vite 5239. Revert it before committing.
  - `cheat gun <id>` fails when the gear is full, so use a fresh `?play=Name`.
  - To freeze a pose: in the watcher's tab, call `__game.view.swing(pid, {windUp:140,active:160,
    recovery:200}, 1, heavy)`, then set `view.peds.get(pid).swingT`.

## Commands

    npx tsc --noEmit -p .
    npx tsx scripts/melee-swing.ts
    npx tsx scripts/melee.ts
    npx tsx scripts/melee-pose.ts
    npx tsx scripts/combat-ai.ts
    node scripts/test-all.mjs --changed origin/staging   (long: run it in the background)
