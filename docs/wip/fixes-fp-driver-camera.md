# fixes/fp-driver-camera (Worker C, SPRINT queue 42)

Goal: first person in a vehicle like first person on foot. None of your own head or body in the
way, the on-foot FOV, and passengers fully drawn. Car interiors are NOT this branch: the user gave
them to Artist 3 (2026-12-06), so seated.ts geometry, cabinGlass.ts and cabinView.ts stay as on
staging.

Done:
- game/viewMode.ts: the seat's own `wide` lens is dropped, so the FOV setting applies as on foot.
  SEAT_BACK stays 0.22: at the eye point itself, a cab-over's camera ends up past its windshield.
- render/seated.ts: your own sitter in first person hides head, torso and legs; your hands stay on
  the wheel or in your lap.
- render/worldView.ts ride(): from your own eyes none of your leaned or arm-out ped is drawn;
  `leaning` is public.
- game/game.ts: fpWeapon (hands and gun, as on foot) is drawn in a vehicle while you lean or put
  your arm out.
- Changelog id 0, "First person at the wheel".
- Checked in the browser: sedan, pickup, box truck, bike and bus; a drive-by; two bot passengers
  (front and back), drawn fully. Shots are in T:\Dev\gridlock-logs\2026-12-06\fpcam\
  (before-*, after-*).

Next: tsc, npm run test:changed, diff stat, READY. Paused for the trailer-homes fixes first
(coordinator, 2026-12-06).

Not checked: boat, helicopter, truck-bed riders.
