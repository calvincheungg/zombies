import type { AbilitySlot } from '../commands';
import type { Vec2 } from '../math/vec2';
import type { World } from '../World';

/**
 * One ability. AbilitySystem handles cooldowns, cast time (the player is
 * rooted and other input is buffered) and aiming; `execute` makes the effect
 * happen. One file per ability; a character's kit maps slots to abilities.
 */
export interface AbilityDef {
  readonly slot: AbilitySlot;
  readonly name: string;
  readonly cooldownSec: number;
  /**
   * Wind-up before the effect fires (0 = instant). Standing still it roots
   * you; started during a roll or dash, the movement carries on underneath it.
   */
  readonly castTimeSec: number;
  /** A movement ability (a dash): it can't start mid-roll, and a roll can't start mid-dash. */
  readonly movement?: boolean;
  /** Tooltip text, with damage resolved against the given attack damage. */
  describe(attackDamage: number): string;
  /** Fires the effect toward `target` (the cursor at cast time). */
  execute(world: World, target: Vec2): void;
}

/** Ability damage: base + ratio × attack damage. */
export const scaled = (base: number, adRatio: number, attackDamage: number): number => base + adRatio * attackDamage;
