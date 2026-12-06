# WIP: fixes/driver-arm-arc (Worker C)

Delete this file in the READY commit.

**Goal** (docs/PLAN.md, the user 2026-12-06):
- The driver's arm is out of the window only while shooting. It goes back in a random 0.75-1.5 s after the last shot, and everyone sees it.
- The driver's arc runs from ahead to about 95°.

**Done:**
- Server:
  - combat/fire.ts sets `p.armUntil` on each shot fired at the wheel, using ARM_HOLD from shared/sim/leanOut.ts.
  - snapshot.ts sends the driver while armUntil + ARM_IN (0.6 s), with PF.aim set only while it's out.
  - factory unseatPed clears armUntil.
- Client: render/worldView.ts ride() puts the driver's arm out only on PF.aim, your own included.
- Arc: RULES.windowArc 1.92 → 1.66 (packs/defaults.ts).
- Tests: scripts/lean-out.ts has new checks, and they pass.
- Browser: aiming alone keeps the arm in; one shot puts it out for about a second, then it comes back in.
- Changelog: id 0, "Arm out only to shoot".

**Next:**
1. Check test:changed (log in T:/Dev/gridlock-logs/2026-12-06/driver-arm-tests.log).
2. Merge origin/staging.
3. Revert .claude/launch.json.
4. Delete this file, commit, push, send READY.

**Note:** scripts/drive.ts doesn't load on staging (it imports three's draco wasm). That's pre-existing, and the script isn't in the manifest.
