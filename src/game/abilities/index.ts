import type { AbilitySlot } from '../commands';
import type { AbilityDef } from './Ability';
import { brimstoneCharge } from './brimstoneCharge';
import { graveSmoke } from './graveSmoke';
import { hellfireSlug } from './hellfireSlug';
import { quickdraw } from './quickdraw';

/** The shotgunner's kit. Other characters will get their own. */
export const SHOTGUNNER_KIT: Readonly<Record<AbilitySlot, AbilityDef>> = {
  Q: hellfireSlug,
  W: graveSmoke,
  E: quickdraw,
  R: brimstoneCharge,
};

export const ABILITY_SLOTS: readonly AbilitySlot[] = ['Q', 'W', 'E', 'R'];
