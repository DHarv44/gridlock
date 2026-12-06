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
- **Slice 3**, the animations (merged to staging, changelog 424). It covers:
  - `render/meleePose.ts` (third-person body and weapon keys);
  - `render/fpSwing.ts` (first person);
  - `render/keyframes.ts` (the smooth key sampler);
  - `grownProgress` in meleeSwing;
  - the `scripts/melee-pose.ts` check.
- **Slice 2**, block, dodge and the soft lock: done and checked. The READY merge is next. See the
  "Guard, dodge and soft lock" section in docs/MELEE.md. It covers:
  - the server: `combat/meleeGuard.ts`, used in melee.ts landBlow and the sweep;
  - the dodge: `MOVE.dodge` in parkour, planned by server and prediction alike;
  - the guard poses: weaponPose (3p), `fistGuard` in meleePose, `fpGuard` in fpSwing;
  - the client's blocked hit: meleeHit `blocked()`;
  - PROTOCOL 73 (staging was 72);
  - the `scripts/melee-guard.ts` check.
  - Screenshots in the notes folder: `workerD-melee-guard-*`.

## Next

1. **Slice 2 READY.** Merge origin/staging and add a changelog entry (the integrator picks the
   id). Run tsc and `test:changed`. Delete this file in that commit, then send READY.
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
  - Background tabs don't send input, so another tab's Aim never reaches the server. To see a
    guard, override that ped's `store.all.get(id).data` in the watcher's tab with a getter that
    ORs in `PF.sight|PF.aim` (524292).
  - Use `g.ui('view')` to cycle to 'first' for a close look without your own body in the way.
  - Editing client code reloads both tabs: redo the tp and the overrides afterward.

## Commands

    npx tsc --noEmit -p .
    npx tsx scripts/melee-swing.ts
    npx tsx scripts/melee.ts
    npx tsx scripts/melee-pose.ts
    npx tsx scripts/melee-guard.ts
    npx tsx scripts/combat-ai.ts
    npx tsx scripts/parkour.ts
    node scripts/test-all.mjs --changed origin/staging   (long: run it in the background)
