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

## Guard, dodge and soft lock

Server `combat/meleeGuard.ts`; the numbers are `GUARD` in `shared/meleeSwing.ts`.

- **Guard:** Aim held with a melee weapon (fists too) raises a guard. An NPC uses `guardWish`.
  There's no guard while swinging, rocked, down, mid-move or just after a break. You walk at
  `GUARD.pace` behind it.
  - A light blow from the front (within `GUARD.arc`) is **blocked**: `GUARD.chip` of its damage
    gets through, the one guarding is nudged, and the attacker is knocked back off it for
    `GUARD.recoil` s.
  - A heavy blow **breaks** the guard. It deals `GUARD.breakDamage` of its damage and always
    staggers, never floors. The guard stays down for `GUARD.broken` s.
  - From the side or behind, a guard does nothing.
- **Dodge:** jump while guarding (`MOVE.dodge`, `DODGE` in `shared/sim/parkour.ts`). It's a quick,
  low step along the stick, or backward from where you face. Blows pass through you for its first
  `DODGE.clear` s. Your client predicts it like any other move.
- **Soft lock:** a player's swing turns onto whoever is nearest ahead, within the weapon's reach
  plus `GUARD.lockExtra` and within `GUARD.lockArc` of the aim, with no wall between.

Others see the guard through `PF.sight` (Aim held), so there's no new field.

How each guard looks:
- **Bat:** brought up across the front.
- **One-handed weapon:** raised slanting across.
- **Short blade:** held out low.
- **Fists:** up at the chin.

In first person, a blow lets go of the guard and it comes back up after.

## On the wire

- `FX.Swing`: [3, ped, weapon, heavy, wind-up, active, recovery (ms from now), side].
- `FX.Hit`: [8, attacker, victim, weapon, finisher, reaction, heavy]. Reaction 3 is blocked: a
  smaller flash where the two met, the attacker knocked back, a short pause and no slow beat.

Both go to everyone, keyed by id. Every client poses the swing on the server's timeline
(`blowProgress`: the wind-up draws it back over the first 28% of the pose, `LOADED`, the arc
carries it through to 60%, `THROUGH`, then the follow-through). The whoosh plays as it comes
through. On a hit, everyone in sight sees the hit pause and the flinch or stagger; the camera jolt
and the slow beat are for the two involved.

## How it looks

Keyframed per way of holding, with a light and a heavy shape each, mixed as a swing grows heavy
(`grownProgress` carries a wind-up that grows heavy on from where it was, rather than jumping
back). Keys are sampled along a smooth curve (`render/keyframes.ts`), so a swing keeps its speed
through the arc.

**Third person** (`render/meleePose.ts`): the weapon's path, then the weight under it.
- **Wind-up:** drawn back onto the back foot, the hips and shoulders coiled away from the blow,
  leaning back a little.
- **Through:** the front foot steps in, the body sinks and leans into it, turning through over
  feet that stay planted.
- **After:** wrapped around in the follow-through, then settling back.

Each way of holding swings differently:
- **Bat or club:** both hands on it, flat through the front.
- **One-handed weapon:** a light forehand across, or a heavy overhead chop with the off hand raised
  beside it, the off hand out on guard and pulled back to the hip as it goes through.
- **Short blade:** a thrust.
- **Fists:** a jab, or a hook when heavy.

**First person** (`render/fpSwing.ts`): the same shapes seen from the eye, the bat swept across the
whole view from over the right shoulder to over the left. Your view turns a touch with your own
swing as it comes through.

## Checks

`scripts/melee.ts` (fist fights, stomps, combos), `scripts/melee-swing.ts` (timing, reach, arc,
walls, cleave, heavy, interrupts, the new weapons) and `scripts/melee-pose.ts` (the poses: rest at
both ends, ahead at contact, across the view, heavy coils further).

`scripts/melee-guard.ts` covers:
- block, chip and recoil;
- a break and the guard staying down;
- a guard facing away;
- the dodge, and blows passing through its first moments;
- the soft lock.

## Still to come (SPRINT queue 37)

Slices 1-3 shipped (#423, #426, #434). Slice 4 is parked on the unmerged branch `feature/melee-blunt`;
no one is working on it. It holds:

- Recorded swing and impact sounds (approved by the user, CC0 from Freesound).
- NPCs and police fighting properly with these weapons.
