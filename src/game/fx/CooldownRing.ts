import * as THREE from 'three';
import { PALETTE } from '../art/palette';
import { RENDER_SCALE } from '../config';
import type { Vec2 } from '../math/vec2';

const SEGMENTS = 64;

/**
 * Roll cooldown ring at the player's feet: a dim track with an arc that
 * sweeps clockwise as the cooldown recovers, then flashes once when ready.
 */
export class CooldownRing {
  private readonly group = new THREE.Group();
  private readonly arc: THREE.Mesh;
  private readonly trackMat: THREE.MeshBasicMaterial;
  private readonly arcMat: THREE.MeshBasicMaterial;
  private lastFrac = -1;
  private readyFlash = 0;
  private wasCooling = false;

  constructor(parent: THREE.Object3D, private readonly radius = 0.62) {
    this.trackMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, fog: false });
    this.arcMat = new THREE.MeshBasicMaterial({ color: PALETTE.moonBlue, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    const track = new THREE.Mesh(new THREE.RingGeometry(radius * 0.86, radius, SEGMENTS), this.trackMat);
    this.arc = new THREE.Mesh(new THREE.BufferGeometry(), this.arcMat);
    for (const m of [track, this.arc]) {
      m.rotation.x = -Math.PI / 2;
      this.group.add(m);
    }
    this.arc.position.y = 0.002;
    this.group.renderOrder = 6;
    this.group.visible = false;
    parent.add(this.group);
  }

  /** `remaining` and `total` in seconds. */
  update(dtSec: number, center: Vec2, remaining: number, total: number): void {
    this.group.position.set(center.x * RENDER_SCALE, 0.035, center.y * RENDER_SCALE);
    const cooling = remaining > 0;
    if (this.wasCooling && !cooling) this.readyFlash = 1;
    this.wasCooling = cooling;
    this.readyFlash = Math.max(0, this.readyFlash - dtSec * 3.5);

    if (cooling) {
      this.group.visible = true;
      this.trackMat.opacity = 0.45;
      this.arcMat.color.set(PALETTE.moonBlue);
      this.arcMat.opacity = 0.85;
      this.group.scale.setScalar(1);
      this.setArc(1 - remaining / total);
    } else if (this.readyFlash > 0) {
      // Ready: a full ring that brightens and swells out.
      this.group.visible = true;
      this.setArc(1);
      this.trackMat.opacity = 0;
      this.arcMat.color.set(PALETTE.bone);
      this.arcMat.opacity = this.readyFlash;
      this.group.scale.setScalar(1 + (1 - this.readyFlash) * 0.35);
    } else {
      this.group.visible = false;
    }
  }

  private setArc(frac: number): void {
    const f = Math.round(Math.max(0, Math.min(1, frac)) * SEGMENTS) / SEGMENTS;
    if (f === this.lastFrac) return;
    this.lastFrac = f;
    this.arc.geometry.dispose();
    // Start at 12 o'clock (screen-up = world −y = local +y before the −90° tilt) and sweep clockwise.
    const theta = Math.max(0.0001, f * Math.PI * 2);
    this.arc.geometry = new THREE.RingGeometry(this.radius * 0.86, this.radius, Math.max(2, Math.round(SEGMENTS * f)), 1, Math.PI / 2 - theta, theta);
  }
}
