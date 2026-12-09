# Combat Pass 3: reproducible weapon measurements

Generated with `node --import tsx scripts/weapon-balance.ts --markdown`. Bayhaven, base guns, seed 20261208. No attachments, latency, moving targets, aim assist or cover. Values are provisional design inputs, not playtest approval.

## Perfect-contact lower bounds

100 health, either 0 or 100 armor. Existing armor absorbs all bullet damage before health, including headshots. Every pellet lands on the selected region; this is optimistic, especially for shotguns. Times start at the first shot (a one-shot elimination is 0 seconds), use the existing 30 Hz cooldown and complete reload duration, and exclude equip time. Semiautomatics assume deliberate presses at the earliest valid tick.

| Weapon | Range (m) | Armor | Region | Damage/discharge | Shots | Earliest time (s) |
|---|---:|---:|---|---:|---:|---:|
| Pistol | 5 | 0 | Body | 22.00 | 5 | 1.07 |
| Pistol | 5 | 0 | Head | 44.00 | 3 | 0.53 |
| Pistol | 5 | 0 | Limbs | 14.30 | 7 | 1.60 |
| Pistol | 5 | 100 | Body | 22.00 | 10 | 2.40 |
| Pistol | 5 | 100 | Head | 44.00 | 5 | 1.07 |
| Pistol | 5 | 100 | Limbs | 14.30 | 14 | 3.47 |
| Pistol | 25 | 0 | Body | 22.00 | 5 | 1.07 |
| Pistol | 25 | 0 | Head | 44.00 | 3 | 0.53 |
| Pistol | 25 | 0 | Limbs | 14.30 | 7 | 1.60 |
| Pistol | 25 | 100 | Body | 22.00 | 10 | 2.40 |
| Pistol | 25 | 100 | Head | 44.00 | 5 | 1.07 |
| Pistol | 25 | 100 | Limbs | 14.30 | 14 | 3.47 |
| Pistol | 55 | 0 | Body | 13.20 | 8 | 1.87 |
| Pistol | 55 | 0 | Head | 26.40 | 4 | 0.80 |
| Pistol | 55 | 0 | Limbs | 8.58 | 12 | 2.93 |
| Pistol | 55 | 100 | Body | 13.20 | 16 | 4.93 |
| Pistol | 55 | 100 | Head | 26.40 | 8 | 1.87 |
| Pistol | 55 | 100 | Limbs | 8.58 | 24 | 7.07 |
| Assault Rifle | 5 | 0 | Body | 28.00 | 4 | 0.40 |
| Assault Rifle | 5 | 0 | Head | 50.40 | 2 | 0.13 |
| Assault Rifle | 5 | 0 | Limbs | 19.60 | 6 | 0.67 |
| Assault Rifle | 5 | 100 | Body | 28.00 | 8 | 0.93 |
| Assault Rifle | 5 | 100 | Head | 50.40 | 4 | 0.40 |
| Assault Rifle | 5 | 100 | Limbs | 19.60 | 11 | 1.33 |
| Assault Rifle | 35 | 0 | Body | 28.00 | 4 | 0.40 |
| Assault Rifle | 35 | 0 | Head | 50.40 | 2 | 0.13 |
| Assault Rifle | 35 | 0 | Limbs | 19.60 | 6 | 0.67 |
| Assault Rifle | 35 | 100 | Body | 28.00 | 8 | 0.93 |
| Assault Rifle | 35 | 100 | Head | 50.40 | 4 | 0.40 |
| Assault Rifle | 35 | 100 | Limbs | 19.60 | 11 | 1.33 |
| Assault Rifle | 80 | 0 | Body | 18.20 | 6 | 0.67 |
| Assault Rifle | 80 | 0 | Head | 32.76 | 4 | 0.40 |
| Assault Rifle | 80 | 0 | Limbs | 12.74 | 8 | 0.93 |
| Assault Rifle | 80 | 100 | Body | 18.20 | 11 | 1.33 |
| Assault Rifle | 80 | 100 | Head | 32.76 | 7 | 0.80 |
| Assault Rifle | 80 | 100 | Limbs | 12.74 | 16 | 2.00 |
| Pump Shotgun | 5 | 0 | Body | 112.00 | 1 | 0.00 |
| Pump Shotgun | 5 | 0 | Head | 145.60 | 1 | 0.00 |
| Pump Shotgun | 5 | 0 | Limbs | 72.80 | 2 | 0.87 |
| Pump Shotgun | 5 | 100 | Body | 112.00 | 2 | 0.87 |
| Pump Shotgun | 5 | 100 | Head | 145.60 | 2 | 0.87 |
| Pump Shotgun | 5 | 100 | Limbs | 72.80 | 3 | 1.73 |
| Pump Shotgun | 8 | 0 | Body | 112.00 | 1 | 0.00 |
| Pump Shotgun | 8 | 0 | Head | 145.60 | 1 | 0.00 |
| Pump Shotgun | 8 | 0 | Limbs | 72.80 | 2 | 0.87 |
| Pump Shotgun | 8 | 100 | Body | 112.00 | 2 | 0.87 |
| Pump Shotgun | 8 | 100 | Head | 145.60 | 2 | 0.87 |
| Pump Shotgun | 8 | 100 | Limbs | 72.80 | 3 | 1.73 |
| Pump Shotgun | 28 | 0 | Body | 28.00 | 4 | 2.60 |
| Pump Shotgun | 28 | 0 | Head | 36.40 | 3 | 1.73 |
| Pump Shotgun | 28 | 0 | Limbs | 18.20 | 6 | 4.33 |
| Pump Shotgun | 28 | 100 | Body | 28.00 | 8 | 6.07 |
| Pump Shotgun | 28 | 100 | Head | 36.40 | 6 | 4.33 |
| Pump Shotgun | 28 | 100 | Limbs | 18.20 | 11 | 10.20 |

