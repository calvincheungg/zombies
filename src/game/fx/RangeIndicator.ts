import * as THREE from 'three';
import { PALETTE } from '../art/palette';
import { RENDER_SCALE } from '../config';
import type { Vec2 } from '../math/vec2';

/** A thin ring with a faint fill, showing basic attack range around the player. */
export class RangeIndicator {
  private readonly group = new THREE.Group();
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly fillMat: THREE.MeshBasicMaterial;
  private fade = 0;

  constructor(parent: THREE.Object3D) {
    this.ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.bone, transparent: true, depthWrite: false, fog: false });
    this.fillMat = new THREE.MeshBasicMaterial({ color: PALETTE.moonBlue, transparent: true, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.988, 1, 128), this.ringMat);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), this.fillMat);
    for (const m of [fill, ring]) {
      m.rotation.x = -Math.PI / 2;
      this.group.add(m);
    }
    ring.position.y = 0.025;
    fill.position.y = 0.02;
    this.group.renderOrder = 4;
    this.group.visible = false;
    parent.add(this.group);
  }

  /** `range` in world units. Fades in and out quickly rather than popping. */
  update(dtSec: number, center: Vec2, range: number, visible: boolean): void {
    this.fade = Math.max(0, Math.min(1, this.fade + (visible ? 1 : -1) * dtSec * 10));
    this.group.visible = this.fade > 0;
    if (!this.group.visible) return;
    this.group.position.set(center.x * RENDER_SCALE, 0, center.y * RENDER_SCALE);
    this.group.scale.setScalar(range * RENDER_SCALE);
    this.ringMat.opacity = 0.55 * this.fade;
    this.fillMat.opacity = 0.05 * this.fade;
  }
}
