import { describe, expect, it } from 'vitest';
import { createPlayer } from '../entities/Player';
import { NavGrid } from '../map/NavGrid';
import type { Bounds, Obstacle } from '../map/types';
import { distance, vec2 } from '../math/vec2';
import type { StaticWorld } from '../World';
import { resolveStatic } from './CollisionSystem';
import { advanceAlongPath, issueMove, stopUnit, updateMovement } from './MovementSystem';

const bounds: Bounds = { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 };
const makeWorld = (obstacles: Obstacle[] = []): StaticWorld => ({
  bounds,
  obstacles,
  projectileBlockers: obstacles,
  grid: NavGrid.fromObstacles(bounds, 25, obstacles, 44),
});

describe('advanceAlongPath', () => {
  it('moves exactly the requested distance along a straight line', () => {
    const r = advanceAlongPath(vec2(0, 0), [vec2(100, 0)], 0, 30);
    expect(r.pos.x).toBeCloseTo(30);
    expect(r.nextIndex).toBe(0);
    expect(r.heading).toBeCloseTo(0);
  });

  it('carries leftover distance around corners', () => {
    const r = advanceAlongPath(vec2(0, 0), [vec2(10, 0), vec2(10, 10)], 0, 15);
    expect(r.pos.x).toBeCloseTo(10);
    expect(r.pos.y).toBeCloseTo(5);
    expect(r.nextIndex).toBe(1);
    expect(r.heading).toBeCloseTo(Math.PI / 2); // facing the second leg
  });

  it('stops at the final waypoint without overshooting', () => {
    const r = advanceAlongPath(vec2(0, 0), [vec2(10, 0)], 0, 50);
    expect(r.pos).toEqual(vec2(10, 0));
    expect(r.nextIndex).toBe(1);
  });
});

describe('player movement', () => {
  it('covers moveSpeed units in one second of ticks (325 → 325)', () => {
    const world = makeWorld();
    const p = createPlayer(1, vec2(0, 0));
    issueMove(p, vec2(900, 0), world);
    for (let i = 0; i < 30; i++) updateMovement(p, 1 / 30, world);
    expect(p.pos.x).toBeCloseTo(325, 3);
  });

  it('turns instantly to face the new destination', () => {
    const world = makeWorld();
    const p = createPlayer(1, vec2(0, 0));
    issueMove(p, vec2(500, 0), world);
    updateMovement(p, 1 / 30, world);
    issueMove(p, vec2(p.pos.x, -500), world);
    expect(p.facing).toBeCloseTo(-Math.PI / 2);
  });

  it('stops immediately on stop', () => {
    const world = makeWorld();
    const p = createPlayer(1, vec2(0, 0));
    issueMove(p, vec2(500, 0), world);
    updateMovement(p, 1 / 30, world);
    const at = p.pos;
    stopUnit(p);
    updateMovement(p, 1 / 30, world);
    expect(p.pos).toEqual(at);
  });

  it('walks around an obstacle and arrives', () => {
    const wall: Obstacle = { kind: 'rect', min: vec2(-50, -300), max: vec2(50, 300) };
    const world = makeWorld([wall]);
    const p = createPlayer(1, vec2(-300, 0));
    issueMove(p, vec2(300, 0), world);
    expect(p.path.length).toBeGreaterThan(1);
    for (let i = 0; i < 30 * 10 && p.path.length > 0; i++) updateMovement(p, 1 / 30, world);
    expect(distance(p.pos, vec2(300, 0))).toBeLessThan(1);
  });
});

describe('resolveStatic', () => {
  it('pushes a unit out of a circle obstacle', () => {
    const world = makeWorld([{ kind: 'circle', center: vec2(0, 0), radius: 50 }]);
    const p = resolveStatic(vec2(10, 0), 40, world);
    expect(distance(p, vec2(0, 0))).toBeCloseTo(90);
  });

  it('keeps a unit inside the map', () => {
    const world = makeWorld();
    const p = resolveStatic(vec2(2000, -2000), 40, world);
    expect(p).toEqual(vec2(960, -960));
  });
});