## Seeded physical first-shot samples

1,000 independent cold, aimed, stationary discharges per row through the actual bullet generator and standing hit proxies. The shot starts at 1.2 m, with horizontal center-mass aim. Real region contact and falloff are applied; misses count as zero. Mean damage is raw damage before armor and overkill clamping. These are not sustained-fire time-to-kill measurements.

| Weapon | Range (m) | Any hit (%) | Mean pellet/bullet contacts | Mean damage | One-shot 100 HP (%) |
|---|---:|---:|---:|---:|---:|
| Pistol | 5 | 100.0 | 1.00 | 22.00 | 0.0 |
| Pistol | 10 | 100.0 | 1.00 | 22.00 | 0.0 |
| Pistol | 20 | 100.0 | 1.00 | 22.00 | 0.0 |
| Pistol | 35 | 100.0 | 1.00 | 19.14 | 0.0 |
| Pistol | 50 | 100.0 | 1.00 | 14.74 | 0.0 |
| Assault Rifle | 5 | 100.0 | 1.00 | 28.00 | 0.0 |
| Assault Rifle | 10 | 100.0 | 1.00 | 28.00 | 0.0 |
| Assault Rifle | 20 | 100.0 | 1.00 | 28.00 | 0.0 |
| Assault Rifle | 35 | 100.0 | 1.00 | 28.00 | 0.0 |
| Assault Rifle | 50 | 100.0 | 1.00 | 24.79 | 0.0 |
| Pump Shotgun | 5 | 100.0 | 8.00 | 105.82 | 89.0 |
| Pump Shotgun | 10 | 99.9 | 4.21 | 49.89 | 0.2 |
| Pump Shotgun | 20 | 78.3 | 1.30 | 8.81 | 0.0 |

The lab shows observed damaging discharges per target, first-hit-to-outcome time, actual health/armor removed and input-to-server-firing-confirmation delay. Those counters are not total shots-to-kill (misses are not attributed to a target) and the delay is not pure network RTT. Use them alongside human playtests, not as an automatic balance score.
