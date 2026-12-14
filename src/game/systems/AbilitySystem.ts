import { SHOTGUNNER_KIT } from '../abilities';
import type { AbilitySlot } from '../commands';
import type { Player } from '../entities/Player';
import { add, angleOf, fromAngle, sub, vec2, type Vec2 } from '../math/vec2';
import type { World } from '../World';
import { resolveStatic } from './CollisionSystem';
import { effectiveCooldown } from './cooldowns';

export const isDashing = (p: Player): boolean => p.dash !== null;

/**
 * Ready and not already casting. Abilities can start mid-roll or mid-dash
 * (the animation cancel: you keep moving while the cast winds up); only a
 * movement ability (E) waits for the roll or dash to finish.
 */
export function canCast(p: Player, slot: AbilitySlot): boolean {
  if (!p.alive || p.casting !== null || p.cooldowns[slot].remaining > 0) return false;
  if (SHOTGUNNER_KIT[slot].movement && (p.roll.t > 0 || (p.dash !== null && p.dash.kind === 'dash'))) return false;
  return true;
}

/** A roll can start mid-cast (the cast still fires), but not mid-dash. */
export const canRollNow = (p: Player): boolean => p.dash === null || p.dash.kind !== 'dash';

/**
 * Quick-cast an ability toward `target`. Starts the cooldown, cancels an
 * attack windup (refunded) but keeps the attack and move orders, which
 * resume once the cast finishes.
 */
export function beginCast(world: World, slot: AbilitySlot, target: Vec2 | null): boolean {
  const p = world.player;
  if (!canCast(p, slot)) return false;
  const def = SHOTGUNNER_KIT[slot];
  const aim = target ?? add(p.pos, fromAngle(p.facing, 100));
  if (p.attack.windup !== null) {
    p.attack.windup = null;
    p.attack.cooldown = 0;
  }
  const cd = effectiveCooldown(def.cooldownSec, world.rules);
  p.cooldowns[slot] = { remaining: cd, total: Math.max(cd, 1e-6) };
  const d = sub(aim, p.pos);
  if (d.x !== 0 || d.y !== 0) p.facing = angleOf(d);
  if (def.castTimeSec <= 0) fire(world, slot, aim);
  else p.casting = { slot, target: aim, remaining: def.castTimeSec };
  return true;
}

/** Ticks cooldowns and an in-progress cast. */
export function updateAbilities(world: World, dt: number): void {
  const p = world.player;
  for (const cd of Object.values(p.cooldowns)) cd.remaining = Math.max(0, cd.remaining - dt);
  const c = p.casting;
  if (!c) return;
  c.remaining -= dt;
  if (c.remaining <= 1e-9) {
    p.casting = null;
    fire(world, c.slot, c.target);
  }
}

function fire(world: World, slot: AbilitySlot, aim: Vec2): void {
  world.events.push({ type: 'cast', slot });
  SHOTGUNNER_KIT[slot].execute(world, aim);
}

/** Moves the player through a dash or recoil. Returns true while one is active. */
export function updateDash(world: World, dt: number): boolean {
  const p = world.player;
  const d = p.dash;
  if (!d) return false;
  const step = Math.min(dt, d.t);
  p.prevPos = p.pos;
  p.pos = resolveStatic(vec2(p.pos.x + d.vx * step, p.pos.y + d.vy * step), p.radius, world.statics);
  d.t -= step;
  if (d.t <= 1e-9) p.dash = null;
  return true;
}
