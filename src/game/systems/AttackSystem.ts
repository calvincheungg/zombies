import { CONFIG } from '../config';
import type { EntityId } from '../commands';
import type { Enemy } from '../entities/Enemy';
import { isIdle, type Player } from '../entities/Player';
import { angleOf, distance, sub, type Vec2 } from '../math/vec2';
import { findEnemy, type World } from '../World';
import { onEnemyKilled } from './HealthSystem';
import { firePellets } from './pellets';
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

/**
 * The shotgun's signature: every target hit is stunned and shoved away from
 * the shooter. The shove scales with the share of pellets that landed (half
 * strength for a single pellet, full for the whole spread).
 */
export function applyShotImpact(e: Enemy, from: Vec2, pelletShare = 1): void {
  const W = CONFIG.weapon;
  applyKnockback(e, from, W.knockback * (0.5 + 0.5 * Math.min(1, pelletShare)), W.knockbackSec, W.stunSec);
}

/** Stuns `e` (interrupting a swing) and shoves it `distance` away from `from` over `durSec`. */
export function applyKnockback(e: Enemy, from: Vec2, distance: number, durSec: number, stunSec: number): void {
  e.stun = Math.max(e.stun, stunSec);
  e.brain.windup = null;
  if (CONFIG.enemies[e.archetype].knockbackImmune || distance <= 0) return;
  const dx = e.pos.x - from.x;
  const dy = e.pos.y - from.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = distance / durSec;
  e.knock = { vx: (dx / d) * speed, vy: (dy / d) * speed, t: durSec };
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

/** Drops every attack order, including an attack-move in progress. */
export function clearAttackOrders(p: Player): void {
  cancelAttack(p);
  p.attack.moveDest = null;
}

/** The living enemy nearest `point`, within `radius` (to its edge), or null. */
export function nearestEnemyTo(point: Vec2, radius: number, enemies: readonly Enemy[]): Enemy | null {
  return findAutoTarget(point, radius, enemies);
}

/**
 * League-style attack-move. If an enemy is near the clicked point, attack it
 * (chasing into range). Otherwise walk to the point and fight whatever comes
 * into range on the way.
 */
export function orderAttackMove(world: World, dest: Vec2): void {
  const p = world.player;
  clearAttackOrders(p);
  const near = nearestEnemyTo(dest, CONFIG.input.attackMoveClickRadius, world.enemies);
  if (near) {
    orderAttack(p, near.id);
    return;
  }
  p.attack.moveDest = dest;
  issueMove(p, dest, world.statics);
}

/** Applies damage and reports it. Returns true if the enemy died. */
export function damageEnemy(world: World, e: Enemy, amount: number, crit = false, pellets = 1, dot = false): boolean {
  if (!e.alive) return false;
  e.hp = Math.max(0, e.hp - amount);
  e.sinceDamaged = 0;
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
  world.events.push({ type: 'damage', targetId: e.id, amount, killed, crit, pellets, dot });
  return killed;
}

/**
 * Fires one shell: a cone of pellets toward `aim`. Pellets are tallied per
 * target, so each target takes one damage instance (one number, one shove)
 * per shot. A crit applies to the whole shot.
 */
export function fireShot(world: World, aim: number): void {
  const p = world.player;
  p.weapon.shells--;
  const living = world.enemies.filter((e) => e.alive);
  const results = firePellets(
    p.pos,
    aim,
    p.pellets,
    (CONFIG.weapon.spreadDeg * Math.PI) / 180,
    p.attackRange + CONFIG.weapon.pelletTravelBonus,
    living,
    world.statics.projectileBlockers,
    world.rng,
  );
  world.events.push({ type: 'shot', from: p.pos, pellets: results.map((r) => ({ end: r.end, hit: r.hitId !== null })) });

  const hits = new Map<EntityId, number>();
  for (const r of results) if (r.hitId !== null) hits.set(r.hitId, (hits.get(r.hitId) ?? 0) + 1);
  if (hits.size === 0) return;
  const crit = world.rng.next() < p.critChance;
  const perPellet = p.attackDamage * p.pelletDamage * (crit ? p.critDamage : 1);
  for (const [id, count] of hits) {
    const e = living.find((x) => x.id === id);
    if (!e) continue;
    if (!damageEnemy(world, e, perPellet * count, crit, count)) applyShotImpact(e, p.pos, count / p.pellets);
  }
}

/** Damage of one shot if every pellet hits (no crit). */
export const fullShotDamage = (p: Player): number => p.attackDamage * p.pelletDamage * p.pellets;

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

  if (!target && a.moveDest !== null) {
    const t = findAutoTarget(p.pos, p.attackRange, world.enemies);
    if (t) {
      // Engage: a committed attack (it chases), and the walk resumes afterwards.
      a.targetId = t.id;
      a.auto = false;
      a.repathIn = 0;
      target = t;
    } else if (p.pathIndex >= p.path.length) {
      const dest = a.moveDest;
      if (Math.hypot(dest.x - p.pos.x, dest.y - p.pos.y) < 8) a.moveDest = null;
      // Back on the road after a fight.
      else issueMove(p, dest, world.statics);
    }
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
      fireShot(world, angleOf(sub(target.pos, p.pos)));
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
