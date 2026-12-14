import { CONFIG } from '../config';
import type { Enemy } from '../entities/Enemy';
import { add, angleOf, distance, fromAngle, sub, vec2 } from '../math/vec2';
import { playerInSmoke } from './AreaSystem';
import { damageEnemy } from './AttackSystem';
import type { World } from '../World';
import { resolveStatic } from './CollisionSystem';
import { damagePlayer } from './HealthSystem';
import { issueMove, stopUnit, updateMovement } from './MovementSystem';

/** Gap between two circles' edges. */
const edgeGap = (a: { pos: { x: number; y: number }; radius: number }, b: { pos: { x: number; y: number }; radius: number }): number =>
  distance(a.pos, b.pos) - a.radius - b.radius;

/** One tick for every enemy: dummies regen and respawn, zombies chase and swing. */
export function updateEnemies(world: World, dt: number): void {
  for (const e of world.enemies) {
    if (!e.alive) {
      e.prevPos = e.pos;
      e.deadFor += dt;
      if (e.archetype === 'dummy' && e.deadFor >= CONFIG.enemies.dummy.respawnSec) reviveDummy(e);
      continue;
    }
    updateStatus(world, e, dt);
    if (!e.alive) continue;
    if (updateImpact(world, e, dt)) continue;
    e.sinceDamaged += dt;
    if (e.archetype === 'dummy') updateDummy(e);
    else updateZombie(world, e, dt);
  }
  // Corpses linger briefly for the death animation, then go.
  world.enemies = world.enemies.filter(
    (e) => e.alive || e.archetype === 'dummy' || e.deadFor < CONFIG.enemies.zombie.corpseSec,
  );
  separateUnits(world);
}

/**
 * Knockback slide and stun. Returns true while the enemy is stunned, which
 * skips its AI for the tick.
 */
function updateImpact(world: World, e: Enemy, dt: number): boolean {
  if (e.stun <= 0 && e.knock.t <= 0) return false;
  e.prevPos = e.pos;
  if (e.knock.t > 0) {
    const step = Math.min(dt, e.knock.t);
    e.knock.t -= step;
    e.pos = resolveStatic(vec2(e.pos.x + e.knock.vx * step, e.pos.y + e.knock.vy * step), e.radius, world.statics);
  }
  if (e.stun > 0) {
    e.stun = Math.max(0, e.stun - dt);
    return true;
  }
  return e.knock.t > 0;
}

/** Slow, blind and burn timers. Burning deals its damage in pulses. */
function updateStatus(world: World, e: Enemy, dt: number): void {
  e.slow = Math.max(0, e.slow - dt);
  e.blind = Math.max(0, e.blind - dt);
  e.moveSpeed = e.baseMoveSpeed * (e.slow > 0 ? 1 - CONFIG.abilities.W.slow : 1);
  if (e.blind <= 0) e.brain.wander = null;
  const b = e.burn;
  if (b.remaining <= 0) return;
  const step = Math.min(dt, b.remaining);
  b.remaining -= step;
  b.pulseIn -= step;
  const pulse = CONFIG.abilities.R.burnPulseSec;
  if (b.pulseIn <= 1e-9 || b.remaining <= 1e-9) {
    // The last pulse is prorated so total damage matches dps × time burned.
    const span = b.pulseIn <= 1e-9 ? pulse : pulse - b.pulseIn;
    b.pulseIn += pulse;
    damageEnemy(world, e, b.dps * span, false, 1, true);
  }
  if (b.remaining <= 1e-9) b.dps = 0;
}

function reviveDummy(e: Enemy): void {
  e.alive = true;
  e.hp = e.maxHp;
  e.pos = e.home;
  e.prevPos = e.home;
  e.deadFor = 0;
  e.sinceDamaged = 0;
  e.stun = 0;
  e.knock = { vx: 0, vy: 0, t: 0 };
  e.slow = 0;
  e.blind = 0;
  e.burn = { remaining: 0, dps: 0, pulseIn: 0 };
}

function updateDummy(e: Enemy): void {
  e.prevPos = e.pos;
  if (e.hp < e.maxHp && e.sinceDamaged >= CONFIG.enemies.dummy.regenDelaySec) e.hp = e.maxHp;
}

