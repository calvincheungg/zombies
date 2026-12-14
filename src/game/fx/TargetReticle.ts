import * as THREE from 'three';
import { RENDER_SCALE } from '../config';

/** A rotating crimson ring with four brackets, drawn on the ground under the current target. */
export class TargetReticle {
  private readonly group = new THREE.Group();
  private readonly material: THREE.MeshBasicMaterial;
  private t = 0;

  constructor(parent: THREE.Object3D) {
    this.material = new THREE.MeshBasicMaterial({
      color: 0xd2283f,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 40), this.material);
    ring.rotation.x = -Math.PI / 2;
    this.group.add(ring);
    for (let k = 0; k < 4; k++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (k * Math.PI) / 2 + Math.PI / 4;
      const bracket = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.22, 8, 1, -0.3, 0.6), this.material);
      bracket.rotation.x = -Math.PI / 2;
      pivot.add(bracket);
      this.group.add(pivot);
    }
    this.group.visible = false;
    this.group.renderOrder = 5;
    parent.add(this.group);
  }

  /** `radiusWorld` sizes the ring to the target. Pass null to hide. */
  update(dtSec: number, target: { x: number; y: number; radiusWorld: number; locked: boolean } | null): void {
    if (!target) {
      this.group.visible = false;
      return;
    }
    this.t += dtSec;
    this.group.visible = true;
    const r = target.radiusWorld * RENDER_SCALE * 1.25;
    const pulse = 1 + Math.sin(this.t * 8) * 0.05;
    this.group.position.set(target.x * RENDER_SCALE, 0.04, target.y * RENDER_SCALE);
    this.group.scale.setScalar(r * pulse);
    this.group.rotation.y = this.t * 1.2;
    // Dimmer while it's only an auto-attack candidate, solid once an attack is committed.
    this.material.opacity = target.locked ? 0.95 : 0.45;
  }
}
