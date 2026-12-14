import type { EntityId } from '../commands';
import type { Vec2 } from '../math/vec2';

/** Simulation state shared by everything in the world. Plain data; systems mutate it on ticks. */
export interface Entity {
  readonly id: EntityId;
  /** Position at the current tick. */
  pos: Vec2;
  /** Position at the previous tick, for render interpolation. */
  prevPos: Vec2;
  /** World angle in radians. Turning is instant, League-style. */
  facing: number;
  radius: number;
  alive: boolean;
}

/** Anything that walks paths: the player now, zombies later. */
export interface MobileUnit extends Entity {
  moveSpeed: number;
  path: Vec2[];
  pathIndex: number;
  /** The point the unit was ordered to (before snapping to walkable ground). */
  moveTarget: Vec2 | null;
}

export const isMoving = (u: MobileUnit): boolean => u.pathIndex < u.path.length;
