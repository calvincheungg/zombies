import * as THREE from 'three';
import { ANCHORS, createModel } from '../art/manifest';
import { PALETTE } from '../art/palette';
import { buildFence, buildGround } from '../art/procedural';
import { CONFIG, RENDER_SCALE } from '../config';
import { FlickerLight } from '../fx/lighting';
import { facingToRotationY } from '../math/vec2';
import type { ArenaLayout } from './types';

export interface ArenaView {
  readonly root: THREE.Group;
  readonly flickers: readonly FlickerLight[];
}

/** Builds the scene graph for a layout: ground, fence and props, plus brazier lights. */
export function buildArenaView(layout: ArenaLayout): ArenaView {
  const root = new THREE.Group();
  const flickers: FlickerLight[] = [];
  const s = RENDER_SCALE;
  const b = layout.bounds;

  root.add(buildGround(b.maxX * s, layout.seed));
  root.add(buildFence({ minX: b.minX * s, minY: b.minY * s, maxX: b.maxX * s, maxY: b.maxY * s }));

  layout.props.forEach((prop, i) => {
    const model = createModel(prop.kind, prop.variant);
    model.position.set(prop.pos.x * s, 0, prop.pos.y * s);
    model.rotation.y = facingToRotationY(prop.rotation);
    model.scale.setScalar(prop.scale);
    root.add(model);

    if (prop.kind === 'brazier') {
      const B = CONFIG.lighting.brazier;
      const fl = new FlickerLight(PALETTE.flame, B.intensity, B.radius, B.decay, B.flickerAmount, layout.seed + i);
      (model.getObjectByName(ANCHORS.flame) ?? model).add(fl.light);
      flickers.push(fl);
    }
  });

  return { root, flickers };
}
