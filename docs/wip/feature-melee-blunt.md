# WIP: feature/melee-blunt (SPRINT 37)

Handoff for whoever continues this branch. Delete this file in the same commit as the next READY
merge, so it never reaches staging.

**Paused.** The user froze new tasking on 2026-12-06. Slice 2 went READY at 9615dbc5, and the
integrator was asked to merge that exact sha (this file comes after it). Don't start slice 4 until
the coordinator says to resume.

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

- **Slice 1** (merged, changelog 423, PROTOCOL 71):
  - server-timed swings;
  - the arc sweep, reach, walls and cleave;
  - light and heavy swings, and the reactions;
  - the pipe, crowbar, club and nightstick.
- **Slice 3** (merged, changelog 426): the animations (meleePose, fpSwing, keyframes).
- **Slice 2** (READY at 9615dbc5, changelog 433, PROTOCOL 75): guard, block and break; the dodge;
  the soft lock; guard poses; the client's blocked-hit reaction; the `scripts/melee-guard.ts` check.

## Remaining

1. **Slice 4: NPCs and police with melee weapons.**
   - Spacing and circling; a telegraphed wind-up.
   - At most 2 swinging at once in a group.
   - `heavyWish` for heavy swings (the server already honors it).
   - The police nightstick in their loadout. Nothing hands it out yet, and the integrator took it
     out of changelogs 423 and 426. Mention it in this slice's changelog.
   - Block and dodge by archetype: set `guardWish` (server combat/meleeGuard.ts). An NPC's
     `PF.sight` is set from `trigger` (snapshot.ts line 78), so a fighting NPC already shows the
     guard pose between swings. Consider sending `guardWish` there too.
2. **Recorded sounds.** CC0, from Freesound only. List the exact files and sizes to the user and
   get their OK before downloading. Put ids and licenses in ASSETS.md. Keep them quiet in the mix.
   No synthesized sounds. Today every hitSound is 'punch', and the whoosh is 'swing'/'slash'. A
   block has no sound of its own yet: it plays the weapon's hit sound.

## Gotchas

- `heldStats(h)` returns a copy, so `WEAPONS.indexOf(spec)` gives -1. Pass the index: `melee(w, p,
  spec, aim, wi)`.
- New weapons must be appended. Weapon indices go on the wire and into saves.
- Keyframe rows (meleePose, fpSwing) follow `blowProgress`: LOADED 0.28, contact around 0.46,
  THROUGH 0.6. Both ends must equal the rest pose (melee-pose checks this).
- First person: the view's edge is close at short range. Keep the hands' x within about 0.2 at
  z -0.35, or the weapon leaves the view.
- Checks that punch must play each swing out (loop while `me.swing`). See melee.ts and combat-ai.ts.
- A bat's arc covers a mark well to the side anyway. To test the soft lock, read `me.swing.dir`
  rather than damage (see melee-guard.ts).
- In third person, a swing started from a guard snaps to the rest pose at the start of the blow.
  The keys start at rest. First person blends out of the guard.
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
    npm run test:changed   (long: run it in the background)
