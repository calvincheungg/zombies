import { CONFIG } from '../config';
import type { Player } from '../entities/Player';
import { angleOf, normalize, sub, vec2, fromAngle, type Vec2 } from '../math/vec2';
import type { World } from '../World';
import { clearAttackOrders } from './AttackSystem';
import { resolveStatic } from './CollisionSystem';
import { effectiveCooldown } from './cooldowns';
import { stopUnit } from './MovementSystem';

export const isRolling = (p: Player): boolean => p.roll.t > 0;
export const canRoll = (p: Player): boolean => p.alive && p.roll.t <= 0 && p.roll.cooldown <= 0;

/**
 * Starts a roll toward `target` (or forward). It cancels an attack windup
 * (refunded) and drops the current move order, but not reloading.
 */
export function tryRoll(world: World, target: Vec2 | null): boolean {
  const p = world.player;
  if (!canRoll(p)) return false;
  const R = CONFIG.roll;
  const toward = target ? sub(target, p.pos) : vec2(0, 0);
  const dir = toward.x !== 0 || toward.y !== 0 ? normalize(toward) : fromAngle(p.facing);
  clearAttackOrders(p);
  stopUnit(p);
  // Rolling out of Q's recoil cancels the rest of the shove.
  if (p.dash?.kind === 'recoil') p.dash = null;
  const cd = effectiveCooldown(R.cooldownSec, world.rules);
  p.roll = { t: R.durationSec, iframes: R.iframeSec, dir, cooldown: cd, cooldownTotal: Math.max(cd, 1e-6) };
  p.facing = angleOf(dir);
  world.events.push({ type: 'roll' });
  return true;
}

/** Ticks roll timers and moves a rolling player. Returns true if the player is rolling this tick. */
export function updateRoll(world: World, dt: number): boolean {
  const p = world.player;
  const r = p.roll;
  r.cooldown = Math.max(0, r.cooldown - dt);
  r.iframes = Math.max(0, r.iframes - dt);
  if (r.t <= 0) return false;
  const R = CONFIG.roll;
  const step = Math.min(dt, r.t);
  const speed = R.distance / R.durationSec;
  p.prevPos = p.pos;
  p.pos = resolveStatic(vec2(p.pos.x + r.dir.x * speed * step, p.pos.y + r.dir.y * speed * step), p.radius, world.statics);
  r.t = Math.max(0, r.t - step);
  return true;
}
