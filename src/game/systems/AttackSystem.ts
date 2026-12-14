import { CONFIG } from '../config';
import type { EntityId } from '../commands';
import type { Enemy } from '../entities/Enemy';
import { isIdle, type Player } from '../entities/Player';
import { angleOf, distance, sub, type Vec2 } from '../math/vec2';
import { findEnemy, type World } from '../World';
import { onEnemyKilled } from './HealthSystem';
import { issueMove, stopUnit } from './MovementSystem';

export const attackPeriod = (p: Player): number => 1 / p.attackSpeed;
export const windupTime = (p: Player): number => attackPeriod(p) * CONFIG.player.windupFraction;

/** League measures attack range from the attacker's centre to the target's edge. */
export const inAttackRange = (p: Player, e: Enemy): boolean =>
  distance(p.pos, e.pos) <= p.attackRange + e.radius;

/** The nearest living enemy in attack range of `pos`, or null. */
export function findAutoTarget(pos: Vec2, range: number, enemies: readonly Enemy[]): Enemy | null {
  let best: Enemy | null = null;
  let bestD = Infinity;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = distance(pos, e.pos) - e.radius;
    if (d <= range && d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** Starts reloading if there's anything to reload. Returns true if a reload started. */
export function startReload(world: World): boolean {
  const p = world.player;
  const w = p.weapon;
  if (w.reloading !== null || w.shells >= w.maxShells || p.attack.windup !== null) return false;
  w.reloading = p.reloadTime;
  world.events.push({ type: 'reloadStart', duration: p.reloadTime });
  return true;
}

/** Reload progress. Moving doesn't interrupt reloading. */
export function updateReload(world: World, dt: number): void {
  const w = world.player.weapon;
  if (w.reloading === null) return;
  w.reloading -= dt;
  if (w.reloading <= 1e-9) {
    w.reloading = null;
    w.shells = w.maxShells;
    world.events.push({ type: 'reloadDone' });
  }
}

/** The shotgun's signature: every hit stuns and shoves the target away from the shooter. */
export function applyShotImpact(e: Enemy, from: Vec2): void {
  const W = CONFIG.weapon;
  e.stun = Math.max(e.stun, W.stunSec);
  e.brain.windup = null;
  if (CONFIG.enemies[e.archetype].knockbackImmune) return;
  const dx = e.pos.x - from.x;
  const dy = e.pos.y - from.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = W.knockback / W.knockbackSec;
  e.knock = { vx: (dx / d) * speed, vy: (dy / d) * speed, t: W.knockbackSec };
  stopUnit(e);
}

/** Order an attack on a specific enemy (right-click on a unit). */
export function orderAttack(p: Player, targetId: EntityId): void {
  const a = p.attack;
  if (a.targetId === targetId) {
    a.auto = false;
    return;
  }
  cancelAttack(p);
  a.targetId = targetId;
  a.auto = false;
  a.repathIn = 0;
}

/**
 * Drops the attack order. Cancelling during windup refunds the attack, the
 * core of attack-cancelling. Cancelling after the shot (the backswing) keeps
 * the cooldown running, which is what makes stutter-stepping work.
 */
export function cancelAttack(p: Player): void {
  const a = p.attack;
  if (a.windup !== null) a.cooldown = 0;
  a.windup = null;
  a.targetId = null;
  a.auto = false;
}

/** Applies damage and reports it. Returns true if the enemy died. */
export function damageEnemy(world: World, e: Enemy, amount: number, crit = false): boolean {
  if (!e.alive) return false;
  e.hp = Math.max(0, e.hp - amount);
  e.lastDamagedTick = world.tick;
  const killed = e.hp <= 0;
  if (killed) {
    e.alive = false;
    e.deadFor = 0;
    stopUnit(e);
    onEnemyKilled(world);
    const bounty = CONFIG.enemies[e.archetype].gold;
    if (bounty > 0) {
      world.player.gold += bounty;
      world.events.push({ type: 'goldGained', amount: bounty, at: e.pos });
    }
  }
  world.events.push({ type: 'damage', targetId: e.id, amount, killed, crit });
  return killed;
}

/** One tick of the player's basic attack: acquire, chase, wind up, fire. */
export function updatePlayerAttack(world: World, dt: number): void {
  const p = world.player;
  const a = p.attack;
  a.cooldown = Math.max(0, a.cooldown - dt);

  let target = findEnemy(world, a.targetId);
  if (a.targetId !== null && (!target || !target.alive)) {
    // Target died or vanished: an unfinished windup is refunded.
    cancelAttack(p);
    target = undefined;
  }

  if (!target && world.rules.autoAttack && isIdle(p)) {
    const t = findAutoTarget(p.pos, p.attackRange, world.enemies);
    if (t) {
      a.targetId = t.id;
      a.auto = true;
      target = t;
    }
  }
  if (!target) return;

  const faceTarget = (): void => {
    const d = sub(target.pos, p.pos);
    if (d.x !== 0 || d.y !== 0) p.facing = angleOf(d);
  };

  if (a.windup !== null) {
    faceTarget();
    a.windup -= dt;
    if (a.windup <= 1e-9) {
      a.windup = null;
      world.events.push({ type: 'shot', from: p.pos, to: target.pos, targetId: target.id });
      p.weapon.shells--;
      const crit = world.rng.next() < p.critChance;
      if (!damageEnemy(world, target, p.attackDamage * (crit ? p.critDamage : 1), crit)) applyShotImpact(target, p.pos);
      // Break-action: both barrels spent means an automatic reload.
      if (p.weapon.shells <= 0) startReload(world);
    }
    return;
  }

  if (!inAttackRange(p, target)) {
    if (a.auto) {
      // Auto-attack never drags you out of position.
      a.targetId = null;
      a.auto = false;
      return;
    }
    a.repathIn -= dt;
    if (a.repathIn <= 0 || p.pathIndex >= p.path.length) {
      issueMove(p, target.pos, world.statics);
      a.repathIn = CONFIG.player.chaseRepathSec;
    }
    return;
  }

  if (p.pathIndex < p.path.length) stopUnit(p);
  faceTarget();
  if (p.weapon.reloading !== null) return;
  if (p.weapon.shells <= 0) {
    startReload(world);
    return;
  }
  if (a.cooldown <= 0) {
    a.windup = windupTime(p);
    a.cooldown = attackPeriod(p);
  }
}
