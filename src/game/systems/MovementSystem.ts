import type { MobileUnit } from '../entities/Entity';
import { hasInputDir, type Player } from '../entities/Player';
import { findPath } from '../map/astar';
import { add, angleOf, distance, normalize, scale, sub, vec2, type Vec2 } from '../math/vec2';
import type { StaticWorld } from '../World';
import { resolveStatic } from './CollisionSystem';

export interface PathAdvance {
  pos: Vec2;
  nextIndex: number;
  /** Direction of the last segment walked this step, or null if nothing moved. */
  heading: number | null;
}

/**
 * Walks `maxDistance` along a polyline, carrying leftover distance around
 * corners so speed is exact even when a tick crosses several waypoints. Pure.
 */
export function advanceAlongPath(
  pos: Vec2,
  path: readonly Vec2[],
  index: number,
  maxDistance: number,
): PathAdvance {
  let p = pos;
  let i = index;
  let remaining = maxDistance;
  let heading: number | null = null;

  while (remaining > 0 && i < path.length) {
    const target = path[i] as Vec2;
    const d = distance(p, target);
    if (d > 1e-9) heading = angleOf(sub(target, p));
    if (d <= remaining) {
      p = target;
      remaining -= d;
      i++;
    } else {
      const t = remaining / d;
      p = vec2(p.x + (target.x - p.x) * t, p.y + (target.y - p.y) * t);
      remaining = 0;
    }
  }
  return { pos: p, nextIndex: i, heading };
}

/** Orders a unit to walk to `target`. Turning is instant: facing snaps to the first leg. */
export function issueMove(unit: MobileUnit, target: Vec2, world: StaticWorld): void {
  const { waypoints } = findPath(world.grid, unit.pos, target);
  unit.moveTarget = target;
  unit.path = waypoints;
  unit.pathIndex = 0;
  const first = waypoints[0];
  if (first && distance(first, unit.pos) > 1e-6) unit.facing = angleOf(sub(first, unit.pos));
}

export function stopUnit(unit: MobileUnit): void {
  unit.path = [];
  unit.pathIndex = 0;
  unit.moveTarget = null;
}

/** One fixed tick of movement for a single unit. */
export function updateMovement(unit: MobileUnit, dtSec: number, world: StaticWorld): void {
  unit.prevPos = unit.pos;
  if (unit.pathIndex < unit.path.length) {
    const r = advanceAlongPath(unit.pos, unit.path, unit.pathIndex, unit.moveSpeed * dtSec);
    unit.pos = r.pos;
    unit.pathIndex = r.nextIndex;
    if (r.heading !== null) unit.facing = r.heading;
    if (unit.pathIndex >= unit.path.length) stopUnit(unit);
  }
  unit.pos = resolveStatic(unit.pos, unit.radius, world);
}

/**
 * Player movement for one tick. Attack windup roots the player. WASD steers
 * directly and overrides any click path; walls slide via push-out.
 */
export function updatePlayerMovement(p: Player, dtSec: number, world: StaticWorld): void {
  if (p.attack.windup !== null || p.casting !== null) {
    p.prevPos = p.pos;
    return;
  }
  if (hasInputDir(p)) {
    p.prevPos = p.pos;
    if (p.pathIndex < p.path.length) stopUnit(p);
    const dir = normalize(p.inputDir);
    p.facing = angleOf(dir);
    p.pos = resolveStatic(add(p.pos, scale(dir, p.moveSpeed * dtSec)), p.radius, world);
    return;
  }
  updateMovement(p, dtSec, world);
}
