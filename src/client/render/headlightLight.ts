// Headlights lighting what's in front of them (street audit W1): at night at eye level, the cars
// nearest you with their lights on each get a real spotlight from the nose, so a wall, a parked car
// or a person ahead of them lights up as they turn in, not just the beam decal on the road
// (carLights.ts). A few lights, always in the scene (off by day and from above, where the decals
// do the work), so turning them on recompiles nothing; each fades out as it nears the edge of the
// chosen few, so they hand over without popping.
import * as THREE from 'three';
import { atEyeLevel } from './eyeLevel';

/** How many cars get one; how far a car can be to get one (m); the light's reach and strength. */
const LIGHTS = 3, NEAR = 70, REACH = 36, BRIGHT = 160;
/** Where the lamps sit: their height (m), and how far ahead and below the light aims. */
const LAMP_Z = 0.75, AIM = 14, AIM_DROP = 1.6;

interface Car { x: number; y: number; z: number; a: number; nose: number; k: number; d: number }

export class HeadlightLights {
  private spots: THREE.SpotLight[] = [];
  private cars: Car[] = [];
  private cx = 0;
  private cy = 0;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < LIGHTS; i++) {
      const s = new THREE.SpotLight('#fff0d8', 0, REACH, 0.5, 0.55, 1.6);
      s.castShadow = false;
      scene.add(s, s.target);
      this.spots.push(s);
    }
  }

  /** Before the vehicles are drawn: where you are. */
  begin(x: number, y: number): void {
    this.cx = x;
    this.cy = y;
    this.cars.length = 0;
  }

  /** A car with its headlights on at (x, y), its body's floor at `z`, heading `a`, its nose `nose` m
   *  ahead of its middle; `k` how strong its lamps are now (0..1, dusk to dark). */
  offer(x: number, y: number, z: number, a: number, nose: number, k: number): void {
    const d = Math.hypot(x - this.cx, y - this.cy);
    if (d < NEAR) this.cars.push({ x, y, z, a, nose, k, d });
  }

  /** After the vehicles: light the nearest few. */
  end(night: number): void {
    const on = atEyeLevel() && night > 0.05;
    const cars = on ? this.cars.sort((p, q) => p.d - q.d) : [];
    const edge = Math.min(NEAR, cars[LIGHTS]?.d ?? NEAR);
    this.spots.forEach((s, i) => {
      const c = cars[i];
      if (!c) { s.intensity = 0; return; }
      const cs = Math.cos(c.a), sn = Math.sin(c.a);
      const x = c.x + cs * c.nose, y = c.y + sn * c.nose;
      s.position.set(x, c.z + LAMP_Z, y);
      s.target.position.set(x + cs * AIM, c.z + LAMP_Z - AIM_DROP, y + sn * AIM);
      s.target.updateMatrixWorld();
      s.intensity = BRIGHT * c.k * Math.min(1, Math.max(0, (edge - c.d) / 10));
    });
  }
}
