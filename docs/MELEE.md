# Melee

Fists, blades and blunt weapons (bats, pipes, crowbars, clubs, the nightstick). The server decides
every blow; clients pose and sound it by the same numbers.

## The swing

A press of fire starts a swing (`server/game/combat/melee.ts`), timed by the weapon's swing
(`shared/meleeSwing.ts`: a pack's `swing`, or one worked out from its hold and length).

1. **Wind-up.** The weapon draws back. You can still turn into it, at three quarters of your pace.
   Being rocked by a blow now (a flinch, a stagger or a knockdown) stops the swing: whoever lands
   first wins the exchange.
2. **Active.** The arc sweeps from one side to the other (`arc`, relative to the aim). It lands on
   everyone whose body it passes through within `reach` (from your middle to the tip), in the order
   it reaches them:
   - never through a wall or onto another floor;
   - a weapon with `cleave` (a bat, a pipe, a crowbar, a club) carries on into the next person, for
     60% damage;
   - fists and short blades stop at the first.

   A car where the arc comes through the middle takes the blow too.
3. **Recovery.** You're committed: you face where the blow went, at two thirds of your pace, and
   can't swing again until it's done.

**Light and heavy.** A tap is a light swing. Still holding the trigger a moment in (`HEAVY_HOLD`),
it becomes heavy:
- the wind-up is about twice as long;
- 1.7× the damage, a little more reach and a wider arc;
- a longer recovery.

The server sends the swing again, flagged heavy, so everyone sees it grow. NPCs choose heavy with
`heavyWish`.

**How it rocks them** (`reactionOf`):
- **Knocked down:** a heavy swing with some weight (`heft` 0.3 and up), or a combo's finisher (the
  third blow in a row on the same person).
- **Staggered:** a heavy punch, or anything weighty (`heft` 0.5 and up): shoved back and unable to
  act for the weapon's `stagger`.
- **Flinch:** anything else. They're nudged back for a moment, enough to stop their wind-up.

Fists alternate hands. Someone lying in front of fists gets stomped instead.

## On the wire

- `FX.Swing`: [3, ped, weapon, heavy, wind-up, active, recovery (ms from now), side].
- `FX.Hit`: [8, attacker, victim, weapon, finisher, reaction, heavy].

Both go to everyone, keyed by id. Every client poses the swing on the server's timeline
(`blowProgress`: the wind-up draws it back over the first 28% of the pose, the arc carries it
through to 60%, then the follow-through). The whoosh plays as it comes through. On a hit, everyone
in sight sees the hit pause and the flinch or stagger; the camera jolt and the slow beat are for the
two involved.

## Checks

`scripts/melee.ts` (fist fights, stomps, combos) and `scripts/melee-swing.ts` (timing, reach, arc,
walls, cleave, heavy, interrupts, the new weapons).

## Still to come (SPRINT 37)

- Block and dodge, and a soft lock on foot.
- First- and third-person swing animations in their phases.
- Recorded swing and impact sounds.
- NPCs and police fighting properly with these weapons.
