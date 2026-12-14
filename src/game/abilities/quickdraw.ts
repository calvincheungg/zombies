import { CONFIG } from '../config';
import { normalize, sub, vec2, type Vec2 } from '../math/vec2';
import type { World } from '../World';
import type { AbilityDef } from './Ability';

const E = CONFIG.abilities.E;

/** E · Quickdraw: a short, fast dash toward the cursor that slips a shell into the gun. */
export const quickdraw: AbilityDef = {
  slot: 'E',
  name: 'Quickdraw',
  cooldownSec: E.cooldownSec,
  castTimeSec: E.castTimeSec,
  movement: true,
  describe: () =>
    `Dash ${E.distance} toward the cursor (further and faster than a roll) and load one shell. ` +
    `Throw W or R during the dash to keep moving while you cast.`,
  execute(world: World, target: Vec2): void {
    const p = world.player;
    const toward = sub(target, p.pos);
    const dir = toward.x === 0 && toward.y === 0 ? vec2(Math.cos(p.facing), Math.sin(p.facing)) : normalize(toward);
    const speed = E.distance / E.durationSec;
    p.dash = { t: E.durationSec, vx: dir.x * speed, vy: dir.y * speed, kind: 'dash' };
    p.facing = Math.atan2(dir.y, dir.x);
    const w = p.weapon;
    if (w.shells < w.maxShells) {
      w.shells++;
      // A full gun has nothing left to reload.
      if (w.shells >= w.maxShells) w.reloading = null;
    }
  },
};
