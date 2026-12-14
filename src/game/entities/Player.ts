import type { AbilitySlot, EntityId } from '../commands';
import { CONFIG } from '../config';
import { ZERO, type Vec2 } from '../math/vec2';
import type { Stats } from '../stats';
import { emptyGrey, type GreyHealth } from '../systems/HealthSystem';
import type { MobileUnit } from './Entity';

/** Basic-attack state. The attack period starts when the windup starts. */
export interface PlayerAttack {
  targetId: EntityId | null;
  /** True when the target was picked by auto-attack (auto-attack doesn't chase). */
  auto: boolean;
  /** Seconds until the next attack may start. */
  cooldown: number;
  /** Seconds left in the current windup, or null when not winding up. */
  windup: number | null;
  /** Countdown to the next chase re-path. */
  repathIn: number;
  /**
   * Attack-move destination. While set, the player walks here and engages
   * the nearest enemy that comes into range, then carries on.
   */
  moveDest: Vec2 | null;
}

export interface RollState {
  /** Seconds left in the current roll (0 = not rolling). */
  t: number;
  /** Seconds of invincibility left. */
  iframes: number;
  dir: Vec2;
  cooldown: number;
  /** Length of the current cooldown, for the cooldown ring. */
  cooldownTotal: number;
}

export interface Cooldown {
  remaining: number;
  total: number;
}

/** An ability mid-cast: the player is rooted until it fires. */
export interface Casting {
  slot: AbilitySlot;
  target: Vec2;
  remaining: number;
}

/** Forced movement that isn't a roll: E's dash, Q's recoil. */
export interface Dash {
  t: number;
  vx: number;
  vy: number;
  kind: 'dash' | 'recoil';
}

/** The shotgun's ammo state. */
export interface PlayerWeapon {
  shells: number;
  maxShells: number;
  /** Seconds left reloading, or null when not reloading. */
  reloading: number | null;
}

export interface Player extends MobileUnit {
  readonly kind: 'player';
  hp: number;
  /** Stats before upgrades. The flat fields below are derived from these plus upgrades. */
  readonly baseStats: Stats;
  maxHp: number;
  hpRegen: number;
  greyFraction: number;
  grey: GreyHealth;
  attackRange: number;
  attackSpeed: number;
  attackDamage: number;
  /** Pellets per shot (whole number). */
  pellets: number;
  /** Share of attack damage each pellet deals. */
  pelletDamage: number;
  critChance: number;
  critDamage: number;
  reloadTime: number;
  weapon: PlayerWeapon;
  roll: RollState;
  cooldowns: Record<AbilitySlot, Cooldown>;
  casting: Casting | null;
  dash: Dash | null;
  /** WASD direction (zero = none). Takes priority over the click path. */
  inputDir: Vec2;
  attack: PlayerAttack;
  gold: number;
  /** Upgrade id → level bought. */
  upgrades: Record<string, number>;
}

export function createPlayer(id: EntityId, spawn: Vec2): Player {
  const c = CONFIG.player;
  const baseStats: Stats = {
    maxHp: c.maxHp,
    hpRegen: c.hpRegen,
    greyFraction: c.greyFraction,
    moveSpeed: c.moveSpeed,
    attackDamage: c.attackDamage,
    attackSpeed: c.attackSpeed,
    attackRange: c.attackRange,
    pellets: c.pellets,
    pelletDamage: c.pelletDamage,
    reloadTime: c.reloadTime,
    critChance: c.critChance,
    critDamage: c.critDamage,
  };
  return {
    kind: 'player',
    id,
    pos: spawn,
    prevPos: spawn,
    facing: -Math.PI / 2,
    radius: c.radius,
    alive: true,
    moveSpeed: c.moveSpeed,
    path: [],
    pathIndex: 0,
    moveTarget: null,
    hp: c.maxHp,
    baseStats,
    maxHp: c.maxHp,
    hpRegen: c.hpRegen,
    greyFraction: c.greyFraction,
    grey: emptyGrey(),
    attackRange: c.attackRange,
    attackSpeed: c.attackSpeed,
    attackDamage: c.attackDamage,
    pellets: c.pellets,
    pelletDamage: c.pelletDamage,
    critChance: c.critChance,
    critDamage: c.critDamage,
    reloadTime: c.reloadTime,
    roll: { t: 0, iframes: 0, dir: ZERO, cooldown: 0, cooldownTotal: 1 },
    cooldowns: {
      Q: { remaining: 0, total: 1 },
      W: { remaining: 0, total: 1 },
      E: { remaining: 0, total: 1 },
      R: { remaining: 0, total: 1 },
    },
    casting: null,
    dash: null,
    weapon: { shells: CONFIG.weapon.shells, maxShells: CONFIG.weapon.shells, reloading: null },
    inputDir: ZERO,
    attack: { targetId: null, auto: false, cooldown: 0, windup: null, repathIn: 0, moveDest: null },
    gold: c.startingGold,
    upgrades: {},
  };
}

/** Whether buffered commands may execute. Cast lock will be added here with abilities. */
export const canAct = (p: Player): boolean => p.alive && p.casting === null;

export const hasInputDir = (p: Player): boolean => p.inputDir.x !== 0 || p.inputDir.y !== 0;

/** Not moving, not attacking, not steering with WASD. */
export const isIdle = (p: Player): boolean =>
  p.pathIndex >= p.path.length && !hasInputDir(p) && p.attack.targetId === null && p.attack.moveDest === null;
