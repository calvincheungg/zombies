import type { SimRules } from '../World';

/**
 * The single place ability cooldowns are computed, so the practice tool's
 * "no cooldowns" toggle (and later, cooldown reduction) applies to every
 * ability. Basic attacks use attack speed instead and don't come through here.
 */
export function effectiveCooldown(baseSec: number, rules: SimRules): number {
  return rules.noCooldowns ? 0 : baseSec;
}
