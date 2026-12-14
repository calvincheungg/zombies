/** Player-facing options. Persisted by the UI and applied to the game with an `applySettings` command. */
export type CursorSize = 'small' | 'medium' | 'large' | 'xl';

export interface GameSettings {
  /** WASD moves the character directly. S stops being "stop"; use H. */
  wasdMovement: boolean;
  /** Attack enemies in range automatically when idle. */
  autoAttack: boolean;
  /** Show a reticle under whatever you are attacking, or would auto-attack next. */
  targetIndicator: boolean;
  /** Tint enemies under the cursor. */
  hoverHighlight: boolean;
  cursorSize: CursorSize;
  /** Floating numbers for damage dealt and taken, healing and gold. */
  showDamageNumbers: boolean;
  /** Make critical hits stand out (bigger, gold, with "!"). */
  showCrits: boolean;
  /** Stats panel in the bottom-left corner. */
  showStats: boolean;
  /** Always draw the attack range ring (otherwise hold C). */
  alwaysShowRange: boolean;
  /** Volumes, 0–1. */
  volume: number;
  volumeWeapon: number;
  volumeMovement: number;
  muted: boolean;
  /** Practice tool: abilities ignore cooldowns. Attack speed is not a cooldown and is unaffected. */
  noCooldowns: boolean;
  /** Practice tool: the player takes no damage. */
  invulnerable: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  wasdMovement: false,
  autoAttack: true,
  targetIndicator: true,
  hoverHighlight: true,
  cursorSize: 'medium',
  showDamageNumbers: true,
  showCrits: true,
  showStats: true,
  alwaysShowRange: false,
  volume: 0.4,
  volumeWeapon: 0.8,
  volumeMovement: 0.6,
  muted: false,
  noCooldowns: false,
  invulnerable: false,
};

export const volumesOf = (s: GameSettings): { master: number; weapon: number; movement: number; muted: boolean } => ({
  master: s.volume,
  weapon: s.volumeWeapon,
  movement: s.volumeMovement,
  muted: s.muted,
});

export const CURSOR_PX: Readonly<Record<CursorSize, number>> = {
  small: 24,
  medium: 32,
  large: 48,
  xl: 64,
};
