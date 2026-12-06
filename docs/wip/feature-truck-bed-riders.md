# WIP: feature/truck-bed-riders (Worker C)

Delete this file in the READY commit.

## Goal (docs/SPRINT.md queue 26)
When a pickup's cab is full, more players who get in ride in the bed, sitting down, seen by
everyone. They shoot from the bed by the passenger lean-out rules. Also folded in: front-labels'
90 s walk limit (scripts/front-labels.ts).

## Done
- `VehicleSpec.bed` (packs/types.ts): open seats after the cab's `seats` (hips x/y/z and facing).
  The Haymaker Pickup (universes/bayhaven/vehicles.ts) has 4, two a side on the wheel wells,
  facing in.
- `src/shared/sim/truckBed.ts` holds cabSeats, seatCount, bedSpot and exposed.
- Server:
  - spawnVehicle and hitching size the seat array with seatCount.
  - `freeSeat(v, from, bed=false)` is cab-only by default, so NPCs never take the bed.
  - players.ts toggleVehicle: with a player at the wheel, the cab fills first, then the bed.
  - fire.ts and contacts.ts: exposed() seats take open-top odds and damage.
- Shared leanOut.ts:
  - seatHips returns the bed spot;
  - the sill of an exposed seat is seat.z + 0.12 (kneel up over the side rail).
- Client:
  - carEye eyePoint has bed eyes;
  - seated.ts places bed riders at their spot facing in, legs shown, still drawn while their ped
    row is sent but not leaning (WorldView.leaning);
  - leanOut.ts leanPed turns from the bed facing toward the aim.
- scripts/truck-bed.ts: 12 checks, all pass. It's in the test manifest.
- front-labels:
  - the 90 s cap is replaced by a stall check (fails only after 30 s on one screen);
  - the roadmap progress rows' sub is now just "Update N", with the line moved onto the
    update's card.
- Changelog entry id 0, "Ride in the back of a pickup".
- Browser-checked with 4 bots filling the cab and me in bed seat 4: seen seated from outside,
  leaning over the right rail when aiming right, first person over the cab roof.

## Next
1. Confirm the reruns pass: front-labels against a running server
   (`npx tsx scripts/front-labels.ts http://localhost:<port>/?mute`), then `npm run test:changed`.
2. Report these front-labels findings to the coordinator; they're other people's screens, not
   this item:
   - the title menu scrolls with an invite row at 800x600 and on the phone;
   - "Action: get in/out, talk, shops, property" is cut off at 1024x700 (Controls, #418).
3. Merge origin/staging. PROTOCOL is unchanged by this branch, so no bump is needed. The changelog
   stays id 0 at the top.
4. Revert .claude/launch.json if it has a "gridlock-c" entry. Check that
   `git diff --stat origin/staging...HEAD` equals the same with `--ignore-cr-at-eol`. Delete this
   file, commit, push, then send READY to the integrator with a one-line copy to the coordinator.

## Gotchas
- Pickups have 4 cab seats (from `car`), so it takes driver + 3 before anyone goes in the bed.
  A room holds 6 players at most.
- Edit project code with the Edit tool only (no sed or Python edit scripts).
