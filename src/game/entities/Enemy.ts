import type { EnemyArchetype, EntityId } from '../commands';
import { CONFIG } from '../config';
import type { Vec2 } from '../math/vec2';
import type { MobileUnit } from './Entity';

export interface ZombieBrain {
  repathIn: number;
  attackCooldown: number;
  /** Seconds left in a telegraphed swing, or null. */
  windup: number | null;
}

export interface Enemy extends MobileUnit {
  readonly kind: 'enemy';
  readonly archetype: EnemyArchetype;
  hp: number;
  maxHp: number;
  /** Where a dummy respawns. */
  readonly home: Vec2;
  /** Seconds since death (meaningful only while !alive). */
  deadFor: number;
  /** Tick of the last damage taken, for dummy regen. */
  lastDamagedTick: number;
  brain: ZombieBrain;
  /** Seconds of stun left. */
  stun: number;
  /** Knockback velocity (world units/sec) and time left on it. */
  knock: { vx: number; vy: number; t: number };
}

export function createEnemy(id: EntityId, archetype: EnemyArchetype, pos: Vec2, tick: number): Enemy {
  const c = CONFIG.enemies[archetype];
  return {
    kind: 'enemy',
    archetype,
    id,
    pos,
    prevPos: pos,
    facing: Math.PI / 2,
    radius: c.radius,
    alive: true,
    moveSpeed: c.moveSpeed,
    path: [],
    pathIndex: 0,
    moveTarget: null,
    hp: c.hp,
    maxHp: c.hp,
    home: pos,
    deadFor: 0,
    lastDamagedTick: tick,
    // Stagger re-paths by id so a burst doesn't all path on the same tick.
    brain: { repathIn: (id % 7) * 0.05, attackCooldown: 0, windup: null },
    stun: 0,
    knock: { vx: 0, vy: 0, t: 0 },
  };
}
