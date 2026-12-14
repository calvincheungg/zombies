import type { Vec2 } from './math/vec2';
import type { GameSettings } from './settings';

export type EntityId = number;
export type AbilitySlot = 'Q' | 'W' | 'E' | 'R';
export type EnemyArchetype = 'dummy' | 'zombie';

/** Player intent, produced by InputManager and consumed by the simulation on a tick. */
export type GameCommand =
  | { type: 'move'; target: Vec2 }
  /** WASD: the held direction (screen-relative, unnormalized). Zero vector = released. */
  | { type: 'moveDir'; dir: Vec2 }
  | { type: 'stop' }
  | { type: 'attack'; targetId: EntityId }
  | { type: 'attackMove'; target: Vec2 }
  /** Quick-cast at `target` (the cursor), or straight ahead if null. */
  | { type: 'cast'; slot: AbilitySlot; target: Vec2 | null }
  | { type: 'reload' }
  | { type: 'buyUpgrade'; upgradeId: string }
  /** Roll toward `target` (the cursor), or forward if null. */
  | { type: 'roll'; target: Vec2 | null };

export type PracticeAction =
  /** `at: null` spawns in front of the player. */
  | { kind: 'spawn'; archetype: EnemyArchetype; at: Vec2 | null }
  | { kind: 'spawnBurst' }
  | { kind: 'clearUnits' }
  | { kind: 'resetPlayer' }
  | { kind: 'grantGold' }
  | { kind: 'resetUpgrades' };

/** Commands from React (or hotkeys) that don't come from moment-to-moment play input. */
export type UiCommand =
  | { type: 'setCameraLock'; locked: boolean }
  | { type: 'toggleCameraLock' }
  | { type: 'setDebugVisible'; visible: boolean }
  | { type: 'toggleDebug' }
  | { type: 'applySettings'; settings: GameSettings }
  | { type: 'practice'; action: PracticeAction }
  /** Forwarded into the simulation as a GameCommand. */
  | { type: 'buyUpgrade'; upgradeId: string };

/** The only surface React uses to talk to the game. */
export interface GameApi {
  send(cmd: UiCommand): void;
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`);
}
