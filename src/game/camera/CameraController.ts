import * as THREE from 'three';
import { CONFIG, RENDER_SCALE } from '../config';
import type { Bounds } from '../map/types';
import { clamp, vec2, type Vec2 } from '../math/vec2';

export interface CameraInput {
  /** Pan direction in screen space: x right, y down (−1..1 each). */
  readonly pan: Vec2;
  /** Space held: snap to the player for as long as it is held. */
  readonly centerHeld: boolean;
  /** Wheel notches since the last frame (+ = zoom out). */
  readonly zoomSteps: number;
}

/**
 * Angled perspective camera looking "north" (−y world). Locked: follows the
 * player's interpolated position. Unlocked: pans with the screen edges or arrow keys.
 */
export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  locked: boolean = CONFIG.camera.startLocked;
  private focus: Vec2;
  private zoom: number = CONFIG.camera.zoomDefault;
  private targetZoom: number = CONFIG.camera.zoomDefault;
  private readonly focus3 = new THREE.Vector3();

  constructor(
    aspect: number,
    initialFocus: Vec2,
    private readonly bounds: Bounds,
  ) {
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fovDeg, aspect, 0.1, 200);
    this.focus = initialFocus;
    this.apply();
  }

  get focusRender(): THREE.Vector3 {
    return this.focus3;
  }

  get zoomLevel(): number {
    return this.zoom;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dtSec: number, playerPos: Vec2, input: CameraInput): void {
    const c = CONFIG.camera;
    if (input.zoomSteps !== 0) {
      this.targetZoom = clamp(this.targetZoom + input.zoomSteps * c.zoomStep, c.zoomMin, c.zoomMax);
    }
    this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-c.zoomSmoothing * dtSec));

    if (this.locked || input.centerHeld) {
      this.focus = playerPos;
    } else if (input.pan.x !== 0 || input.pan.y !== 0) {
      // Screen-up is world −y because the camera sits south of its focus.
      this.focus = vec2(
        clamp(this.focus.x + input.pan.x * c.panSpeed * dtSec, this.bounds.minX, this.bounds.maxX),
        clamp(this.focus.y + input.pan.y * c.panSpeed * dtSec, this.bounds.minY, this.bounds.maxY),
      );
    }
    this.apply();
  }

  private apply(): void {
    const pitch = THREE.MathUtils.degToRad(CONFIG.camera.pitchDeg);
    const fx = this.focus.x * RENDER_SCALE;
    const fz = this.focus.y * RENDER_SCALE;
    const d = this.zoom * RENDER_SCALE;
    this.focus3.set(fx, 0, fz);
    this.camera.position.set(fx, Math.sin(pitch) * d, fz + Math.cos(pitch) * d);
    this.camera.lookAt(this.focus3);
    this.camera.updateMatrixWorld();
  }
}
