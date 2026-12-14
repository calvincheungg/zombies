import * as THREE from 'three';
import { ANCHORS, createModel } from '../art/manifest';
import { CONFIG, RENDER_SCALE } from '../config';
import { MaterialTint } from '../fx/MaterialTint';
import { facingToRotationY, lerp, type Vec2 } from '../math/vec2';
import type { Player } from './Player';

/** Renders the player from simulation state. Reads the entity and never writes it. */
export class PlayerView {
  readonly root: THREE.Object3D;
  readonly lanternAnchor: THREE.Object3D;
  private readonly body: THREE.Object3D;
  readonly muzzleAnchor: THREE.Object3D;
  private readonly tint: MaterialTint;
  private walkPhase = 0;
  private hurt = 0;
  private recoil = 0;
  private moveBlend = 0;
  /** Interpolated position this frame (world units). */
  renderPos: Vec2;

  constructor(player: Player) {
    this.root = createModel('player');
    this.lanternAnchor = this.root.getObjectByName(ANCHORS.lantern) ?? this.root;
    this.body = this.root.getObjectByName(ANCHORS.body) ?? this.root;
    this.muzzleAnchor = this.root.getObjectByName(ANCHORS.muzzle) ?? this.root;
    this.tint = new MaterialTint(this.root);
    this.renderPos = player.pos;
  }

  sync(player: Player, alpha: number, dtSec: number): void {
    this.renderPos = lerp(player.prevPos, player.pos, alpha);
    this.root.position.set(this.renderPos.x * RENDER_SCALE, 0, this.renderPos.y * RENDER_SCALE);
    // Turning is instant: snap to the simulation's facing rather than interpolating.
    this.root.rotation.y = facingToRotationY(player.facing);

    const moving = player.prevPos.x !== player.pos.x || player.prevPos.y !== player.pos.y;
    this.moveBlend += ((moving ? 1 : 0) - this.moveBlend) * Math.min(1, dtSec * 14);
    this.walkPhase += dtSec * player.moveSpeed * 0.036;
    const bob = Math.abs(Math.sin(this.walkPhase)) * 0.045 * this.moveBlend;
    this.body.position.y = bob;
    this.body.rotation.x = 0.08 * this.moveBlend;
    this.body.rotation.z = Math.sin(this.walkPhase) * 0.04 * this.moveBlend;

    this.recoil = Math.max(0, this.recoil - dtSec * 8);
    this.body.position.z = -this.recoil * 0.08;
    this.hurt = Math.max(0, this.hurt - dtSec * 4);

    // Roll: a forward tumble around the hips, crouched low.
    const r = player.roll;
    if (r.t > 0) {
      const k = 1 - r.t / CONFIG.roll.durationSec;
      this.body.rotation.x = k * Math.PI * 2;
      this.body.position.y = 0.45 * Math.sin(k * Math.PI) * 0.3;
      this.body.scale.setScalar(1 - 0.25 * Math.sin(k * Math.PI));
    } else {
      this.body.scale.setScalar(1);
    }
    // I-frames glow a pale moonlight; damage flashes red.
    if (r.iframes > 0) this.tint.apply(0x9db0e6, 0.45);
    else this.tint.apply(0xff1020, this.hurt * 0.7);
  }

  onShot(): void {
    this.recoil = 1;
  }

  onHurt(): void {
    this.hurt = 1;
  }

  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld();
    return this.muzzleAnchor.getWorldPosition(out);
  }
}
