import type { EnemyArchetype, EntityId } from '../commands';
import { CONFIG } from '../config';
import type { Vec2 } from '../math/vec2';
import type { MobileUnit } from './Entity';

export interface ZombieBrain {
  repathIn: number;
  attackCooldown: number;
  /** Seconds left in a telegraphed swing, or null. */
  windup: number | null;
  /** Where a blinded zombie is stumbling to, having lost sight of the player. */
  wander: Vec2 | null;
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
  /** Seconds since the last damage taken, for dummy regen. */
  sinceDamaged: number;
  brain: ZombieBrain;
  /** Seconds of stun left. */
  stun: number;
  /** Knockback velocity (world units/sec) and time left on it. */
  knock: { vx: number; vy: number; t: number };
  readonly baseMoveSpeed: number;
  /** Seconds of slow left (from smoke). */
  slow: number;
  /** Seconds of blindness left (from smoke): swings always miss, and they lose track of a player outside the smoke. */
  blind: number;
  /** Burning: seconds left, damage per second, and time to the next damage pulse. */
  burn: { remaining: number; dps: number; pulseIn: number };
}

export function createEnemy(id: EntityId, archetype: EnemyArchetype, pos: Vec2): Enemy {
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
    sinceDamaged: 0,
    // Stagger re-paths by id so a burst doesn't all path on the same tick.
    brain: { repathIn: (id % 7) * 0.05, attackCooldown: 0, windup: null, wander: null },
    stun: 0,
    knock: { vx: 0, vy: 0, t: 0 },
    baseMoveSpeed: c.moveSpeed,
    slow: 0,
    blind: 0,
    burn: { remaining: 0, dps: 0, pulseIn: 0 },
  };
}
