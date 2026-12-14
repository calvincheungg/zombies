import * as THREE from 'three';
import { RENDER_SCALE } from '../config';
import type { MobileUnit } from '../entities/Entity';
import type { Vec2 } from '../math/vec2';

const MAX_POINTS = 128;

/** Draws a unit's remaining path as a line. Debug only. */
export class PathDebugLine {
  readonly line: THREE.Line;
  private readonly positions = new Float32Array(MAX_POINTS * 3);

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setDrawRange(0, 0);
    this.line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0x7fffd4, depthTest: false, transparent: true, opacity: 0.8 }),
    );
    this.line.renderOrder = 10;
    this.line.frustumCulled = false;
    parent.add(this.line);
  }

  update(unit: MobileUnit, renderPos: Vec2, visible: boolean): void {
    this.line.visible = visible;
    if (!visible) return;
    let n = 0;
    const put = (p: Vec2): void => {
      this.positions[n * 3] = p.x * RENDER_SCALE;
      this.positions[n * 3 + 1] = 0.05;
      this.positions[n * 3 + 2] = p.y * RENDER_SCALE;
      n++;
    };
    put(renderPos);
    for (let i = unit.pathIndex; i < unit.path.length && n < MAX_POINTS; i++) put(unit.path[i] as Vec2);
    const attr = this.line.geometry.attributes.position as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.line.geometry.setDrawRange(0, n);
  }
}
