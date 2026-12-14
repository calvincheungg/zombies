import { CONFIG } from '../config';
import type { Vec2 } from '../math/vec2';
import type { World } from '../World';
import type { AbilityDef } from './Ability';
import { clampToRange } from './aim';

const W = CONFIG.abilities.W;

/**
 * W · Grave Smoke: lob a smoke canister like a grenade. It pops where it
 * lands, stinging everyone nearby for flat damage, and leaves a choking cloud.
 * Enemies inside are slowed and blinded: their swings always miss, and if
 * you're outside the smoke they lose sight of you and wander.
 */
export const graveSmoke: AbilityDef = {
  slot: 'W',
  name: 'Grave Smoke',
  cooldownSec: W.cooldownSec,
  castTimeSec: W.castTimeSec,
  describe: () =>
    `Throw a smoke canister (range ${W.range}). It bursts on landing for ${W.impactDamage} damage and leaves a smoke cloud ` +
    `(radius ${W.radius}) for ${W.durationSec}s. Enemies inside are slowed by ${Math.round(W.slow * 100)}% ` +
    `and blinded: their attacks always miss, and they can't see you while you're outside the smoke, so they wander.`,
  execute(world: World, target: Vec2): void {
    const from = world.player.pos;
    const to = clampToRange(from, target, W.range);
    world.projectiles.push({ kind: 'canister', id: world.nextEntityId++, from, to, t: 0, pos: from, prevPos: from });
  },
};
