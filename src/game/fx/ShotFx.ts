import * as THREE from 'three';
import { PALETTE } from '../art/palette';

const MAX_PELLETS = 24;
const TRACER_LIFE = 0.09;
const FLASH_LIFE = 0.07;

/**
 * Shotgun blast: one tracer per pellet, from the muzzle to wherever it stopped, plus a short
 * burst of light. The flash light always exists (intensity 0 when idle):
 * adding and removing lights would force shader recompiles.
 */
export class ShotFx {
  private readonly flash: THREE.PointLight;
  private readonly tracers: THREE.LineSegments;
  private readonly positions = new Float32Array(MAX_PELLETS * 2 * 3);
  private readonly material: THREE.LineBasicMaterial;
  private flashAge = Infinity;
  private tracerAge = Infinity;

  constructor(parent: THREE.Object3D) {
    this.flash = new THREE.PointLight(PALETTE.flameCore, 0, 5, 1.5);
    parent.add(this.flash);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.material = new THREE.LineBasicMaterial({ color: PALETTE.flameCore, transparent: true, fog: false });
    this.tracers = new THREE.LineSegments(geo, this.material);
    this.tracers.frustumCulled = false;
    this.tracers.visible = false;
    parent.add(this.tracers);
  }

  /** Muzzle and pellet end points, in render units. */
  fire(muzzle: THREE.Vector3, ends: readonly { x: number; y: number; z: number }[]): void {
    this.flash.position.copy(muzzle);
    this.flashAge = 0;
    this.tracerAge = 0;
    const n = Math.min(ends.length, MAX_PELLETS);
    for (let i = 0; i < n; i++) {
      const e = ends[i] as { x: number; y: number; z: number };
      const o = i * 6;
      this.positions[o] = muzzle.x;
      this.positions[o + 1] = muzzle.y;
      this.positions[o + 2] = muzzle.z;
      this.positions[o + 3] = e.x;
      this.positions[o + 4] = e.y;
      this.positions[o + 5] = e.z;
    }
    const geo = this.tracers.geometry;
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    geo.setDrawRange(0, n * 2);
    this.tracers.visible = true;
  }

  update(dtSec: number): void {
    this.flashAge += dtSec;
    this.tracerAge += dtSec;
    this.flash.intensity = this.flashAge < FLASH_LIFE ? 40 * (1 - this.flashAge / FLASH_LIFE) : 0;
    if (this.tracerAge < TRACER_LIFE) this.material.opacity = 1 - this.tracerAge / TRACER_LIFE;
    else this.tracers.visible = false;
  }
}
