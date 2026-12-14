import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { distance, vec2 } from '../math/vec2';
import { createWorld } from '../World';
import { generateArena } from './arena';
import { findPath } from './astar';
import { distanceToObstacle } from './geometry';

describe('generateArena', () => {
  it('is deterministic for a seed', () => {
    expect(generateArena(5)).toEqual(generateArena(5));
    expect(generateArena(5)).not.toEqual(generateArena(6));
  });

  it('keeps the spawn courtyard clear, apart from the braziers', () => {
    const a = generateArena(1337);
    for (const o of a.obstacles) {
      const d = distanceToObstacle(a.spawn, o);
      expect(d).toBeGreaterThan(CONFIG.arena.spawnClearRadius - 120);
    }
  });

  it('places a reasonable number of props, all inside the bounds', () => {
    const a = generateArena(1337);
    expect(a.props.length).toBeGreaterThan(60);
    for (const p of a.props) {
      expect(Math.abs(p.pos.x)).toBeLessThan(CONFIG.world.mapHalfSize);
      expect(Math.abs(p.pos.y)).toBeLessThan(CONFIG.world.mapHalfSize);
    }
  });

  it('leaves the map mostly reachable from spawn', () => {
    for (const seed of [1, 2, 3, 1337]) {
      const world = createWorld(generateArena(seed));
      const targets = [vec2(1300, 1300), vec2(-1300, 1300), vec2(1300, -1300), vec2(-1300, -1300), vec2(0, 1400), vec2(1400, 0)];
      let reached = 0;
      for (const t of targets) {
        const r = findPath(world.statics.grid, world.player.pos, t);
        const end = r.waypoints.at(-1);
        if (end && distance(end, t) < 150) reached++;
      }
      expect(reached).toBeGreaterThanOrEqual(5);
    }
  });
});
