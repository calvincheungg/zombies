import { describe, expect, it } from 'vitest';
import { findPath } from './astar';
import { NavGrid } from './NavGrid';
import type { Bounds, Obstacle } from './types';
import { distance, vec2, type Vec2 } from '../math/vec2';

const bounds: Bounds = { minX: -500, minY: -500, maxX: 500, maxY: 500 };
const grid = (obs: Obstacle[]): NavGrid => NavGrid.fromObstacles(bounds, 25, obs, 40);

const pathClear = (g: NavGrid, start: Vec2, wps: Vec2[]): boolean => {
  let prev = start;
  for (const w of wps) {
    if (!g.lineOfSight(prev, w) && prev !== start) return false;
    prev = w;
  }
  return true;
};

describe('findPath', () => {
  it('returns a single straight waypoint in open ground', () => {
    const r = findPath(grid([]), vec2(-200, -200), vec2(200, 150));
    expect(r.reachedGoal).toBe(true);
    expect(r.waypoints).toEqual([vec2(200, 150)]);
  });

  it('detours around a wall with collision-free segments', () => {
    const g = grid([{ kind: 'rect', min: vec2(-25, -300), max: vec2(25, 300) }]);
    const start = vec2(-200, 0);
    const r = findPath(g, start, vec2(200, 0));
    expect(r.reachedGoal).toBe(true);
    expect(r.waypoints.length).toBeGreaterThanOrEqual(2);
    expect(r.waypoints.at(-1)).toEqual(vec2(200, 0));
    expect(pathClear(g, start, r.waypoints)).toBe(true);
    // Smoothing should keep this to a handful of corners, not one per cell.
    expect(r.waypoints.length).toBeLessThanOrEqual(4);
  });

  it('walks to the nearest walkable point when clicking inside an obstacle', () => {
    const g = grid([{ kind: 'circle', center: vec2(200, 0), radius: 80 }]);
    const r = findPath(g, vec2(-200, 0), vec2(200, 0));
    const end = r.waypoints.at(-1) as Vec2;
    expect(g.isWalkable(end)).toBe(true);
    expect(distance(end, vec2(200, 0))).toBeLessThan(80 + 40 + 40);
  });

  it('gets as close as possible to an unreachable goal', () => {
    // Goal enclosed in a box of four walls.
    const box: Obstacle[] = [
      { kind: 'rect', min: vec2(100, 100), max: vec2(300, 120) },
      { kind: 'rect', min: vec2(100, 280), max: vec2(300, 300) },
      { kind: 'rect', min: vec2(100, 100), max: vec2(120, 300) },
      { kind: 'rect', min: vec2(280, 100), max: vec2(300, 300) },
    ];
    const g = grid(box);
    const r = findPath(g, vec2(-300, -300), vec2(200, 200));
    expect(r.reachedGoal).toBe(false);
    const end = r.waypoints.at(-1) as Vec2;
    expect(distance(end, vec2(200, 200))).toBeLessThan(200);
  });
});
