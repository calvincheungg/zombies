import { CONFIG } from '../config';
import type { Vec2 } from '../math/vec2';
import type { World } from '../World';
import type { AbilityDef } from './Ability';
import { clampToRange } from './aim';

const W = CONFIG.abilities.W;

/**
 * W · Grave Smoke: a choking cloud at the cursor. Enemies inside are slowed
 * and blinded: their swings always miss, and if you're outside the smoke they
 * lose sight of you and wander.
 */
export const graveSmoke: AbilityDef = {
  slot: 'W',
  name: 'Grave Smoke',
  cooldownSec: W.cooldownSec,
  castTimeSec: W.castTimeSec,
  describe: () =>
    `Throw down a smoke cloud (radius ${W.radius}) for ${W.durationSec}s. Enemies inside are slowed by ${Math.round(W.slow * 100)}% ` +
    `and blinded: their attacks always miss, and they can't see you while you're outside the smoke, so they wander. Range ${W.range}.`,
  execute(world: World, target: Vec2): void {
    const pos = clampToRange(world.player.pos, target, W.range);
    world.areas.push({ id: world.nextEntityId++, kind: 'smoke', pos, radius: W.radius, remaining: W.durationSec, total: W.durationSec, dps: 0 });
  },
};