function updateZombie(world: World, e: Enemy, dt: number): void {
  const z = CONFIG.enemies.zombie;
  const p = world.player;
  const b = e.brain;
  b.attackCooldown = Math.max(0, b.attackCooldown - dt);
  const face = (): void => {
    const d = sub(p.pos, e.pos);
    if (d.x !== 0 || d.y !== 0) e.facing = angleOf(d);
  };

  if (b.windup !== null) {
    e.prevPos = e.pos;
    face();
    b.windup -= dt;
    if (b.windup <= 1e-9) {
      b.windup = null;
      // Blinded by smoke, every swing misses.
      if (e.blind <= 0 && edgeGap(e, p) <= z.meleeRange + z.whiffSlack) damagePlayer(world, z.damage);
      else world.events.push({ type: 'zombieWhiff', id: e.id });
    }
    return;
  }

  // Blinded, with the player outside the smoke: it can't see them and stumbles about.
  if (e.blind > 0 && !playerInSmoke(world)) {
    if (!b.wander || distance(e.pos, b.wander) < 20 || e.pathIndex >= e.path.length) {
      const W = CONFIG.abilities.W;
      b.wander = add(e.pos, fromAngle(world.rng.range(0, Math.PI * 2), world.rng.range(W.wanderRadius * 0.3, W.wanderRadius)));
      issueMove(e, b.wander, world.statics);
    }
    updateMovement(e, dt, world.statics);
    return;
  }
  if (b.wander) {
    // Back on the scent.
    b.wander = null;
    b.repathIn = 0;
  }

  const gap = edgeGap(e, p);
  if (gap <= z.meleeRange) {
    e.prevPos = e.pos;
    if (e.pathIndex < e.path.length) stopUnit(e);
    face();
    if (b.attackCooldown <= 0) {
      b.windup = z.windupSec;
      b.attackCooldown = z.attackCooldownSec;
      world.events.push({ type: 'zombieSwing', id: e.id });
    }
    return;
  }

  b.repathIn -= dt;
  if (b.repathIn <= 0 || e.pathIndex >= e.path.length) {
    issueMove(e, p.pos, world.statics);
    b.repathIn = z.repathSec;
  }
  updateMovement(e, dt, world.statics);
}

/**
 * Unit-vs-unit collision. Zombies shove each other apart and are pushed out of
 * the player, but they never push the player: a swarm can block you, which is
 * the threat. The player is blocked by every living enemy.
 * O(n²), fine for practice-tool numbers. Waves will need a spatial hash.
 */
export function separateUnits(world: World): void {
  const p = world.player;
  const living = world.enemies.filter((e) => e.alive);
  for (let i = 0; i < living.length; i++) {
    const a = living[i] as Enemy;
    for (let j = i + 1; j < living.length; j++) {
      const b = living[j] as Enemy;
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      const minD = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2) || 0.001;
      const push = (minD - d) / 2;
      const nx = d2 > 0 ? dx / d : 1;
      const ny = d2 > 0 ? dy / d : 0;
      const aStatic = a.archetype === 'dummy';
      const bStatic = b.archetype === 'dummy';
      if (!aStatic) a.pos = vec2(a.pos.x - nx * push * (bStatic ? 2 : 1), a.pos.y - ny * push * (bStatic ? 2 : 1));
      if (!bStatic) b.pos = vec2(b.pos.x + nx * push * (aStatic ? 2 : 1), b.pos.y + ny * push * (aStatic ? 2 : 1));
    }
  }
  // A rolling player passes through the horde without shoving it.
  const rolling = p.roll.t > 0;
  for (const e of living) {
    if (e.archetype === 'zombie') {
      const gap = edgeGap(e, p);
      if (gap < 0 && !rolling) {
        const d = distance(e.pos, p.pos) || 0.001;
        const k = (e.radius + p.radius) / d;
        e.pos = vec2(p.pos.x + (e.pos.x - p.pos.x) * k, p.pos.y + (e.pos.y - p.pos.y) * k);
      }
      e.pos = resolveStatic(e.pos, e.radius, world.statics);
    }
  }
}

/** Pushes the player out of living enemies after the player moves. */
export function blockPlayerByUnits(world: World): void {
  const p = world.player;
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const minD = e.radius + p.radius;
    const d = distance(p.pos, e.pos);
    if (d >= minD) continue;
    const k = d > 1e-6 ? minD / d : 1;
    p.pos = d > 1e-6
      ? vec2(e.pos.x + (p.pos.x - e.pos.x) * k, e.pos.y + (p.pos.y - e.pos.y) * k)
      : vec2(e.pos.x + minD, e.pos.y);
  }
  p.pos = resolveStatic(p.pos, p.radius, world.statics);
}
