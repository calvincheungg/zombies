import { clamp, distance, vec2, type Vec2 } from '../math/vec2';
import type { Bounds, Obstacle } from './types';

/** Signed distance from a point to an obstacle's surface (negative when inside). */
export function distanceToObstacle(p: Vec2, o: Obstacle): number {
  if (o.kind === 'circle') return distance(p, o.center) - o.radius;
  const cx = clamp(p.x, o.min.x, o.max.x);
  const cy = clamp(p.y, o.min.y, o.max.y);
  const outside = Math.hypot(p.x - cx, p.y - cy);
  if (outside > 0) return outside;
  // Inside: negative distance to the nearest edge.
  return -Math.min(p.x - o.min.x, o.max.x - p.x, p.y - o.min.y, o.max.y - p.y);
}

/** Pushes a circle of `radius` at `p` out of the obstacle. Returns `p` itself if not overlapping. */
export function pushOutOfObstacle(p: Vec2, radius: number, o: Obstacle): Vec2 {
  if (o.kind === 'circle') {
    const dx = p.x - o.center.x;
    const dy = p.y - o.center.y;
    const d = Math.hypot(dx, dy);
    const minD = radius + o.radius;
    if (d >= minD) return p;
    if (d < 1e-6) return vec2(o.center.x + minD, o.center.y);
    const k = minD / d;
    return vec2(o.center.x + dx * k, o.center.y + dy * k);
  }

  const cx = clamp(p.x, o.min.x, o.max.x);
  const cy = clamp(p.y, o.min.y, o.max.y);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d = Math.hypot(dx, dy);
  if (d > 0) {
    if (d >= radius) return p;
    const k = radius / d;
    return vec2(cx + dx * k, cy + dy * k);
  }
  // Centre is inside the rect: exit through the nearest edge.
  const left = p.x - o.min.x;
  const right = o.max.x - p.x;
  const down = p.y - o.min.y;
  const up = o.max.y - p.y;
  const m = Math.min(left, right, down, up);
  if (m === left) return vec2(o.min.x - radius, p.y);
  if (m === right) return vec2(o.max.x + radius, p.y);
  if (m === down) return vec2(p.x, o.min.y - radius);
  return vec2(p.x, o.max.y + radius);
}

export function clampToBounds(p: Vec2, b: Bounds, inset: number): Vec2 {
  return vec2(clamp(p.x, b.minX + inset, b.maxX - inset), clamp(p.y, b.minY + inset, b.maxY - inset));
}

/** Axis-aligned bounding box of an obstacle, grown by `pad`. */
export function obstacleAabb(o: Obstacle, pad: number): Bounds {
  if (o.kind === 'circle') {
    const r = o.radius + pad;
    return { minX: o.center.x - r, minY: o.center.y - r, maxX: o.center.x + r, maxY: o.center.y + r };
  }
  return { minX: o.min.x - pad, minY: o.min.y - pad, maxX: o.max.x + pad, maxY: o.max.y + pad };
}

/** Gap between two obstacles' surfaces (approximate for rect–rect: uses AABB gap). */
export function obstacleGap(a: Obstacle, b: Obstacle): number {
  if (a.kind === 'circle') return distanceToObstacle(a.center, b) - a.radius;
  if (b.kind === 'circle') return distanceToObstacle(b.center, a) - b.radius;
  const gx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0);
  const gy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0);
  const overlap = gx === 0 && gy === 0;
  return overlap ? -1 : Math.hypot(gx, gy);
}
