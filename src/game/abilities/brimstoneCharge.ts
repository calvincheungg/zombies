import { CONFIG } from '../config';
import type { Vec2 } from '../math/vec2';
import type { World } from '../World';
import { scaled, type AbilityDef } from './Ability';
import { clampToRange } from './aim';

const R = CONFIG.abilities.R;

/**
 * R · Brimstone Charge: lob a shaped mine at the cursor. It lands, the fuse
 * hisses, and it detonates: blasting enemies away and leaving the ground on
 * fire. Anything that walks through the fire catches alight.
 */
export const brimstoneCharge: AbilityDef = {
  slot: 'R',
  name: 'Brimstone Charge',
  cooldownSec: R.cooldownSec,
  castTimeSec: R.castTimeSec,
  describe: (ad) =>
    `Throw a mine charge (range ${R.range}). It blasts enemies within ${R.blastRadius} for ` +
    `${Math.round(scaled(R.blastBase, R.blastAdRatio, ad))} (${R.blastBase} + ${Math.round(R.blastAdRatio * 100)}% AD), hurls them away and stuns them, ` +
    `then leaves the ground burning for ${R.fireDurationSec}s. Enemies on the fire catch alight, taking ` +
    `${Math.round(scaled(R.burnDpsBase, R.burnDpsAdRatio, ad))}/s (${R.burnDpsBase} + ${Math.round(R.burnDpsAdRatio * 100)}% AD) ` +
    `and burning for ${R.burnAfterSec}s after they leave.`,
  execute(world: World, target: Vec2): void {
    const from = world.player.pos;
    const to = clampToRange(from, target, R.range);
    world.projectiles.push({ kind: 'mine', id: world.nextEntityId++, from, to, t: 0, landed: false, pos: from, prevPos: from });
  },
};
