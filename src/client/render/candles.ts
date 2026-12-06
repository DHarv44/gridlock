// The choir's candles (server kids/choir.ts, PF.candle): each caroling kid holds a lit candle in both
// hands in front of them, a white candle in a paper drip guard with a little flame that flickers.
// Light for the cost of a couple of lights, whatever the size of the group: the nearest group's
// kids share two warm point lights (one each half of the line), off by day; each flame glows.
import * as THREE from 'three';
import { EK, PF } from '../../shared/protocol';
import { groundAt } from '../../shared/world/terrain';
import type { EntityStore } from '../net/entities';
import type { ParticleLayer } from './particles';
import type { PedView } from './pedMesh';

const waxGeo = new THREE.CylinderGeometry(0.028, 0.03, 0.17, 8);
const guardGeo = new THREE.CylinderGeometry(0.065, 0.045, 0.012, 10);
const flameGeo = new THREE.ConeGeometry(0.02, 0.07, 6);
const waxMat = new THREE.MeshLambertMaterial({ color: '#f4efe2' });
const guardMat = new THREE.MeshLambertMaterial({ color: '#d84a3c' });
const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd27a' });

/** The candle in both hands (shown while caroling, `s` the figure's scale), made the first time it's wanted. */
export function holdCandle(v: PedView, on: boolean, s: number, t: number): void {
  if (!on) { if (v.candle) v.candle.visible = false; return; }
  if (!v.candle) {
    const g = new THREE.Group();
    const wax = new THREE.Mesh(waxGeo, waxMat), guard = new THREE.Mesh(guardGeo, guardMat), flame = new THREE.Mesh(flameGeo, flameMat);
    wax.position.y = 0.06;
    guard.position.y = 0.0;
    flame.position.y = 0.06 + 0.085 + 0.035;
    flame.name = 'flame';
    g.add(wax, guard, flame);
    g.scale.setScalar(s);
    g.position.set(0.3 * s, 0.98 * s, 0);
    v.body.add(g);
    v.candle = g;
  }
  v.candle.visible = true;
  // The flame flickers (each kid's out of step with the rest).
  const f = v.candle.getObjectByName('flame')!, k = 1 + 0.18 * Math.sin(t * 17 + v.phase * 5) * Math.sin(t * 7.3 + v.phase);
  f.scale.set(1, k, 1);
}

/** Holding it: both forearms up in front, hands together round it at the chest (the legs walk on). */
export function holdingCandle(v: PedView): void {
  v.armL.rotation.set(-0.42, 0, 0.55); v.armR.rotation.set(0.42, 0, 0.55);
  v.foreL.rotation.z = v.foreR.rotation.z = 1.35;
}

/** How far off (m) candles are lit and glow; the lights' reach (m) and brightness; the flame's
 *  height in a kid's hands (m). */
const SEEN = 90, REACH = 9, BRIGHT = 5, FLAME_H = 0.86;

export class CandleLights {
  /** Always in the scene (off when there's no candle near) so nothing recompiles. */
  private lights = [new THREE.PointLight('#ffb15a', 0, REACH, 2), new THREE.PointLight('#ffb15a', 0, REACH, 2)];

  constructor(scene: THREE.Scene) { for (const l of this.lights) scene.add(l); }

  /** Each frame, before the glow layer is drawn: `night` 0 (day) to 1. */
  update(store: EntityStore, glow: ParticleLayer, at: { x: number; y: number } | null | undefined, night: number): void {
    for (const l of this.lights) l.intensity = 0;
    if (!at) return;
    const lit = THREE.MathUtils.smoothstep(night, 0.02, 0.25);
    const held: { x: number; y: number }[] = [];
    for (const e of store.all.values()) {
      if (e.kind !== EK.Ped || !(e.data[6] & PF.candle) || Math.hypot(e.x - at.x, e.y - at.y) > SEEN) continue;
      const x = e.x + Math.cos(e.angle) * 0.25, y = e.y + Math.sin(e.angle) * 0.25;
      held.push({ x, y });
      glow.put(x, y, FLAME_H + 0.04, 0.32, 1, 0, 1, 0.78, 0.4, 0.25 + 0.45 * lit);
    }
    if (!held.length || lit <= 0) return;
    // The nearest group (within a few meters of the nearest candle), split in two along the line.
    const near = held.reduce((a, b) => (Math.hypot(b.x - at.x, b.y - at.y) < Math.hypot(a.x - at.x, a.y - at.y) ? b : a));
    const group = held.filter((h) => Math.hypot(h.x - near.x, h.y - near.y) < 8).sort((a, b) => a.x + a.y * 0.37 - (b.x + b.y * 0.37));
    const halves = group.length > 2 ? [group.slice(0, group.length >> 1), group.slice(group.length >> 1)] : [group];
    const t = performance.now();
    halves.forEach((h, i) => {
      const x = h.reduce((s, p) => s + p.x, 0) / h.length, y = h.reduce((s, p) => s + p.y, 0) / h.length;
      const flicker = 0.85 + 0.15 * Math.sin(t / (61 + i * 13)) * Math.sin(t / (173 + i * 29));
      this.lights[i].position.set(x, groundAt(x, y) + FLAME_H + 0.3, y);
      this.lights[i].intensity = BRIGHT * lit * flicker * Math.min(1.6, 0.6 + h.length * 0.25);
    });
  }
}
