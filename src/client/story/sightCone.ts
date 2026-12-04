// What someone watching in a story mission can see (server story/verbs/guard.ts `watch`): a faint fan
// on the ground from where they stand, turning as they look about, so sneaking past is fair. The
// server sends the sweep once; the fan follows it on the client's own clock.
import * as THREE from 'three';
import type { S2C } from '../../shared/protocol';
import { groundAt } from '../../shared/world/terrain';

type Sight = Extract<S2C, { t: 'storySight' }>;

export class SightCone {
  private mesh: THREE.Mesh | null = null;
  private sight: Sight | null = null;
  private t = 0;

  constructor(private scene: THREE.Scene, private locate: (ped: number) => { x: number; y: number } | null) {}

  set(m: Sight): void {
    this.clear();
    if (!m.ped) return;
    this.sight = m;
    this.t = m.at ?? 0;
    const cone = m.cone ?? 1.6;
    // A fan in the ground plane (x, z), centered on +x: turned to face each frame.
    const geo = new THREE.CircleGeometry(m.range ?? 18, 24, -cone / 2, cone);
    geo.rotateX(Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffd8a0', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.renderOrder = 2;
    this.scene.add(this.mesh);
  }

  update(dt: number): void {
    const s = this.sight, mesh = this.mesh;
    if (!s || !mesh) return;
    this.t += dt;
    const at = this.locate(s.ped);
    mesh.visible = !!at;
    if (!at) return;
    const face = (s.face ?? 0) + (s.sweep ?? 0) * Math.sin((this.t / (s.period ?? 8)) * Math.PI * 2);
    mesh.position.set(at.x, groundAt(at.x, at.y) + 0.06, at.y);
    mesh.rotation.y = -face;
  }

  private clear(): void {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      (this.mesh.material as THREE.Material).dispose();
    }
    this.mesh = null;
    this.sight = null;
  }
}
