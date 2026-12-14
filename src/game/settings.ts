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
  noCooldowns: false,
  invulnerable: false,
};

export const CURSOR_PX: Readonly<Record<CursorSize, number>> = {
  small: 24,
  medium: 32,
  large: 48,
  xl: 64,
};
