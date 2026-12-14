import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GameApi } from '../game/commands';
import { DEFAULT_SETTINGS, type GameSettings } from '../game/settings';
import type { Stats } from '../game/stats';

export interface GreyHealthUi {
  hp: number;
  timer: number;
  windowSec: number;
  kills: number;
  killsNeeded: number;
  draining: boolean;
}

export interface DebugInfo {
  fps: number;
  tick: number;
  playerX: number;
  playerY: number;
  waypointsLeft: number;
  zoom: number;
  drawCalls: number;
  bufferedCommand: string;
  attack: string;
}

/**
 * The bridge between game and React. The game writes here at most
 * CONFIG.ui.publishHz times a second. React reads it, and talks back only
 * through `api.send(...)`.
 */
export interface GameUiState {
  cameraLocked: boolean;
  debugVisible: boolean;
  hp: number;
  maxHp: number;
  grey: GreyHealthUi;
  unitCount: number;
  gold: number;
  /** Upgrade levels as JSON (id → level), so the store can compare snapshots cheaply. */
  upgrades: string;
  stats: Stats;
  debug: DebugInfo;
  api: GameApi | null;
}

export const useGameStore = create<GameUiState>()(() => ({
  cameraLocked: true,
  debugVisible: false,
  hp: 0,
  maxHp: 1,
  grey: { hp: 0, timer: 0, windowSec: 1, kills: 0, killsNeeded: 1, draining: false },
  unitCount: 0,
  gold: 0,
  upgrades: '{}',
  stats: { maxHp: 0, hpRegen: 0, greyFraction: 0, moveSpeed: 0, attackDamage: 0, attackSpeed: 0, attackRange: 0 },
  debug: {
    fps: 0,
    tick: 0,
    playerX: 0,
    playerY: 0,
    waypointsLeft: 0,
    zoom: 0,
    drawCalls: 0,
    bufferedCommand: '-',
    attack: '-',
  },
  api: null,
}));

/** Player options, saved in localStorage. GameCanvas forwards changes to the game. */
export interface SettingsState {
  settings: GameSettings;
  update(patch: Partial<GameSettings>): void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: 'graveyard-vigil-settings',
      version: 1,
      // New settings added later pick up their defaults.
      merge: (persisted, current) => {
        const saved = (persisted as Partial<SettingsState> | undefined)?.settings ?? {};
        return { ...current, settings: { ...DEFAULT_SETTINGS, ...saved } };
      },
    },
  ),
);
