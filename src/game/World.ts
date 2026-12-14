import { CONFIG } from './config';
import type { EnemyArchetype, EntityId } from './commands';
import { createEnemy, type Enemy } from './entities/Enemy';
import { createPlayer, type Player } from './entities/Player';
import { NavGrid } from './map/NavGrid';
import type { ArenaLayout, Bounds, Obstacle } from './map/types';
import type { Vec2 } from './math/vec2';
import { Rng } from './rng';

/** Map data that never changes during a run. */
export interface StaticWorld {
  readonly bounds: Bounds;
  readonly obstacles: readonly Obstacle[];
  /** The obstacles that stop pellets and projectiles (buildings, not trees or graves). */
  readonly projectileBlockers: readonly Obstacle[];
  readonly grid: NavGrid;
}

/** Settings that change simulation behaviour (copied from GameSettings). */
export interface SimRules {
  autoAttack: boolean;
  noCooldowns: boolean;
  invulnerable: boolean;
}

/** Things that happened during a tick, for the render side (FX, sounds) to react to. */
export type GameEvent =
  | { type: 'shot'; from: Vec2; pellets: readonly { end: Vec2; hit: boolean }[] }
  | { type: 'damage'; targetId: EntityId; amount: number; killed: boolean; crit: boolean; pellets: number; dot: boolean }
  | { type: 'zombieSwing'; id: EntityId }
  | { type: 'zombieWhiff'; id: EntityId }
  | { type: 'playerHit'; amount: number }
  | { type: 'playerDied' }
  | { type: 'goldGained'; amount: number; at: Vec2 }
  | { type: 'greyRecovered'; amount: number }
  | { type: 'reloadStart'; duration: number }
  | { type: 'reloadDone' }
  | { type: 'roll' }
  | { type: 'cast'; slot: 'Q' | 'W' | 'E' | 'R' }
  | { type: 'slugBurst'; at: Vec2; dir: Vec2 }
  | { type: 'mineLanded'; id: EntityId; at: Vec2 }
  | { type: 'mineBlast'; at: Vec2 }
  | { type: 'smokeBurst'; at: Vec2 }
  | { type: 'playerDodged' };

export type Projectile =
  | {
      readonly kind: 'slug';
      readonly id: EntityId;
      pos: Vec2;
      prevPos: Vec2;
      readonly dir: Vec2;
      traveled: number;
    }
  | {
      readonly kind: 'mine';
      readonly id: EntityId;
      readonly from: Vec2;
      readonly to: Vec2;
      /** Seconds since thrown. Lands at flightSec, detonates after the fuse. */
      t: number;
      landed: boolean;
      pos: Vec2;
      prevPos: Vec2;
    }
  | {
      /** W's smoke grenade: arcs to `to` over flightSec, then bursts into a cloud. */
      readonly kind: 'canister';
      readonly id: EntityId;
      readonly from: Vec2;
      readonly to: Vec2;
      t: number;
      pos: Vec2;
      prevPos: Vec2;
    };

export interface AreaEffect {
  readonly id: EntityId;
  readonly kind: 'smoke' | 'fire';
  readonly pos: Vec2;
  readonly radius: number;
  remaining: number;
  readonly total: number;
  /** Fire: burn damage per second, fixed when the charge was thrown. */
  readonly dps: number;
}

/** All simulation state. */
export interface World {
  tick: number;
  readonly statics: StaticWorld;
  readonly spawn: Vec2;
  readonly player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  areas: AreaEffect[];
  rules: SimRules;
  /** Filled during ticks, drained by the renderer each frame. */
  events: GameEvent[];
  /** Simulation randomness (crits). Seeded so runs and tests are reproducible. */
  readonly rng: Rng;
  nextEntityId: EntityId;
}

export function createWorld(layout: ArenaLayout, rules?: Partial<SimRules>): World {
  const grid = NavGrid.fromObstacles(
    layout.bounds,
    CONFIG.nav.cellSize,
    layout.obstacles,
    CONFIG.player.radius + CONFIG.nav.agentClearance,
  );
  return {
    tick: 0,
    statics: {
      bounds: layout.bounds,
      obstacles: layout.obstacles,
      projectileBlockers: layout.obstacles.filter((o) => !o.projectilesPass),
      grid,
    },
    spawn: layout.spawn,
    player: createPlayer(1, layout.spawn),
    enemies: [],
    projectiles: [],
    areas: [],
    rules: { autoAttack: true, noCooldowns: false, invulnerable: false, ...rules },
    events: [],
    rng: new Rng(layout.seed ^ 0x5eed),
    nextEntityId: 2,
  };
}

/** Spawns an enemy at the nearest walkable point to `at`. Returns null if there's no room. */
export function spawnEnemy(world: World, archetype: EnemyArchetype, at: Vec2): Enemy | null {
  const grid = world.statics.grid;
  const pos = grid.isWalkable(at) ? at : (() => {
    const idx = grid.nearestWalkable(at);
    return idx < 0 ? null : grid.centerOf(idx);
  })();
  if (!pos) return null;
  const e = createEnemy(world.nextEntityId++, archetype, pos);
  world.enemies.push(e);
  return e;
}

export const findEnemy = (world: World, id: EntityId | null): Enemy | undefined =>
  id === null ? undefined : world.enemies.find((e) => e.id === id);
