import { CONFIG } from '../config';
import { distance } from '../math/vec2';
import type { World } from '../World';

/** Ticks smoke and fire, refreshing the statuses of enemies standing in them. */
export function updateAreas(world: World, dt: number): void {
  const W = CONFIG.abilities.W;
  const R = CONFIG.abilities.R;
  for (const a of world.areas) {
    a.remaining -= dt;
    for (const e of world.enemies) {
      if (!e.alive || distance(e.pos, a.pos) > a.radius + e.radius * 0.5) continue;
      if (a.kind === 'smoke') {
        e.slow = Math.max(e.slow, W.lingerSec);
        e.blind = Math.max(e.blind, W.lingerSec);
      } else {
        if (e.burn.remaining <= 0) e.burn.pulseIn = R.burnPulseSec;
        e.burn.remaining = Math.max(e.burn.remaining, R.burnAfterSec);
        e.burn.dps = Math.max(e.burn.dps, a.dps);
      }
    }
  }
  world.areas = world.areas.filter((a) => a.remaining > 0);
}

/** True if the player is standing inside any smoke cloud. */
export function playerInSmoke(world: World): boolean {
  const p = world.player;
  return world.areas.some((a) => a.kind === 'smoke' && distance(p.pos, a.pos) <= a.radius);
}
