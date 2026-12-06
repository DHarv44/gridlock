# fixes/fp-driver-camera (Worker C, SPRINT queue 42)

Goal: first person in a vehicle like first person on foot (eye just in front of the face, own head
and body not drawn, the on-foot FOV), passengers fully drawn, and vehicle interiors back: seats, dash
and wheel seen through the glass from outside too (what #406 dropped). Last item before stopping.

Done (WIP):
- game/viewMode.ts: the seat eye moved from 0.22 m behind the eye point to 0.02 m ahead of it
  (SEAT_AHEAD); the seat's own `wide` lens dropped, so the FOV setting applies as on foot.
- render/seated.ts: your own sitter in first person hides head and torso and legs; your hands stay
  on the wheel.
- render/cabinView.ts: Cabin.outside (interior and steer parts) shown from outside when the car has
  people drawn in it within SEATED_NEAR (worldView passes `seen`).

Next: browser check (car, pickup, box truck, bike, bus, boat, heli, bed riders, passengers),
before/after shots in T:\Dev\gridlock-logs\2026-12-06\fpcam\, changelog id 0, merge staging, READY.

Gotchas: the browser rig is in the session scratchpad (devc.mjs, port 5249). Use `cheat car <id>`,
then teleport next to it and press enter (BTN 32). Raycaster hits invisible meshes, so filter by
visibility.
