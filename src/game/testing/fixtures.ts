import type { ArenaLayout, Obstacle } from '../map/types';
import { vec2 } from '../math/vec2';
import { createWorld, type SimRules, type World } from '../World';

/** An open 2000×2000 arena with the player at the origin. */
export function testWorld(rules: Partial<SimRules> = {}, obstacles: Obstacle[] = []): World {
  const layout: ArenaLayout = {
    seed: 1,
    bounds: { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 },
    spawn: vec2(0, 0),
    obstacles,
    props: [],
  };
  const world = createWorld(layout, { autoAttack: false, noCooldowns: false, invulnerable: false, ...rules });
  // No crits by default, so damage assertions are exact. Crit tests turn it back on.
  world.player.critChance = 0;
  return world;
}

/** Run `n` ticks of `fn` at 30 Hz. */
export function runTicks(world: World, n: number, fn: (dt: number) => void): void {
  for (let i = 0; i < n; i++) {
    world.tick++;
    fn(1 / 30);
  }
}
