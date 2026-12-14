import type { EntityId } from '../commands';
import type { Obstacle } from '../map/types';
import { fromAngle, vec2, type Vec2 } from '../math/vec2';
import type { Rng } from '../rng';

/** Anything a pellet can hit. */
export interface PelletTarget {
  readonly id: EntityId;
  readonly pos: Vec2;
  readonly radius: number;
}

export interface PelletResult {
  /** Where the pellet stopped: a hit, an obstacle, or max range. */
  readonly end: Vec2;
  readonly hitId: EntityId | null;
}

/** Distance along a unit ray to a circle, or Infinity. Starting inside counts as 0. */
export function rayCircle(o: Vec2, d: Vec2, c: Vec2, r: number): number {
  const mx = o.x - c.x;
  const my = o.y - c.y;
  const b = mx * d.x + my * d.y;
  const cc = mx * mx + my * my - r * r;
  if (cc <= 0) return 0;
  if (b > 0) return Infinity;
  const disc = b * b - cc;
  if (disc < 0) return Infinity;
  return -b - Math.sqrt(disc);
}

/** Distance along a unit ray to an axis-aligned rect (slab method), or Infinity. */
export function rayRect(o: Vec2, d: Vec2, min: Vec2, max: Vec2): number {
  let tMin = 0;
  let tMax = Infinity;
  for (const axis of ['x', 'y'] as const) {
    if (Math.abs(d[axis]) < 1e-12) {
      if (o[axis] < min[axis] || o[axis] > max[axis]) return Infinity;
      continue;
    }
    let t1 = (min[axis] - o[axis]) / d[axis];
    let t2 = (max[axis] - o[axis]) / d[axis];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }
  return tMin;
}

export const rayObstacle = (o: Vec2, d: Vec2, ob: Obstacle): number =>
  ob.kind === 'circle' ? rayCircle(o, d, ob.center, ob.radius) : rayRect(o, d, ob.min, ob.max);

/**
 * Fires `count` hitscan pellets from `origin` in a cone around `aim`
 * (radians), spread evenly across `spreadRad` with a little random jitter.
 * Each pellet stops at the first obstacle or target in its path, or at
 * `range`. Up close they all land on one target; at range they fan out, so
 * they can split between targets or miss.
 */
export function firePellets(
  origin: Vec2,
  aim: number,
  count: number,
  spreadRad: number,
  range: number,
  targets: readonly PelletTarget[],
  obstacles: readonly Obstacle[],
  rng: Rng,
): PelletResult[] {
  const out: PelletResult[] = [];
  const step = count > 1 ? spreadRad / (count - 1) : 0;
  for (let i = 0; i < count; i++) {
    const base = count > 1 ? aim - spreadRad / 2 + step * i : aim;
    const angle = base + (rng.next() - 0.5) * step * 0.7;
    const d = fromAngle(angle);
    let limit = range;
    for (const ob of obstacles) limit = Math.min(limit, rayObstacle(origin, d, ob));
    let hitId: EntityId | null = null;
    for (const t of targets) {
      const dist = rayCircle(origin, d, t.pos, t.radius);
      if (dist < limit) {
        limit = dist;
        hitId = t.id;
      }
    }
    out.push({ end: vec2(origin.x + d.x * limit, origin.y + d.y * limit), hitId });
  }
  return out;
}
