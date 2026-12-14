import type { AbilitySlot } from '../commands';
import type { Vec2 } from '../math/vec2';

/**
 * The shared shape for QWER abilities. Not implemented yet; this pins down
 * the contract so the combat phase can drop in one file per ability.
 *
 * Planned flow: a 'cast' command → AbilitySystem checks cooldown and range →
 * the player enters cast lock for `castTimeSec` (the CommandBuffer holds input
 * meanwhile) → `execute` spawns projectiles or area effects into the World.
 */
export interface AbilityDef {
  readonly slot: AbilitySlot;
  readonly name: string;
  readonly cooldownSec: number;
  /** Max cast distance in world units (0 = self-cast). */
  readonly range: number;
  /** Time the caster is locked in place before the effect fires. */
  readonly castTimeSec: number;
  /** Whether movement commands may cancel the cast during its windup. */
  readonly cancellable: boolean;
}

export interface AbilityCastContext {
  readonly casterPos: Vec2;
  readonly target: Vec2;
}
