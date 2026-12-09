// Opt-in development display. The local combat lab enables it; ordinary production rooms do not.
import * as THREE from 'three';
import { FX } from '../../shared/protocol';
import { pedVolumes } from '../../shared/sim/hitRegions';
import { groundOf, floorOf } from '../../shared/world/levels';
import { heightAt } from '../../shared/world/ways';
import type { Box2 } from '../../shared/world/shapes';
import type { StaticWorld } from '../../shared/world/collision';
import type { EntityStore } from '../net/entities';
import { viewShotTargets } from '../game/shotTargets';
import type { OwnState } from './worldView';

export class CombatDebug {
  enabled = import.meta.env.DEV && new URLSearchParams(location.search).has('combatDebug');
  private group = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private cylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
  private materials = [0xffffff, 0xffdd55, 0x55ddff, 0xdd88ff].map(color => new THREE.MeshBasicMaterial({ color, wireframe: true, depthTest: true }));
  private pool: THREE.Mesh[] = [];
  private lane = new THREE.Group();
  private laneMaterial = new THREE.MeshStandardMaterial({ color: 0x687b88, roughness: 0.9 });
  private hud = document.createElement('pre');
  private points = new Float32Array(6);
  private lineGeometry = new THREE.BufferGeometry();
  private lineMaterial = new THREE.LineBasicMaterial({ color: 0xff8844, depthTest: true });
  private line: THREE.Line;
  private shotUntil = 0;
  metrics = '';
  private result = 'No shot yet';

  constructor(scene: THREE.Scene, private statics: StaticWorld, private store: EntityStore) {
    this.hud.className = 'combat-debug'; document.body.appendChild(this.hud);
    this.lineGeometry.setAttribute('position', new THREE.BufferAttribute(this.points, 3));
    this.line = new THREE.Line(this.lineGeometry, this.lineMaterial); this.line.frustumCulled = false;
    scene.add(this.group, this.lane, this.line);
    this.frame(null);
  }
  setLab(boxes: Box2[]): void {
    this.enabled = true; this.lane.clear();
    for (const b of boxes.slice(0, 64)) {
      const mesh = new THREE.Mesh(this.box, this.laneMaterial), bottom = b.z0 ?? 0;
      mesh.position.set((b.x0 + b.x1) / 2, bottom + (b.h - bottom) / 2, (b.y0 + b.y1) / 2);
      mesh.scale.set(b.x1 - b.x0, b.h - bottom, b.y1 - b.y0);
      mesh.castShadow = mesh.receiveShadow = true; this.lane.add(mesh);
    }
  }
  receive(events: number[][], me: number): void {
    if (!this.enabled) return;
    for (const e of events) {
      if (e[0] !== FX.Shot || e[7] !== me) continue;
      const a = groundOf(e[1], e[2]), b = groundOf(e[3], e[4]);
      this.points.set([a.x, heightAt(e[1], e[2]) + (e[9] ?? 1.2), a.y, b.x, heightAt(e[3], e[4]) + (e[8] ?? 1.2), b.y]);
      this.lineGeometry.attributes.position.needsUpdate = true; this.shotUntil = performance.now() + 1800;
      this.result = `Server: victim ${e[10] || '—'} | ${['none', 'head', 'body', 'extremity'][e[11] ?? 0]} | damage ${e[12] ?? 0} | rewind ${e[15] ?? 0}ms`;
    }
  }
  frame(own: OwnState | null): void {
    this.group.visible = this.enabled; this.hud.hidden = !this.enabled;
    this.line.visible = this.enabled && performance.now() < this.shotUntil;
    if (!this.enabled) return;
    let used = 0, actors = 0;
    if (own) for (const t of viewShotTargets(this.store, this.statics, own.pid)) {
      if (t.kind !== 'ped' || floorOf(t.pose.x) !== floorOf(own.x) || Math.hypot(t.pose.x - own.x, t.pose.y - own.y) > 40 || actors++ >= 24) continue;
      const g = groundOf(t.pose.x, t.pose.y), height = heightAt(t.pose.x, t.pose.y) - this.statics.groundAt(t.pose.x, t.pose.y);
      pedVolumes(t.pose, v => {
        const m = this.pool[used] ?? new THREE.Mesh();
        if (!this.pool[used]) { this.pool.push(m); this.group.add(m); }
        used++; m.visible = true; m.material = this.materials[v.region];
        m.geometry = v.shape === 'box' ? this.box : this.cylinder;
        m.position.set(g.x + v.x - t.pose.x, height + (v.bottom + v.top) / 2, g.y + v.y - t.pose.y);
        m.rotation.set(0, v.shape === 'box' ? -v.angle : 0, 0);
        m.scale.set(v.shape === 'box' ? v.hl * 2 : v.r, v.top - v.bottom, v.shape === 'box' ? v.hw * 2 : v.r);
      });
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i].visible = false;
    const pose = own?.pose;
    this.hud.textContent = this.metrics + "\n" +  `COMBAT LAB / DEBUG • local poses, server impact\nGold: head  Cyan: torso  Purple: limbs\n${this.result}\nCrouch ${pose?.crouch.toFixed(2) ?? '0'} | Lean ${pose?.side.toFixed(2) ?? '0'}m\nCtrl toggle crouch • C shelter • V head / B legs (top view) • \\ change view\nClick the world for mouse look • Esc menu • I inventory\nWireframes show gameplay proxies, not animated bones.`;
  }
  dispose(): void {
    this.group.removeFromParent(); this.lane.removeFromParent(); this.line.removeFromParent(); this.hud.remove();
    this.box.dispose(); this.cylinder.dispose(); this.materials.forEach(m => m.dispose());
    this.laneMaterial.dispose(); this.lineMaterial.dispose(); this.lineGeometry.dispose();
  }
}
