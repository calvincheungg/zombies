import { CONFIG } from '../config';
import { normalize, sub, vec2, type Vec2 } from '../math/vec2';
import type { World } from '../World';
import { scaled, type AbilityDef } from './Ability';

const Q = CONFIG.abilities.Q;

/**
 * Q · Hellfire Slug: a heavy slug skillshot. It strikes the first enemy (or
 * wall) in its path for big damage and knockback, then bursts into a cone of
 * flame behind the impact that burns everyone caught in it. The recoil kicks
 * the player backwards.
 */
export const hellfireSlug: AbilityDef = {
  slot: 'Q',
  name: 'Hellfire Slug',
  cooldownSec: Q.cooldownSec,
  castTimeSec: Q.castTimeSec,
  describe: (ad) =>
    `Fire a slug that strikes the first enemy for ${Math.round(scaled(Q.impactBase, Q.impactAdRatio, ad))} damage ` +
    `(${Q.impactBase} + ${Math.round(Q.impactAdRatio * 100)}% AD) and knocks it back, then bursts into a cone of flame behind it ` +
    `for ${Math.round(scaled(Q.flareBase, Q.flareAdRatio, ad))} (${Q.flareBase} + ${Math.round(Q.flareAdRatio * 100)}% AD). ` +
    `The recoil shoves you back. Range ${Q.range}.`,
  execute(world: World, target: Vec2): void {
    const p = world.player;
    const toward = sub(target, p.pos);
    const dir = toward.x === 0 && toward.y === 0 ? vec2(Math.cos(p.facing), Math.sin(p.facing)) : normalize(toward);
    const start = vec2(p.pos.x + dir.x * p.radius, p.pos.y + dir.y * p.radius);
    world.projectiles.push({ kind: 'slug', id: world.nextEntityId++, pos: start, prevPos: start, dir, traveled: 0 });
    // Mid-roll or mid-dash, that movement wins over the recoil.
    if (p.roll.t <= 0 && p.dash === null) {
      const speed = Q.selfKnockback / Q.selfKnockbackSec;
      p.dash = { t: Q.selfKnockbackSec, vx: -dir.x * speed, vy: -dir.y * speed, kind: 'recoil' };
    }
  },
};
