import type { Vec2 } from '../math/vec2';

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/**
 * Static collision shapes. Rects are axis-aligned. Every obstacle blocks
 * walking; only major ones (buildings) stop shots and projectiles. Small
 * props like trees and tombstones set `projectilesPass`.
 */
export type Obstacle =
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number; readonly projectilesPass?: boolean }
  | { readonly kind: 'rect'; readonly min: Vec2; readonly max: Vec2; readonly projectilesPass?: boolean };

export type PropKind = 'tombstone' | 'tree' | 'mausoleum' | 'statue' | 'brazier';

/** A visual placement. Collision is described separately by `obstacles`. */
export interface PropPlacement {
  readonly kind: PropKind;
  readonly pos: Vec2;
  /** World facing angle in radians. */
  readonly rotation: number;
  readonly scale: number;
  readonly variant: number;
}

export interface ArenaLayout {
  readonly seed: number;
  readonly bounds: Bounds;
  readonly spawn: Vec2;
  readonly obstacles: readonly Obstacle[];
  readonly props: readonly PropPlacement[];
}
