import { CONFIG } from '../config';
import type { Player } from '../entities/Player';
import type { World } from '../World';

/**
 * Player health, including grey health (recoverable damage).
 *
 * When the player is hit, a share of the damage (`greyFraction`) is kept as
 * grey health and a recovery window opens. Each enemy killed inside the window
 * restores 1/killsToRecover of the grey gained in that window, so killing
 * `killsToRecover` enemies wins it all back. Each kill also extends the window
 * a little. Getting hit again adds more grey and restarts the window. When the
 * window runs out, the remaining grey drains away and is lost.
 */
export interface GreyHealth {
  /** Grey health still recoverable. */
  hp: number;
  /** Total grey gained in the current window; per-kill recovery is a share of it. */
  pool: number;
  /** Seconds left in the recovery window. */
  timer: number;
  kills: number;
  /** True once the window has expired and the grey is draining away. */
  draining: boolean;
}

export const emptyGrey = (): GreyHealth => ({ hp: 0, pool: 0, timer: 0, kills: 0, draining: false });

/** Applies damage to the player. Returns the damage actually dealt. */
export function damagePlayer(world: World, amount: number): number {
  const p = world.player;
  if (!p.alive) return 0;
  if (p.roll.iframes > 0) {
    world.events.push({ type: 'playerDodged' });
    return 0;
  }
  const dealt = world.rules.invulnerable ? 0 : Math.min(amount, p.hp);
  world.events.push({ type: 'playerHit', amount: dealt });
  if (dealt <= 0) return 0;

  p.hp -= dealt;
  if (p.hp <= 0) {
    // Practice: respawn on the spot with full health.
    p.hp = p.maxHp;
    p.grey = emptyGrey();
    world.events.push({ type: 'playerDied' });
    return dealt;
  }

  const g = p.grey;
  // A hit while draining starts a new window. The grey left from the old one carries over.
  if (g.draining) {
    g.draining = false;
    g.pool = g.hp;
    g.kills = 0;
  }
  const add = Math.min(dealt * p.greyFraction, p.maxHp - p.hp - g.hp);
  g.hp += add;
  g.pool += add;
  g.timer = CONFIG.greyHealth.windowSec;
  return dealt;
}

/** Call when the player kills an enemy: recovers a share of the grey health. */
export function onEnemyKilled(world: World): void {
  const p = world.player;
  const g = p.grey;
  if (g.hp <= 0 || g.draining) return;
  const G = CONFIG.greyHealth;
  g.kills++;
  const heal = Math.min(g.hp, g.pool / G.killsToRecover, p.maxHp - p.hp);
  g.hp -= heal;
  p.hp += heal;
  g.timer = Math.min(G.windowSec, g.timer + G.killExtendSec);
  world.events.push({ type: 'greyRecovered', amount: heal });
  // The last kill clears any float dust.
  if (g.hp < 0.5 || g.kills >= G.killsToRecover) {
    p.hp = Math.min(p.maxHp, p.hp + g.hp);
    p.grey = emptyGrey();
  }
}

/** Passive regen plus the grey health timer and drain. */
export function updatePlayerHealth(p: Player, dtSec: number): void {
  if (!p.alive) return;
  if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.hpRegen * dtSec);

  const g = p.grey;
  if (g.hp <= 0) return;
  // Healing from regen eats into the grey bar so the two never overlap.
  g.hp = Math.min(g.hp, p.maxHp - p.hp);
  if (g.draining) {
    g.hp -= (g.pool / CONFIG.greyHealth.drainSec) * dtSec;
    if (g.hp <= 0) p.grey = emptyGrey();
    return;
  }
  g.timer -= dtSec;
  if (g.timer <= 0) {
    g.timer = 0;
    g.draining = true;
    g.pool = g.hp;
  }
}
