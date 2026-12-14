import { clampToBounds, pushOutOfObstacle } from '../map/geometry';
import type { Vec2 } from '../math/vec2';
import type { StaticWorld } from '../World';

/**
 * Pushes a circle out of static obstacles and keeps it inside the map.
 * Phase 1 checks every obstacle (~150 of them). Once hundreds of zombies need
 * unit-vs-unit collision, this gets a spatial hash.
 */
export function resolveStatic(pos: Vec2, radius: number, world: StaticWorld): Vec2 {
  let p = pos;
  // Two passes settle the rare case of being wedged between two obstacles.
  for (let pass = 0; pass < 2; pass++) {
    for (const o of world.obstacles) p = pushOutOfObstacle(p, radius, o);
  }
  return clampToBounds(p, world.bounds, radius);
}
